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


