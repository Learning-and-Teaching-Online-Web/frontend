export type ClassApplicationStatusCode =
  | 'PENDING'
  | 'APPROVED'
  | 'APPROVED_WAITING_FEE'
  | 'REJECTED'
  | 'EXPIRED'
  | 'CANCELLED';

export interface ClassApplicationLike {
  application_id: string;
  applicant_phone?: string | null;
  status: string;
  created_at?: string | null;
  tutor?: {
    tutor_id?: string | null;
    full_name?: string;
  } | null;
}

export interface TutorApplicationLookup<T extends ClassApplicationLike> {
  activeApplication: T | null;
  previousInactiveApplication: T | null;
}

export interface ApplicationStatusBadgeDisplay {
  label: string;
  background: string;
  color: string;
}

export interface EscrowPaymentItemLike {
  type?: string | null;
  status?: string | null;
}

export interface TutorOfflineCardEvalInput {
  classStatus?: string | null;
  isActiveOfflineClass?: boolean;
  isAssignedToMe?: boolean;
  myApplicationStatus?: string | null;
  isTutorPaid: boolean;
  isTutorRefunded: boolean;
  isDeadlineExpired: boolean;
}

export interface TutorOfflineCardEvalResult {
  isAssignedSubTabMatch: boolean;
  isOwnApplicationExpired: boolean;
  isClassClosedUnselected: boolean;
  isWaitingFee: boolean;
}

const ACTIVE_STATUS_SET: ReadonlySet<string> = new Set<ClassApplicationStatusCode>([
  'PENDING',
  'APPROVED',
  'APPROVED_WAITING_FEE',
]);

const REASSIGNABLE_STATUS_SET: ReadonlySet<string> = new Set<ClassApplicationStatusCode>([
  'EXPIRED',
  'CANCELLED',
  'REJECTED',
]);

export function isActiveApplicationStatus(status?: string | null): boolean {
  if (!status) return false;
  return ACTIVE_STATUS_SET.has(status);
}

export function isReassignableApplicationStatus(status?: string | null): boolean {
  if (!status) return false;
  return REASSIGNABLE_STATUS_SET.has(status);
}

export function canAdminReassignApplication(
  classStatus?: string | null,
  applicationStatus?: string | null,
): boolean {
  return classStatus === 'OPEN' && isReassignableApplicationStatus(applicationStatus);
}

function isMatchingTutorApplication(
  app: ClassApplicationLike,
  tutorId?: string | null,
  tutorPhone?: string | null,
): boolean {
  if (tutorId && app.tutor?.tutor_id && app.tutor.tutor_id === tutorId) {
    return true;
  }
  const normalizedPhone = tutorPhone?.trim() ?? '';
  const normalizedAppPhone = app.applicant_phone?.trim() ?? '';
  if (normalizedPhone !== '' && normalizedAppPhone !== '' && normalizedPhone === normalizedAppPhone) {
    return true;
  }
  return false;
}

/**
 * Tách đơn đang hiệu lực (PENDING/APPROVED) khỏi đơn lịch sử đã kết thúc (EXPIRED/CANCELLED/REJECTED)
 * để khi lớp quay về OPEN, gia sư từng hết hạn hoặc hủy vẫn mở lại được form đăng ký dạy lại.
 */
export function findTutorApplications<T extends ClassApplicationLike>(
  applications: readonly T[] | null | undefined,
  tutorId?: string | null,
  tutorPhone?: string | null,
): TutorApplicationLookup<T> {
  if (!applications || applications.length === 0) {
    return { activeApplication: null, previousInactiveApplication: null };
  }

  const myApps = applications.filter((app) => isMatchingTutorApplication(app, tutorId, tutorPhone));
  if (myApps.length === 0) {
    return { activeApplication: null, previousInactiveApplication: null };
  }

  const activeApplication = myApps.find((app) => isActiveApplicationStatus(app.status)) ?? null;
  if (activeApplication) {
    return { activeApplication, previousInactiveApplication: null };
  }

  const previousInactiveApplication =
    myApps.find((app) => isReassignableApplicationStatus(app.status)) ?? null;

  return { activeApplication: null, previousInactiveApplication };
}

export function getApplicationStatusDisplay(status?: string | null): ApplicationStatusBadgeDisplay {
  switch (status) {
    case 'APPROVED':
      return { label: 'ĐÃ CHỌN', background: '#dcfce7', color: '#15803d' };
    case 'APPROVED_WAITING_FEE':
      return { label: 'CHỜ ĐÓNG PHÍ ESCROW', background: '#fef3c7', color: '#b45309' };
    case 'EXPIRED':
      return { label: 'HẾT HẠN ĐÓNG PHÍ', background: '#fef3c7', color: '#b45309' };
    case 'CANCELLED':
      return { label: 'ĐÃ HỦY NHẬN LỚP', background: '#fee2e2', color: '#991b1b' };
    case 'REJECTED':
      return { label: 'TỪ CHỐI', background: '#fee2e2', color: '#b91c1c' };
    case 'PENDING':
    default:
      return { label: 'CHỜ DUYỆT', background: '#fef3c7', color: '#b45309' };
  }
}

/**
 * Kiểm tra trạng thái thanh toán phí nhận lớp của gia sư ở lượt hiện tại,
 * tránh để bản ghi REFUNDED của lượt cũ che mất nút đóng phí khi lớp đang ở lượt WAITING_PAYMENT mới.
 */
export function resolveCurrentTutorEscrowState(
  classStatus?: string | null,
  tutorPaymentStatus?: string | null,
  payments?: readonly EscrowPaymentItemLike[] | null,
): { isTutorPaid: boolean; isTutorRefunded: boolean } {
  if (classStatus === 'WAITING_PAYMENT') {
    if (tutorPaymentStatus) {
      return {
        isTutorPaid: tutorPaymentStatus === 'PAID',
        isTutorRefunded: tutorPaymentStatus === 'REFUNDED',
      };
    }
    const hasPaid = (payments ?? []).some(
      (p) => p.type === 'TUTOR_PLACEMENT_FEE' && p.status === 'PAID',
    );
    return { isTutorPaid: hasPaid, isTutorRefunded: false };
  }

  const isTutorPaid =
    tutorPaymentStatus === 'PAID' ||
    (payments ?? []).some((p) => p.type === 'TUTOR_PLACEMENT_FEE' && p.status === 'PAID');
  const isTutorRefunded =
    classStatus !== 'OPEN' &&
    (tutorPaymentStatus === 'REFUNDED' ||
      (payments ?? []).some((p) => p.type === 'TUTOR_PLACEMENT_FEE' && p.status === 'REFUNDED'));

  return { isTutorPaid, isTutorRefunded };
}

export function isEscrowDeadlineExpired(
  paymentDeadline?: string | null,
  nowMs: number = Date.now(),
): boolean {
  if (!paymentDeadline) return false;
  const deadlineMs = new Date(paymentDeadline).getTime();
  if (!Number.isFinite(deadlineMs)) return false;
  return deadlineMs <= nowMs;
}

export function canStudentSubmitEscrowPayment(input: {
  classStatus?: string | null;
  isStudentPaid: boolean;
  isDeadlineExpired: boolean;
}): boolean {
  return input.classStatus === 'WAITING_PAYMENT' && !input.isStudentPaid && !input.isDeadlineExpired;
}

/**
 * Phân tách rõ trạng thái thẻ lớp Offline của từng Gia sư:
 * - Gia sư A được giao lớp nhưng để trễ hạn đóng phí -> isOwnApplicationExpired = true.
 * - Gia sư B chỉ nộp đơn ứng tuyển (PENDING), chưa được Admin giao lớp mà lớp hết hạn từ phía Học viên ->
 *   isOwnApplicationExpired = false, isClassClosedUnselected = true (không báo oan Gia sư B trễ hạn đóng phí).
 */
export function evaluateTutorOfflineCardFlags(
  input: TutorOfflineCardEvalInput,
): TutorOfflineCardEvalResult {
  const isCancelledClass = input.classStatus === 'CANCELLED';
  const isMyApplicationCancelled = input.myApplicationStatus === 'CANCELLED';

  const isAssignedSubTabMatch =
    !isCancelledClass &&
    Boolean(input.isAssignedToMe || input.isActiveOfflineClass || input.classStatus === 'ACTIVE');

  const isOwnApplicationExpired =
    !input.isTutorRefunded &&
    !isCancelledClass &&
    !isMyApplicationCancelled &&
    (input.myApplicationStatus === 'EXPIRED' ||
      (input.classStatus === 'WAITING_PAYMENT' &&
        Boolean(input.isAssignedToMe) &&
        input.isDeadlineExpired &&
        !input.isTutorPaid));

  const isClassClosedUnselected =
    input.classStatus === 'EXPIRED' &&
    !input.isTutorRefunded &&
    !isOwnApplicationExpired &&
    !isCancelledClass &&
    !isMyApplicationCancelled;

  const isWaitingFee =
    input.classStatus === 'WAITING_PAYMENT' &&
    Boolean(input.isAssignedToMe) &&
    !isOwnApplicationExpired &&
    !input.isTutorRefunded &&
    !isCancelledClass &&
    !isMyApplicationCancelled;

  return {
    isAssignedSubTabMatch,
    isOwnApplicationExpired,
    isClassClosedUnselected,
    isWaitingFee,
  };
}

/**
 * Kiểm tra lớp Offline đã quá hạn bảo hộ hủy lớp / hoàn tiền hay chưa.
 * Trả về true nếu quá hạn hoặc không có mốc thời hạn hợp lệ.
 */
export function isRefundProtectionExpired(
  refundDeadline?: string | null,
  nowMs: number = Date.now(),
): boolean {
  if (!refundDeadline) return true;
  const deadlineMs = new Date(refundDeadline).getTime();
  if (!Number.isFinite(deadlineMs)) return true;
  return nowMs > deadlineMs;
}

export interface RefundRequesterInfo {
  role: 'student' | 'tutor' | 'admin' | 'unknown';
  roleLabel: string;
  displayName: string;
  reason: string;
}

/**
 * Chuẩn hóa thông tin người gửi yêu cầu hủy lớp (RefundTicket) để hiển thị nhất quán
 * trên cả 3 giao diện Admin, Học viên và Gia sư.
 */
export function getRefundRequesterInfo(ticket?: any): RefundRequesterInfo {
  const req = ticket?.requester;
  const rawRole = String(req?.role || '').toLowerCase();
  const role: RefundRequesterInfo['role'] =
    rawRole === 'student' || rawRole === 'tutor' || rawRole === 'admin'
      ? rawRole
      : 'unknown';

  const roleLabel =
    role === 'student'
      ? 'Học viên'
      : role === 'tutor'
        ? 'Gia sư'
        : role === 'admin'
          ? 'Quản trị viên'
          : 'Người dùng';

  let displayName = '';
  if (role === 'tutor') {
    const name = req?.tutor_profile?.full_name?.trim();
    const code = req?.tutor_profile?.tutor_code?.trim();
    if (name) {
      displayName = code ? `${name} (${code})` : name;
    }
  } else if (role === 'student') {
    const name = req?.student_profile?.full_name?.trim();
    if (name) displayName = name;
  } else if (role === 'admin') {
    const name = req?.admin_profile?.full_name?.trim();
    if (name) displayName = name;
  }

  if (!displayName) {
    displayName =
      req?.student_profile?.full_name?.trim() ||
      req?.tutor_profile?.full_name?.trim() ||
      req?.admin_profile?.full_name?.trim() ||
      req?.email ||
      (ticket?.requested_by ? `ID: ${String(ticket.requested_by).slice(0, 8)}` : 'Không xác định');
  }

  return {
    role,
    roleLabel,
    displayName,
    reason: String(ticket?.reason || '').trim(),
  };
}

/**
 * Lọc danh sách yêu cầu / lớp Offline phía Học viên theo mã lớp (tự bỏ tiền tố MS:),
 * môn học, địa chỉ hoặc tên gia sư.
 */
export function matchesStudentClassSearch(item: any, rawQuery: string): boolean {
  const trimmed = rawQuery.trim().toLowerCase();
  if (!trimmed) return true;

  const cleanQuery = trimmed.replace(/^ms:\s*/i, '').trim();
  const code = String(item?.code || item?.class_code || item?.class_offline_code || '')
    .replace(/^ms:\s*/i, '')
    .toLowerCase();
  const subject = String(item?.subject_name || '').toLowerCase();
  const address = String(item?.address_detail || '').toLowerCase();
  const district = String(item?.district || '').toLowerCase();
  const province = String(item?.province || '').toLowerCase();
  const tutorName = String(
    item?.tutor_name ||
      item?.assigned_tutor?.full_name ||
      item?.selected_tutor?.full_name ||
      ''
  ).toLowerCase();

  return (
    (cleanQuery !== '' && code.includes(cleanQuery)) ||
    code.includes(trimmed) ||
    subject.includes(trimmed) ||
    address.includes(trimmed) ||
    district.includes(trimmed) ||
    province.includes(trimmed) ||
    tutorName.includes(trimmed)
  );
}

export type StudentOfflineSubTab = 'WAITING_PAYMENT' | 'ASSIGNED' | 'OPEN' | 'CANCELLED';

export interface StudentOfflineTabCounts {
  WAITING_PAYMENT: number;
  ASSIGNED: number;
  OPEN: number;
  CANCELLED: number;
}

/**
 * Phân loại dứt khoát mỗi lớp Offline của Học viên vào ĐÚNG 1 tab vòng đời (không trùng lặp):
 * - WAITING_PAYMENT: Chờ thanh toán giữ chỗ 48h
 * - ASSIGNED: Lớp đã giao (ACTIVE, bao gồm cả lớp đang có yêu cầu hủy chờ Admin duyệt)
 * - OPEN: Đang tìm gia sư (WAITING_TUTOR_CONFIRM, OPEN, PENDING_ADMIN)
 * - CANCELLED: Đã hủy / Hết hạn / Bị từ chối (CANCELLED, EXPIRED, REJECTED)
 */
export function classifyStudentOfflineSubTab(item: any): StudentOfflineSubTab {
  const status = String(item?.status || '').toUpperCase();
  if (status === 'WAITING_PAYMENT') return 'WAITING_PAYMENT';
  if (item?.is_active_offline_class && status === 'ACTIVE') return 'ASSIGNED';
  if (status === 'ACTIVE') return 'ASSIGNED';
  if (status === 'CANCELLED' || status === 'EXPIRED' || status === 'REJECTED') {
    return 'CANCELLED';
  }
  return 'OPEN';
}

export function countStudentOfflineSubTabs(items: readonly any[]): StudentOfflineTabCounts {
  const counts: StudentOfflineTabCounts = {
    WAITING_PAYMENT: 0,
    ASSIGNED: 0,
    OPEN: 0,
    CANCELLED: 0,
  };
  for (const item of items) {
    counts[classifyStudentOfflineSubTab(item)] += 1;
  }
  return counts;
}

/**
 * Tự chọn tab mở mặc định thông minh theo thứ tự ưu tiên:
 * Chờ thanh toán -> Lớp đã giao -> Đang tìm gia sư -> Đã hủy / Hết hạn.
 */
export function pickDefaultStudentOfflineSubTab(
  counts: StudentOfflineTabCounts,
): StudentOfflineSubTab {
  if (counts.WAITING_PAYMENT > 0) return 'WAITING_PAYMENT';
  if (counts.ASSIGNED > 0) return 'ASSIGNED';
  if (counts.OPEN > 0) return 'OPEN';
  if (counts.CANCELLED > 0) return 'CANCELLED';
  return 'ASSIGNED';
}

function getTimestampSafe(val?: string | null, fallback = 0): number {
  if (!val) return fallback;
  const ms = new Date(val).getTime();
  return Number.isFinite(ms) ? ms : fallback;
}

function hasPendingRefundTicket(item: any): boolean {
  const tickets = item?.refund_tickets || item?.refundTickets || [];
  return tickets.some((t: any) => t.status === 'PENDING') || Boolean(item?.has_pending_refund);
}

const OPEN_SUB_ORDER: Record<string, number> = {
  WAITING_TUTOR_CONFIRM: 1,
  OPEN: 2,
  PENDING_ADMIN: 3,
};

const GLOBAL_TAB_ORDER: Record<StudentOfflineSubTab, number> = {
  WAITING_PAYMENT: 1,
  ASSIGNED: 2,
  OPEN: 3,
  CANCELLED: 4,
};

/**
 * Sắp xếp thông minh danh sách lớp bên trong từng tab (hoặc khi tìm kiếm xuyên tab):
 * - WAITING_PAYMENT: Hạn đóng tiền (payment_deadline) gần nhất lên đầu
 * - ASSIGNED: Lớp đang chờ duyệt hủy lên đầu, tiếp theo là mới nhất
 * - OPEN: WAITING_TUTOR_CONFIRM -> OPEN -> PENDING_ADMIN, mới nhất lên đầu
 * - CANCELLED: REJECTED (cần sửa & gửi lại) lên đầu, tiếp theo là mới nhất
 */
export function sortStudentOfflineClasses<T extends Record<string, any>>(
  items: readonly T[],
  scope: StudentOfflineSubTab | 'SEARCH_ALL',
): T[] {
  return [...items].sort((a, b) => {
    if (scope === 'SEARCH_ALL') {
      const tabA = classifyStudentOfflineSubTab(a);
      const tabB = classifyStudentOfflineSubTab(b);
      if (tabA !== tabB) {
        return GLOBAL_TAB_ORDER[tabA] - GLOBAL_TAB_ORDER[tabB];
      }
    }

    const effectiveTab = scope === 'SEARCH_ALL' ? classifyStudentOfflineSubTab(a) : scope;

    if (effectiveTab === 'WAITING_PAYMENT') {
      const deadA = getTimestampSafe(a.payment_deadline, Number.MAX_SAFE_INTEGER);
      const deadB = getTimestampSafe(b.payment_deadline, Number.MAX_SAFE_INTEGER);
      if (deadA !== deadB) return deadA - deadB;
    } else if (effectiveTab === 'ASSIGNED') {
      const pendA = hasPendingRefundTicket(a) ? 0 : 1;
      const pendB = hasPendingRefundTicket(b) ? 0 : 1;
      if (pendA !== pendB) return pendA - pendB;
    } else if (effectiveTab === 'OPEN') {
      const rankA = OPEN_SUB_ORDER[String(a.status || '').toUpperCase()] ?? 99;
      const rankB = OPEN_SUB_ORDER[String(b.status || '').toUpperCase()] ?? 99;
      if (rankA !== rankB) return rankA - rankB;
    } else if (effectiveTab === 'CANCELLED') {
      const rejA = String(a.status || '').toUpperCase() === 'REJECTED' ? 0 : 1;
      const rejB = String(b.status || '').toUpperCase() === 'REJECTED' ? 0 : 1;
      if (rejA !== rejB) return rejA - rejB;
    }

    return getTimestampSafe(b.created_at) - getTimestampSafe(a.created_at);
  });
}


