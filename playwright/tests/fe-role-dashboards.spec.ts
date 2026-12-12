import { test, expect } from '../helpers/demoFixture';
import { demoPause, loginViaUI } from '../helpers/uiHelpers';

test.describe('Frontend Role Dashboards & Protected Routes', () => {
  test('UI-ROLE-01: Truy cập Dashboard khi chưa đăng nhập bị chuyển về /auth', async ({ page }) => {
    await page.goto('/student/dashboard');
    await expect(page).toHaveURL(/\/auth/);
    await demoPause(page, 'Chưa đăng nhập bị chặn về /auth');
  });

  test('UI-ROLE-02: Học viên đăng nhập và xem Student Dashboard + trang Tìm gia sư', async ({ page }) => {
    const email = process.env.STUDENT_EMAIL;
    const password = process.env.STUDENT_PASSWORD;
    test.skip(!email || !password, 'Thiếu STUDENT_EMAIL hoặc STUDENT_PASSWORD trong playwright/.env.test');

    await loginViaUI(page, email!, password!);
    await page.waitForURL((url) => !url.pathname.startsWith('/auth'), { timeout: 15_000 });

    await page.goto('/student/dashboard');
    await expect(page).toHaveURL(/\/student\/dashboard/);
    await demoPause(page, 'Đang xem Student Dashboard');

    await page.goto('/tim-gia-su');
    await expect(page).toHaveURL(/\/tim-gia-su/);
    await demoPause(page, 'Đang xem trang Tìm gia sư');
  });

  test('UI-ROLE-03: Gia sư đăng nhập và xem Teacher Dashboard', async ({ page }) => {
    const email = process.env.TUTOR_EMAIL;
    const password = process.env.TUTOR_PASSWORD;
    test.skip(!email || !password, 'Thiếu TUTOR_EMAIL hoặc TUTOR_PASSWORD trong playwright/.env.test');

    await loginViaUI(page, email!, password!);
    await page.waitForURL(/\/teacher\/dashboard/, { timeout: 15_000 });
    await expect(page).toHaveURL(/\/teacher\/dashboard/);
    await demoPause(page, 'Đang xem Teacher Dashboard');
  });
});
