import { test, expect, Browser, BrowserContext, Page } from '@playwright/test';
import { demoPause, loginViaUI } from '../helpers/uiHelpers';
import {
  activatePage,
  attachDemoControl,
  DemoPageMeta,
  isInteractiveDemoEnabled,
} from '../helpers/demoControl';
import {
  cleanupTestClassRequests,
  getClassRequestByCode,
  getOfflineClassByCode,
  getWalletBalance,
  setPaymentDeadlinePast,
  setRefundDeadlinePast,
} from '../helpers/offlineDbHelper';

const PREFIX = '[PW-OFFLINE-E2E]';

const STUDENT_EMAIL = process.env.STUDENT_EMAIL || 'tktest7749@gmail.com';
const STUDENT_PASSWORD = process.env.STUDENT_PASSWORD || '123456';
const TUTOR_A_EMAIL = process.env.TUTOR_EMAIL || 'n22dccn009@student.ptithcm.edu.vn';
const TUTOR_A_PASSWORD = process.env.TUTOR_PASSWORD || '123456';
const TUTOR_A_CODE = process.env.TUTOR_CODE || 'GS6129';
const TUTOR_B_EMAIL = process.env.TUTOR_B_EMAIL || 'lobapix500@playboot.com';
const TUTOR_B_PASSWORD = process.env.TUTOR_B_PASSWORD || '123456';
const TUTOR_B_CODE = process.env.TUTOR_B_CODE || 'GS7296';
const PENDING_TUTOR_EMAIL = process.env.PENDING_TUTOR_EMAIL || 'canhayqua012@gmail.com';
const PENDING_TUTOR_PASSWORD = process.env.PENDING_TUTOR_PASSWORD || '123456';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@gmail.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';
const BACKEND_API_URL = process.env.BACKEND_API_URL || 'http://localhost:5000/api';

interface CreatedClassInfo {
  requestId: string;
  classCode: string;
  studentName: string;
}

async function openRoleContext(
  browser: Browser,
  email: string,
  password: string,
  roleMeta: DemoPageMeta
): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext();
  const page = await context.newPage();
  page.on('dialog', (dialog) => dialog.accept());
  await attachDemoControl(page, roleMeta);
  await activatePage(page, `${roleMeta.roleLabel}: Đăng nhập ${email}`);
  await loginViaUI(page, email, password);
  await page.waitForURL((url) => !url.pathname.startsWith('/auth'), { timeout: 20_000 });
  return { context, page };
}

async function createClassRequestViaUI(
  page: Page,
  opts: {
    studentName: string;
    phone?: string;
    address?: string;
    subject?: string;
    price?: string;
    selectedTutorCode?: string;
    notes?: string;
  }
): Promise<CreatedClassInfo> {
  await page.goto('/tim-gia-su');
  await expect(page.locator('input[name="student_name"]')).toBeVisible();

  await page.locator('input[name="student_name"]').fill(opts.studentName);
  await page.locator('input[name="phone"]').fill(opts.phone || '0909123456');
  await page.locator('input[name="address_detail"]').fill(opts.address || '123 Nguyễn Văn Cừ, Quận 5, TP.HCM');

  const subjectBtn = page.getByRole('button', { name: new RegExp(`^(\\+ |✓ )?${opts.subject || 'Toán'}$`) }).first();
  if (await subjectBtn.isVisible().catch(() => false)) {
    await subjectBtn.click();
  } else {
    // Fallback: click first available subject pill
    await page.locator('form button[type="button"]').first().click();
  }

  // Default sessions_per_week is 2 -> select Thứ 2 & Thứ 4
  const thu2 = page.getByRole('button', { name: /^(✓ )?Thứ 2$/ });
  const thu4 = page.getByRole('button', { name: /^(✓ )?Thứ 4$/ });
  await thu2.click();
  await thu4.click();

  // Select start time (second select after grade_level/province/sessions_per_week -> locate by option '-- Chọn giờ bắt đầu --')
  const startTimeSelect = page.locator('select:has(option:text-is("-- Chọn giờ bắt đầu --"))');
  await startTimeSelect.selectOption('18:00');

  await page.locator('input[name="desired_price"]').fill(opts.price || '2000000');

  if (opts.selectedTutorCode) {
    await page.locator('input[name="selected_tutor_code"]').fill(opts.selectedTutorCode);
  }
  if (opts.notes) {
    await page.locator('textarea[name="other_requirements"]').fill(opts.notes);
  }

  const [res] = await Promise.all([
    page.waitForResponse((r) => r.url().includes('/api/class-requests') && r.request().method() === 'POST'),
    page.getByRole('button', { name: /ĐĂNG KÝ TÌM GIA SƯ/i }).click(),
  ]);

  expect(res.status()).toBe(201);
  const body = await res.json();
  const data = body.data;
  expect(data.status).toBe('PENDING_ADMIN');

  return {
    requestId: data.request_id,
    classCode: data.class_code || data.code,
    studentName: opts.studentName,
  };
}

async function adminSearchClassRow(adminPage: Page, classCode: string) {
  await adminPage.goto('/admin/class-requests');
  await expect(adminPage.getByPlaceholder(/Tìm kiếm theo Mã lớp/i)).toBeVisible();
  await adminPage.getByRole('button', { name: /Tất cả lớp/i }).click();
  const searchInput = adminPage.getByPlaceholder(/Tìm kiếm theo Mã lớp/i);
  await searchInput.fill(classCode);
  const row = adminPage.locator('tbody tr').filter({ hasText: classCode }).first();
  await expect(row).toBeVisible({ timeout: 15_000 });
  return row;
}

async function studentOpenOfflineTab(studentPage: Page) {
  await Promise.all([
    studentPage.waitForResponse((r) => r.url().includes('/class-requests/my-requests') && r.status() === 200).catch(() => {}),
    studentPage.goto('/student/dashboard'),
  ]);
  const tabBtn = studentPage.getByRole('button', { name: /Lớp học Offline/i });
  await expect(tabBtn).toBeVisible({ timeout: 15_000 });
  await tabBtn.click();
  await studentPage.waitForTimeout(400);
}

async function tutorOpenOfflineTab(tutorPage: Page) {
  await tutorPage.goto('/teacher/dashboard');
  const tabBtn = tutorPage.getByRole('button', { name: /Lớp offline cần dạy/i });
  await expect(tabBtn).toBeVisible({ timeout: 15_000 });
  await tabBtn.click();
}

async function findCardWithButton(page: Page, classCode: string, buttonRegex: RegExp) {
  for (let p = 0; p < 5; p++) {
    const card = page
      .locator('div')
      .filter({ hasText: classCode })
      .filter({ has: page.getByRole('button', { name: buttonRegex }) })
      .last();
    if (await card.isVisible().catch(() => false)) {
      return card;
    }
    const nextBtn = page.getByRole('button', { name: /Sau|Next|›|>/i }).last();
    if (await nextBtn.isVisible().catch(() => false) && (await nextBtn.isEnabled().catch(() => false))) {
      await nextBtn.click();
      await page.waitForTimeout(300);
    } else {
      break;
    }
  }
  const fallback = page
    .locator('div')
    .filter({ hasText: classCode })
    .filter({ has: page.getByRole('button', { name: buttonRegex }) })
    .last();
  await expect(fallback).toBeVisible({ timeout: 15_000 });
  return fallback;
}

async function applyToClassAsTutor(tutorPage: Page, requestId: string) {
  await tutorPage.goto(`/lop-hoc-moi/${requestId}`);
  const dtInput = tutorPage.locator('input[type="datetime-local"]');
  await expect(dtInput).toBeVisible({ timeout: 15_000 });

  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const localIso = new Date(tomorrow.getTime() - tomorrow.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
  await dtInput.fill(localIso);

  const [applyRes] = await Promise.all([
    tutorPage.waitForResponse((r) => r.url().includes(`/class-requests/${requestId}/apply`) && r.request().method() === 'POST'),
    tutorPage.getByRole('button', { name: /XÁC NHẬN ĐĂNG KÝ NHẬN LỚP/i }).click(),
  ]);
  expect(applyRes.status()).toBe(201);
  await expect(tutorPage.getByText(/ĐÃ ĐĂNG KÝ NHẬN LỚP/i)).toBeVisible();
}

test.describe.serial('[TEST-OFFLINE-P1 & P2] Kiểm thử UI E2E toàn bộ vòng đời Lớp học Offline', () => {
  test.setTimeout(isInteractiveDemoEnabled() ? 0 : 120_000);

  let studentCtx: BrowserContext;
  let studentPage: Page;
  let tutorACtx: BrowserContext;
  let tutorAPage: Page;
  let tutorBCtx: BrowserContext;
  let tutorBPage: Page;
  let pendingCtx: BrowserContext;
  let pendingPage: Page;
  let adminCtx: BrowserContext;
  let adminPage: Page;

  let classOpen: CreatedClassInfo;
  let classDirect: CreatedClassInfo;
  let classReject: CreatedClassInfo;
  let classAccept: CreatedClassInfo;

  let studentBalanceBefore = 0;
  let tutorABalanceBefore = 0;

  test.beforeAll(async ({ browser }) => {
    cleanupTestClassRequests(PREFIX);

    ({ context: studentCtx, page: studentPage } = await openRoleContext(browser, STUDENT_EMAIL, STUDENT_PASSWORD, {
      roleLabel: 'HỌC VIÊN',
      roleColor: '#2563eb',
    }));
    ({ context: tutorACtx, page: tutorAPage } = await openRoleContext(browser, TUTOR_A_EMAIL, TUTOR_A_PASSWORD, {
      roleLabel: 'GIA SƯ A',
      roleColor: '#7c3aed',
    }));
    ({ context: tutorBCtx, page: tutorBPage } = await openRoleContext(browser, TUTOR_B_EMAIL, TUTOR_B_PASSWORD, {
      roleLabel: 'GIA SƯ B',
      roleColor: '#0d9488',
    }));
    ({ context: pendingCtx, page: pendingPage } = await openRoleContext(browser, PENDING_TUTOR_EMAIL, PENDING_TUTOR_PASSWORD, {
      roleLabel: 'GIA SƯ PENDING',
      roleColor: '#d97706',
    }));
    ({ context: adminCtx, page: adminPage } = await openRoleContext(browser, ADMIN_EMAIL, ADMIN_PASSWORD, {
      roleLabel: 'ADMIN',
      roleColor: '#dc2626',
    }));

    studentBalanceBefore = getWalletBalance(STUDENT_EMAIL);
    tutorABalanceBefore = getWalletBalance(TUTOR_A_EMAIL);
    expect(studentBalanceBefore).toBeGreaterThanOrEqual(2_000_000);
    expect(tutorABalanceBefore).toBeGreaterThanOrEqual(1_000_000);
  });

  test.afterAll(async () => {
    cleanupTestClassRequests(PREFIX);
    await studentCtx?.close();
    await tutorACtx?.close();
    await tutorBCtx?.close();
    await pendingCtx?.close();
    await adminCtx?.close();
  });

  // ─────────────────────────────────────────────
  // GIAI ĐOẠN 1: Học viên đăng ký mở lớp Offline
  // ─────────────────────────────────────────────
  test('P1-Stage1 (Case 1.1 - 1.3): Học viên tạo lớp tự do, lớp chỉ định, xem và cập nhật yêu cầu', async () => {
    await activatePage(studentPage, 'Stage 1 — Học viên tạo lớp tự do');
    classOpen = await createClassRequestViaUI(studentPage, {
      studentName: `${PREFIX} Open`,
      price: '2000000',
    });
    await demoPause(studentPage, `Case 1.1: Tạo lớp tự do MS:${classOpen.classCode}`, 500);

    // Kiểm tra lớp chưa duyệt không hiển thị trên /lop-hoc-moi
    await tutorAPage.goto('/lop-hoc-moi');
    await expect(tutorAPage.getByText(classOpen.classCode)).toHaveCount(0);

    // Case 1.2: Tạo lớp chỉ định Gia sư B
    classDirect = await createClassRequestViaUI(studentPage, {
      studentName: `${PREFIX} Direct`,
      price: '2000000',
      selectedTutorCode: TUTOR_B_CODE,
    });
    const dbDirect = getClassRequestByCode(classDirect.classCode);
    expect(dbDirect.selected_tutor_code).toBe(TUTOR_B_CODE);
    expect(dbDirect.status).toBe('PENDING_ADMIN');

    // Tạo thêm lớp để test Admin từ chối ở Case 2.3 & lớp ACCEPT ở Case 3.3
    classReject = await createClassRequestViaUI(studentPage, {
      studentName: `${PREFIX} Reject`,
      price: '2000000',
    });
    classAccept = await createClassRequestViaUI(studentPage, {
      studentName: `${PREFIX} Accept`,
      price: '2000000',
      selectedTutorCode: TUTOR_A_CODE,
    });

    // Case 1.3: Học viên xem & cập nhật yêu cầu trên Student Dashboard (chuyển trang nếu nằm ở trang sau)
    await studentOpenOfflineTab(studentPage);
    if (!(await studentPage.getByText(classOpen.classCode).isVisible().catch(() => false))) {
      const nextBtn = studentPage.getByRole('button', { name: /Sau|Next|›|>/i }).last();
      if (await nextBtn.isVisible().catch(() => false)) {
        await nextBtn.click();
      }
    }
    await expect(studentPage.getByText(classOpen.classCode)).toBeVisible({ timeout: 15_000 });

    const openCard = studentPage.locator('div').filter({ hasText: classOpen.classCode }).filter({ has: studentPage.getByRole('button', { name: /Sửa thông tin bài đăng/i }) }).last();
    await openCard.getByRole('button', { name: /Sửa thông tin bài đăng/i }).click();
    await expect(studentPage.getByRole('button', { name: /Lưu Thay Đổi/i })).toBeVisible();

    await studentPage.locator('form textarea[name="other_requirements"]').last().fill('Cập nhật ghi chú từ UI E2E');
    const [patchRes] = await Promise.all([
      studentPage.waitForResponse((r) => r.url().includes(`/class-requests/my-requests/${classOpen.requestId}`) && r.request().method() === 'PATCH'),
      studentPage.getByRole('button', { name: /Lưu Thay Đổi/i }).click(),
    ]);
    expect(patchRes.status()).toBe(200);
    await demoPause(studentPage, 'Case 1.3: Đã cập nhật yêu cầu lớp thành công', 500);
  });

  // ─────────────────────────────────────────────
  // GIAI ĐOẠN 2: Admin kiểm duyệt & Mở lớp
  // ─────────────────────────────────────────────
  test('P1-Stage2 (Case 2.1 - 2.3): Admin xem danh sách, duyệt mở lớp và từ chối lớp', async () => {
    // Case 2.1 & 2.2: Duyệt Class_Open -> OPEN
    await activatePage(adminPage, 'Stage 2 — Admin duyệt mở lớp tự do');
    const openRow = await adminSearchClassRow(adminPage, classOpen.classCode);
    const [approveOpenRes] = await Promise.all([
      adminPage.waitForResponse((r) => r.url().includes(`/admin/class-requests/${classOpen.requestId}/approve-open`) && r.request().method() === 'PATCH'),
      openRow.getByRole('button', { name: /Duyệt Lớp/i }).click(),
    ]);
    expect(approveOpenRes.status()).toBe(200);
    expect(getClassRequestByCode(classOpen.classCode).status).toBe('OPEN');

    // Xác nhận hiển thị công khai trên /lop-hoc-moi
    await tutorAPage.goto('/lop-hoc-moi');
    await expect(tutorAPage.getByText(classOpen.classCode)).toBeVisible({ timeout: 15_000 });

    // Duyệt Class_Direct & Class_Accept -> WAITING_TUTOR_CONFIRM
    const directRow = await adminSearchClassRow(adminPage, classDirect.classCode);
    await Promise.all([
      adminPage.waitForResponse((r) => r.url().includes(`/admin/class-requests/${classDirect.requestId}/approve-open`)),
      directRow.getByRole('button', { name: /Duyệt Lời Mời/i }).click(),
    ]);
    expect(getClassRequestByCode(classDirect.classCode).status).toBe('WAITING_TUTOR_CONFIRM');

    const acceptRow = await adminSearchClassRow(adminPage, classAccept.classCode);
    await Promise.all([
      adminPage.waitForResponse((r) => r.url().includes(`/admin/class-requests/${classAccept.requestId}/approve-open`)),
      acceptRow.getByRole('button', { name: /Duyệt Lời Mời/i }).click(),
    ]);
    expect(getClassRequestByCode(classAccept.classCode).status).toBe('WAITING_TUTOR_CONFIRM');

    // Case 2.3: Admin từ chối Class_Reject -> REJECTED
    const rejectRow = await adminSearchClassRow(adminPage, classReject.classCode);
    await rejectRow.getByRole('button', { name: /Từ Chối/i }).click();
    await adminPage.locator('textarea').last().fill('Thông tin chưa đầy đủ (test E2E)');
    const [rejectRes] = await Promise.all([
      adminPage.waitForResponse((r) => r.url().includes(`/admin/class-requests/${classReject.requestId}/reject`) && r.request().method() === 'PATCH'),
      adminPage.getByRole('button', { name: /Xác Nhận Từ Chối/i }).click(),
    ]);
    expect(rejectRes.status()).toBe(200);
    expect(getClassRequestByCode(classReject.classCode).status).toBe('REJECTED');
  });

  // ─────────────────────────────────────────────
  // GIAI ĐOẠN 3: Gia sư xem lớp, ứng tuyển & Phản hồi lời mời
  // ─────────────────────────────────────────────
  test('P1-Stage3 (Case 3.1 - 3.3): Gia sư xem chi tiết, ứng tuyển, kiểm tra chặn 403 và phản hồi lời mời', async () => {
    // Case 3.2 (nhánh chưa duyệt): Pending tutor bị chặn trên UI & API trả về 403
    await activatePage(pendingPage, 'Stage 3 — Gia sư Pending bị chặn ứng tuyển (403)');
    await pendingPage.goto(`/lop-hoc-moi/${classOpen.requestId}`);
    await expect(pendingPage.getByRole('button', { name: /TÀI KHOẢN CHƯA ĐƯỢC DUYỆT/i })).toBeDisabled();

    const pendingToken = await pendingPage.evaluate(
      () => sessionStorage.getItem('access_token') || localStorage.getItem('access_token') || ''
    );
    const api403 = await pendingPage.request.post(`${BACKEND_API_URL}/class-requests/${classOpen.requestId}/apply`, {
      headers: { Authorization: `Bearer ${pendingToken}` },
      data: { applicant_phone: '0909000111', available_from: new Date().toISOString() },
    });
    expect(api403.status()).toBe(403);

    // Case 3.1 & 3.2: Tutor A xem chi tiết lớp và ứng tuyển thành công
    await applyToClassAsTutor(tutorAPage, classOpen.requestId);

    // Case 3.3 (DECLINE): Tutor B từ chối Class_Direct -> trả về OPEN
    await tutorOpenOfflineTab(tutorBPage);
    const directCard = tutorBPage.locator('div').filter({ hasText: classDirect.classCode }).filter({ has: tutorBPage.getByRole('button', { name: /TỪ CHỐI \/ HỦY/i }) }).last();
    await expect(directCard).toBeVisible({ timeout: 15_000 });
    const [declineRes] = await Promise.all([
      tutorBPage.waitForResponse((r) => r.url().includes(`/class-requests/tutor-respond/${classDirect.requestId}`) && r.request().method() === 'PATCH'),
      directCard.getByRole('button', { name: /TỪ CHỐI \/ HỦY/i }).click(),
    ]);
    expect(declineRes.status()).toBe(200);
    expect(getClassRequestByCode(classDirect.classCode).status).toBe('OPEN');

    // Case 3.3 (ACCEPT): Tutor A đồng ý Class_Accept -> chuyển sang Admin chốt lớp / WAITING_PAYMENT
    await tutorOpenOfflineTab(tutorAPage);
    const acceptCard = tutorAPage.locator('div').filter({ hasText: classAccept.classCode }).filter({ has: tutorAPage.getByRole('button', { name: /ĐỒNG Ý NHẬN/i }) }).last();
    await expect(acceptCard).toBeVisible({ timeout: 15_000 });
    const [acceptRes] = await Promise.all([
      tutorAPage.waitForResponse((r) => r.url().includes(`/class-requests/tutor-respond/${classAccept.requestId}`) && r.request().method() === 'PATCH'),
      acceptCard.getByRole('button', { name: /ĐỒNG Ý NHẬN/i }).click(),
    ]);
    expect(acceptRes.status()).toBe(200);
  });

  // ─────────────────────────────────────────────
  // GIAI ĐOẠN 4: Admin chọn Gia sư & Giao lớp (Escrow 48h)
  // ─────────────────────────────────────────────
  test('P2-Stage4 (Case 4.1): Admin giao lớp cho Gia sư A -> WAITING_PAYMENT + 48h deadline', async () => {
    await activatePage(adminPage, 'Stage 4 — Admin giao lớp cho Gia sư A');
    const openRow = await adminSearchClassRow(adminPage, classOpen.classCode);
    await openRow.getByRole('button', { name: /Giao Lớp/i }).click();

    const assignBtn = adminPage.getByRole('button', { name: /Giao Lớp cho Gia Sư này/i }).first();
    await expect(assignBtn).toBeVisible({ timeout: 15_000 });

    const [assignRes] = await Promise.all([
      adminPage.waitForResponse((r) => r.url().includes(`/admin/class-requests/${classOpen.requestId}/assign-tutor`) && r.request().method() === 'PATCH'),
      assignBtn.click(),
    ]);
    expect(assignRes.status()).toBe(200);

    const dbClass = getClassRequestByCode(classOpen.classCode);
    expect(dbClass.status).toBe('WAITING_PAYMENT');
    expect(dbClass.payment_deadline).toBeTruthy();
  });

  // ─────────────────────────────────────────────
  // GIAI ĐOẠN 5: Quy trình Ký quỹ 2 bên & Đối soát ví
  // ─────────────────────────────────────────────
  test('P2-Stage5 (Case 5.1 - 5.3): Đóng phí nhận lớp, nộp học phí kích hoạt ACTIVE và hủy nhận lớp hoàn tiền', async () => {
    // Case 5.1: Tutor A đóng phí nhận lớp (35% của 2.000.000 = 700.000)
    await activatePage(tutorAPage, 'Stage 5 — Gia sư A đóng phí nhận lớp');
    await tutorOpenOfflineTab(tutorAPage);
    const payCard = tutorAPage.locator('div').filter({ hasText: classOpen.classCode }).filter({ has: tutorAPage.getByRole('button', { name: /Thanh toán phí & Nhận lớp/i }) }).last();
    await expect(payCard).toBeVisible({ timeout: 15_000 });
    await payCard.getByRole('button', { name: /Thanh toán phí & Nhận lớp/i }).click();

    const [payCommRes] = await Promise.all([
      tutorAPage.waitForResponse((r) => r.url().includes(`/class-requests/${classOpen.requestId}/pay-commission`) && r.request().method() === 'POST'),
      tutorAPage.getByRole('button', { name: /Xác nhận thanh toán/i }).click(),
    ]);
    expect(payCommRes.status()).toBe(200);

    const tutorAfter51 = getWalletBalance(TUTOR_A_EMAIL);
    expect(tutorAfter51).toBe(tutorABalanceBefore - 700_000);
    expect(getClassRequestByCode(classOpen.classCode).status).toBe('WAITING_PAYMENT');

    // Case 5.2: Student nộp học phí tháng đầu (2.000.000) -> ACTIVE + OfflineClass + refund_deadline
    await studentOpenOfflineTab(studentPage);
    const studentPayCard = await findCardWithButton(studentPage, classOpen.classCode, /Nộp học phí tháng đầu ngay/i);

    const [payTuitionRes] = await Promise.all([
      studentPage.waitForResponse((r) => r.url().includes(`/class-requests/${classOpen.requestId}/pay-tuition`) && r.request().method() === 'POST'),
      studentPayCard.getByRole('button', { name: /Nộp học phí tháng đầu ngay/i }).click(),
    ]);
    expect(payTuitionRes.status()).toBe(200);

    const studentAfter52 = getWalletBalance(STUDENT_EMAIL);
    expect(studentAfter52).toBe(studentBalanceBefore - 2_000_000);
    const offlineClassOpen = getOfflineClassByCode(classOpen.classCode);
    expect(offlineClassOpen).toBeTruthy();
    expect(offlineClassOpen.status).toBe('ACTIVE');
    expect(offlineClassOpen.refund_deadline).toBeTruthy();

    // Case 5.3: Chuẩn bị Class_Direct (OPEN) -> Tutor A ứng tuyển -> Admin giao -> Student nộp học phí -> Tutor A bấm Hủy nhận lớp trên UI -> hoàn 100% cho Student & lớp về OPEN
    await applyToClassAsTutor(tutorAPage, classDirect.requestId);
    const directRow = await adminSearchClassRow(adminPage, classDirect.classCode);
    await directRow.getByRole('button', { name: /Giao Lớp/i }).click();
    await Promise.all([
      adminPage.waitForResponse((r) => r.url().includes(`/admin/class-requests/${classDirect.requestId}/assign-tutor`)),
      adminPage.getByRole('button', { name: /Giao Lớp cho Gia Sư này/i }).first().click(),
    ]);

    const studentBalBefore53 = getWalletBalance(STUDENT_EMAIL);
    await studentOpenOfflineTab(studentPage);
    const directStudentPayCard = await findCardWithButton(studentPage, classDirect.classCode, /Nộp học phí tháng đầu ngay/i);
    await Promise.all([
      studentPage.waitForResponse((r) => r.url().includes(`/class-requests/${classDirect.requestId}/pay-tuition`)),
      directStudentPayCard.getByRole('button', { name: /Nộp học phí tháng đầu ngay/i }).click(),
    ]);
    expect(getWalletBalance(STUDENT_EMAIL)).toBe(studentBalBefore53 - 2_000_000);

    // Tutor A bấm Hủy nhận lớp trên UI -> hoàn tiền 100% cho Student và đưa lớp về OPEN
    await tutorOpenOfflineTab(tutorAPage);
    const cancelCard = await findCardWithButton(tutorAPage, classDirect.classCode, /Hủy nhận lớp/i);
    const [cancelRes] = await Promise.all([
      tutorAPage.waitForResponse((r) => r.url().includes(`/class-requests/${classDirect.requestId}/cancel-assignment`) && r.request().method() === 'POST'),
      cancelCard.getByRole('button', { name: /Hủy nhận lớp/i }).click(),
    ]);
    expect(cancelRes.status()).toBe(200);
    expect(getWalletBalance(STUDENT_EMAIL)).toBe(studentBalBefore53);
    expect(getClassRequestByCode(classDirect.classCode).status).toBe('OPEN');
  });

  // ─────────────────────────────────────────────
  // GIAI ĐOẠN 6: Quá hạn thanh toán 48h (Auto-expiration)
  // ─────────────────────────────────────────────
  test('P2-Stage6 (Case 6.1): Quá hạn thanh toán 48h -> hoàn tiền học viên và đưa lớp về OPEN', async () => {
    await activatePage(tutorBPage, 'Stage 6 — Gia sư B ứng tuyển lớp để test quá hạn 48h');
    await applyToClassAsTutor(tutorBPage, classDirect.requestId);
    const directRow = await adminSearchClassRow(adminPage, classDirect.classCode);
    await directRow.getByRole('button', { name: /Giao Lớp/i }).click();
    await Promise.all([
      adminPage.waitForResponse((r) => r.url().includes(`/admin/class-requests/${classDirect.requestId}/assign-tutor`)),
      adminPage.getByRole('button', { name: /Giao Lớp cho Gia Sư này/i }).last().click(),
    ]);

    // Student nộp học phí trước, Tutor chưa đóng phí -> quá hạn 48h
    const balBefore61 = getWalletBalance(STUDENT_EMAIL);
    await studentOpenOfflineTab(studentPage);
    const payCard = await findCardWithButton(studentPage, classDirect.classCode, /Nộp học phí tháng đầu ngay/i);
    await Promise.all([
      studentPage.waitForResponse((r) => r.url().includes(`/class-requests/${classDirect.requestId}/pay-tuition`)),
      payCard.getByRole('button', { name: /Nộp học phí tháng đầu ngay/i }).click(),
    ]);
    expect(getWalletBalance(STUDENT_EMAIL)).toBe(balBefore61 - 2_000_000);

    // Lùi payment_deadline về quá khứ 2 giờ rồi gọi check-expiration với token Admin
    setPaymentDeadlinePast(classDirect.classCode);
    const adminToken = await adminPage.evaluate(
      () => sessionStorage.getItem('access_token') || localStorage.getItem('access_token') || ''
    );
    const expRes = await adminPage.request.post(`${BACKEND_API_URL}/class-requests/${classDirect.requestId}/check-expiration`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      data: {},
    });
    expect(expRes.status()).toBe(200);

    expect(getWalletBalance(STUDENT_EMAIL)).toBe(balBefore61);
    expect(getClassRequestByCode(classDirect.classCode).status).toBe('OPEN');
  });

  // ─────────────────────────────────────────────
  // GIAI ĐOẠN 7: Khiếu nại & Hoàn tiền trong 7 ngày
  // ─────────────────────────────────────────────
  test('P2-Stage7 (Case 7.1 - 7.4): Tạo refund ticket, từ chối, duyệt hoàn tiền và chặn quá hạn 7 ngày', async () => {
    const studentBalStart7 = getWalletBalance(STUDENT_EMAIL);
    const tutorBalStart7 = getWalletBalance(TUTOR_A_EMAIL);

    // Case 7.1: Student tạo khiếu nại trong 7 ngày trên classOpen (ACTIVE)
    await activatePage(studentPage, 'Stage 7 — Học viên tạo khiếu nại hoàn tiền');
    await studentOpenOfflineTab(studentPage);
    await studentPage.getByRole('button', { name: /Lớp đã giao/i }).click();
    const activeCard = await findCardWithButton(studentPage, classOpen.classCode, /Yêu cầu hủy lớp \/ Hoàn tiền/i);
    await activeCard.getByRole('button', { name: /Yêu cầu hủy lớp \/ Hoàn tiền/i }).click();

    await studentPage.getByPlaceholder(/Nhập chi tiết lý do sự cố/i).fill('Gia sư đổi lịch đột xuất (E2E reject test)');
    const [ticket1Res] = await Promise.all([
      studentPage.waitForResponse((r) => r.url().includes('/refund-tickets') && r.request().method() === 'POST'),
      studentPage.getByRole('button', { name: /Gửi yêu cầu hủy lớp/i }).click(),
    ]);
    expect(ticket1Res.status()).toBe(201);

    // Case 7.4: Admin từ chối Refund Ticket -> lớp tiếp tục ACTIVE
    await adminPage.goto('/admin/class-requests');
    await adminPage.getByRole('button', { name: /Xử lý Yêu cầu Hoàn tiền 7 ngày/i }).click();
    const offlineClassOpen = getOfflineClassByCode(classOpen.classCode);
    const ticketRow = adminPage.locator('tbody tr').filter({ hasText: offlineClassOpen.class_offline_code }).first();
    await expect(ticketRow).toBeVisible({ timeout: 15_000 });
    await ticketRow.getByRole('button', { name: /Xử lý Hoàn tiền/i }).click();

    const [rejectTicketRes] = await Promise.all([
      adminPage.waitForResponse((r) => r.url().includes('/admin/refund-tickets/') && r.request().method() === 'PATCH'),
      adminPage.getByRole('button', { name: /Từ chối Ticket/i }).click(),
    ]);
    expect(rejectTicketRes.status()).toBe(200);
    expect(getOfflineClassByCode(classOpen.classCode).status).toBe('ACTIVE');

    // Case 7.3: Student gửi lại ticket mới -> Admin duyệt COMPLETED (TUTOR_FAULT: HV 100%, GS 80%)
    await studentOpenOfflineTab(studentPage);
    await studentPage.getByRole('button', { name: /Lớp đã giao/i }).click();
    const activeCard2 = await findCardWithButton(studentPage, classOpen.classCode, /Yêu cầu hủy lớp \/ Hoàn tiền/i);
    await activeCard2.getByRole('button', { name: /Yêu cầu hủy lớp \/ Hoàn tiền/i }).click();
    await studentPage.getByPlaceholder(/Nhập chi tiết lý do sự cố/i).fill('Lỗi gia sư không đến dạy (E2E approve test)');
    const [ticket2Res] = await Promise.all([
      studentPage.waitForResponse((r) => r.url().includes('/refund-tickets') && r.request().method() === 'POST'),
      studentPage.getByRole('button', { name: /Gửi yêu cầu hủy lớp/i }).click(),
    ]);
    expect(ticket2Res.status()).toBe(201);

    await adminPage.goto('/admin/class-requests');
    await adminPage.getByRole('button', { name: /Xử lý Yêu cầu Hoàn tiền 7 ngày/i }).click();
    const ticketRow2 = adminPage.locator('tbody tr').filter({ hasText: offlineClassOpen.class_offline_code }).filter({ has: adminPage.getByRole('button', { name: /Xử lý Hoàn tiền/i }) }).first();
    await ticketRow2.getByRole('button', { name: /Xử lý Hoàn tiền/i }).click();

    await adminPage.locator('input[name="fault_type"][value="TUTOR_FAULT"]').check();
    await adminPage.getByPlaceholder(/Nhập lý do kết luận/i).fill('Xác minh lỗi phía gia sư');
    const [approveTicketRes] = await Promise.all([
      adminPage.waitForResponse((r) => r.url().includes('/admin/refund-tickets/') && r.request().method() === 'PATCH'),
      adminPage.getByRole('button', { name: /Chốt Hoàn Tiền & Hủy Lớp/i }).click(),
    ]);
    expect(approveTicketRes.status()).toBe(200);

    // Đối soát ví: HV hoàn 100% (+2.000.000), GS hoàn 80% (+560.000), lớp -> CANCELLED
    expect(getWalletBalance(STUDENT_EMAIL)).toBe(studentBalStart7 + 2_000_000);
    expect(getWalletBalance(TUTOR_A_EMAIL)).toBe(tutorBalStart7 + 560_000);
    expect(getOfflineClassByCode(classOpen.classCode).status).toBe('CANCELLED');

    // Case 7.2: Kích hoạt Class_Accept lên ACTIVE rồi lùi refund_deadline về quá khứ -> chặn 400
    await tutorOpenOfflineTab(tutorAPage);
    const acceptPayCard = tutorAPage.locator('div').filter({ hasText: classAccept.classCode }).filter({ has: tutorAPage.getByRole('button', { name: /Thanh toán phí & Nhận lớp/i }) }).last();
    await acceptPayCard.getByRole('button', { name: /Thanh toán phí & Nhận lớp/i }).click();
    await Promise.all([
      tutorAPage.waitForResponse((r) => r.url().includes(`/class-requests/${classAccept.requestId}/pay-commission`)),
      tutorAPage.getByRole('button', { name: /Xác nhận thanh toán/i }).click(),
    ]);

    await studentOpenOfflineTab(studentPage);
    const acceptStudentPay = studentPage.locator('div').filter({ hasText: classAccept.classCode }).filter({ has: studentPage.getByRole('button', { name: /Nộp học phí tháng đầu ngay/i }) }).last();
    await Promise.all([
      studentPage.waitForResponse((r) => r.url().includes(`/class-requests/${classAccept.requestId}/pay-tuition`)),
      acceptStudentPay.getByRole('button', { name: /Nộp học phí tháng đầu ngay/i }).click(),
    ]);

    const offlineClassAccept = getOfflineClassByCode(classAccept.classCode);
    expect(offlineClassAccept.status).toBe('ACTIVE');
    setRefundDeadlinePast(offlineClassAccept.class_id);

    await studentOpenOfflineTab(studentPage);
    await studentPage.getByRole('button', { name: /Lớp đã giao/i }).click();
    const expiredCard = await findCardWithButton(studentPage, classAccept.classCode, /Yêu cầu hủy lớp \/ Hoàn tiền/i);
    await expiredCard.getByRole('button', { name: /Yêu cầu hủy lớp \/ Hoàn tiền/i }).click();
    await studentPage.getByPlaceholder(/Nhập chi tiết lý do sự cố/i).fill('Thử gửi khi đã quá hạn 7 ngày');
    const [expiredRes] = await Promise.all([
      studentPage.waitForResponse((r) => r.url().includes('/refund-tickets') && r.request().method() === 'POST'),
      studentPage.getByRole('button', { name: /Gửi yêu cầu hủy lớp/i }).click(),
    ]);
    expect(expiredRes.status()).toBe(400);
  });
});
