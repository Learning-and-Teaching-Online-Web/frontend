import type { ClassSession, EnrolledCourse } from '../data/mockStudentData';
import type { StudentClassRequest } from '../components/student/tabs/ClassRequestsTab';
import {
  isScheduleSessionOverdue,
  parseScheduleTimestamp,
  resolveScheduleLifecycleStatus,
} from './scheduleStatusHelpers';

export interface OverviewUrgentItem {
  id: string;
  severity: 'warning' | 'info';
  title: string;
  description: string;
  actionLabel: string;
  targetTab: 'class-requests' | 'courses';
}

/**
 * Đếm số buổi học trực tuyến đang diễn ra hoặc sắp tới (chưa kết thúc, chưa hủy).
 */
export function countUpcomingLiveSessions(sessions: readonly ClassSession[]): number {
  return sessions.filter((s) => {
    const normalized = (s.status || '').trim().toLowerCase();
    return normalized === 'ongoing' || normalized === 'upcoming' || normalized === 'scheduled';
  }).length;
}

/**
 * Chọn buổi học trực tuyến ưu tiên hiển thị trên trang Tổng quan:
 * 1. Buổi đang diễn ra (ongoing) gần nhất.
 * 2. Buổi sắp diễn ra (upcoming/scheduled) chưa quá hạn có startTime sớm nhất.
 * 3. Nếu không còn buổi tương lai, chọn buổi quá hạn chưa kết thúc gần hiện tại nhất.
 */
export function pickNextOverviewSession(
  sessions: readonly ClassSession[],
  now: Date = new Date()
): ClassSession | undefined {
  if (!sessions || sessions.length === 0) return undefined;

  const active = sessions.filter((s) => {
    const status = (s.status || '').trim().toLowerCase();
    return status === 'ongoing' || status === 'upcoming' || status === 'scheduled';
  });

  if (active.length === 0) return undefined;

  const ongoing = active
    .filter((s) => (s.status || '').trim().toLowerCase() === 'ongoing')
    .sort((a, b) => (parseScheduleTimestamp(a.startTime) ?? 0) - (parseScheduleTimestamp(b.startTime) ?? 0));
  if (ongoing.length > 0) return ongoing[0];

  const futureUpcoming = active
    .filter(
      (s) =>
        !isScheduleSessionOverdue({
          status: s.status,
          startTime: s.startTime,
          endTime: s.endTime,
          now,
        })
    )
    .sort((a, b) => (parseScheduleTimestamp(a.startTime) ?? 0) - (parseScheduleTimestamp(b.startTime) ?? 0));
  if (futureUpcoming.length > 0) return futureUpcoming[0];

  // Fallback: buổi chưa kết thúc gần thời điểm hiện tại nhất
  const overdue = [...active].sort(
    (a, b) => (parseScheduleTimestamp(b.startTime) ?? 0) - (parseScheduleTimestamp(a.startTime) ?? 0)
  );
  return overdue[0];
}

/**
 * Chuẩn hóa điểm trung bình trắc nghiệm hiển thị trên KPI Card.
 */
export function formatAvgQuizScoreDisplay(scores: readonly number[]): string {
  if (!scores || scores.length === 0) return 'Chưa có';
  const sum = scores.reduce((acc, s) => acc + (Number.isFinite(s) ? s : 0), 0);
  return `${(sum / scores.length).toFixed(1)}/10`;
}

/**
 * Gom các việc cần học viên xử lý ngay (chỉ hiện banner khi mảng không rỗng):
 * - Lớp Offline đang WAITING_PAYMENT mà học viên chưa đóng học phí giữ chỗ
 * - Lớp Offline đang có yêu cầu hủy/hoàn tiền chờ Admin duyệt
 * - Khóa học Online/Video chưa thanh toán (unpaid / pending)
 */
export function buildOverviewUrgentItems(
  classRequests: readonly StudentClassRequest[],
  enrolledCourses: readonly EnrolledCourse[]
): OverviewUrgentItem[] {
  const items: OverviewUrgentItem[] = [];

  const waitingPaymentUnpaid = classRequests.filter((req) => {
    if (req.status !== 'WAITING_PAYMENT') return false;
    const isStudentPaid = (req.payments || []).some(
      (p: any) => p.type === 'STUDENT_TUITION' && p.status === 'PAID'
    );
    return !isStudentPaid;
  });

  if (waitingPaymentUnpaid.length > 0) {
    const first = waitingPaymentUnpaid[0];
    const code = (first.code || first.class_code || '').replace(/^MS:\s*/i, '');
    items.push({
      id: 'offline-waiting-payment',
      severity: 'warning',
      title:
        waitingPaymentUnpaid.length === 1
          ? `Lớp Offline MS: ${code || 'mới'} đang chờ bạn nộp học phí giữ chỗ`
          : `Bạn có ${waitingPaymentUnpaid.length} lớp Offline đang chờ nộp học phí giữ chỗ`,
      description: 'Hoàn tất đóng học phí giữ chỗ trước hạn để kích hoạt lớp học cùng gia sư.',
      actionLabel: 'Thanh toán ngay',
      targetTab: 'class-requests',
    });
  }

  const pendingRefundClasses = classRequests.filter((req) => {
    const tickets = req.refund_tickets || (req as any).refundTickets || [];
    return tickets.some((t: any) => t.status === 'PENDING') || Boolean((req as any).has_pending_refund);
  });

  if (pendingRefundClasses.length > 0) {
    items.push({
      id: 'offline-pending-refund',
      severity: 'info',
      title:
        pendingRefundClasses.length === 1
          ? 'Đang có 1 yêu cầu hủy lớp & hoàn tiền chờ Admin xử lý'
          : `Đang có ${pendingRefundClasses.length} yêu cầu hủy lớp & hoàn tiền chờ Admin xử lý`,
      description: 'Theo dõi trạng thái xử lý và chi tiết yêu cầu trong mục Lớp gia sư Offline.',
      actionLabel: 'Xem chi tiết',
      targetTab: 'class-requests',
    });
  }

  const unpaidCourses = enrolledCourses.filter(
    (c) => c.paymentStatus === 'unpaid' && c.bookingStatus === 'pending'
  );

  if (unpaidCourses.length > 0) {
    items.push({
      id: 'unpaid-courses',
      severity: 'warning',
      title:
        unpaidCourses.length === 1
          ? `Khóa học "${unpaidCourses[0].title}" đang chờ thanh toán`
          : `Bạn có ${unpaidCourses.length} khóa học đang chờ thanh toán`,
      description: 'Hoàn tất thanh toán để mở khóa bài giảng và lịch học trực tuyến.',
      actionLabel: 'Tới khóa học',
      targetTab: 'courses',
    });
  }

  return items;
}

const OFFLINE_PRIORITY: Record<string, number> = {
  WAITING_PAYMENT: 1,
  ACTIVE: 2,
  WAITING_TUTOR_CONFIRM: 3,
  OPEN: 4,
  PENDING_ADMIN: 5,
};

/**
 * Chọn tối đa `limit` lớp Offline nổi bật nhất cho trang Tổng quan
 * (ưu tiên WAITING_PAYMENT -> ACTIVE -> WAITING_TUTOR_CONFIRM -> OPEN -> PENDING_ADMIN -> mới nhất).
 */
export function pickFeaturedOfflineClasses(
  classRequests: readonly StudentClassRequest[],
  limit = 2
): StudentClassRequest[] {
  if (!classRequests || classRequests.length === 0) return [];
  return [...classRequests]
    .sort((a, b) => {
      const pA = OFFLINE_PRIORITY[a.status] ?? 99;
      const pB = OFFLINE_PRIORITY[b.status] ?? 99;
      if (pA !== pB) return pA - pB;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    })
    .slice(0, limit);
}

export function getOfflineClassBriefStatus(item: StudentClassRequest): {
  label: string;
  bg: string;
  color: string;
} {
  const tickets = item.refund_tickets || (item as any).refundTickets || [];
  if (tickets.some((t: any) => t.status === 'PENDING') || (item as any).has_pending_refund) {
    return { label: 'Chờ duyệt hủy', bg: '#fffbeb', color: '#b45309' };
  }
  switch (item.status) {
    case 'ACTIVE':
      return { label: 'Đang hoạt động', bg: '#dcfce7', color: '#15803d' };
    case 'WAITING_PAYMENT':
      return { label: 'Chờ đóng học phí', bg: '#fef3c7', color: '#b45309' };
    case 'WAITING_TUTOR_CONFIRM':
      return { label: 'Chờ gia sư xác nhận', bg: '#ede9fe', color: '#6d28d9' };
    case 'OPEN':
      return { label: 'Đang tìm gia sư', bg: '#dbeafe', color: '#1d4ed8' };
    case 'PENDING_ADMIN':
      return { label: 'Chờ Admin duyệt', bg: '#f1f5f9', color: '#475569' };
    case 'CANCELLED':
      return { label: 'Đã hủy', bg: '#fee2e2', color: '#dc2626' };
    case 'EXPIRED':
      return { label: 'Hết hạn', bg: '#fee2e2', color: '#b91c1c' };
    case 'REJECTED':
      return { label: 'Bị từ chối', bg: '#fee2e2', color: '#dc2626' };
    default:
      return { label: item.status || 'Đang xử lý', bg: '#f1f5f9', color: '#475569' };
  }
}

export function formatStudentLocation(district?: string | null, province?: string | null): string {
  const parts = [district?.trim(), province?.trim()].filter(Boolean);
  return parts.length > 0 ? parts.join(', ') : 'Chưa cập nhật';
}

export function getSessionLifecycleForOverview(session: ClassSession, now: Date = new Date()) {
  return resolveScheduleLifecycleStatus({
    status: session.status,
    startTime: session.startTime,
    endTime: session.endTime,
    now,
  });
}
