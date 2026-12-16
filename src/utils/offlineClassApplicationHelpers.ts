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

