import { isVideoCourseType } from './courseType';
import { getAttendanceBadgeInfo, type AttendanceBadgeInfo } from './attendanceHelpers';
import type { AttendanceStatus } from '../services/classroomApi';

export interface CourseCommentRecord {
  comment_id: string;
  content: string;
  rating?: number | null;
  created_at: string;
  user?: {
    user_id?: string;
    email?: string;
    role?: string;
    full_name?: string;
    avatar_url?: string | null;
  } | null;
}

export interface CourseBookingRecord {
  booking_id?: string;
  status?: string;
  payment_status?: string;
}

export type CourseDetailTab = 'overview' | 'curriculum' | 'instructor' | 'faqs' | 'reviews';

const VALID_COURSE_DETAIL_TABS: ReadonlySet<string> = new Set([
  'overview',
  'curriculum',
  'instructor',
  'faqs',
  'reviews'
]);

/**
 * Chuẩn hóa query param `?tab=...` sang tab hợp lệ của trang chi tiết khóa học.
 */
export function resolveCourseDetailTab(tabParam: string | null | undefined): CourseDetailTab {
  if (tabParam && VALID_COURSE_DETAIL_TABS.has(tabParam)) {
    return tabParam as CourseDetailTab;
  }
  return 'overview';
}

export type CourseSidebarMode =
  | 'owner_tutor'
  | 'viewer_tutor'
  | 'admin'
  | 'student_enrolled'
  | 'student_pending_payment'
  | 'enroll_cta';

export interface CourseDetailPermissions {
  isStudent: boolean;
  canPostQuestion: boolean;
  canSubmitReview: boolean;
  canShowWatchVideoButton: boolean;
  reviewBlockedReason: string;
  sidebarMode: CourseSidebarMode;
}

export function splitCourseComments(
  comments: ReadonlyArray<CourseCommentRecord>,
  fallbackCourseRating = 0
): {
  qaComments: CourseCommentRecord[];
  reviewComments: CourseCommentRecord[];
  averageRating: number;
} {
  const safeList = Array.isArray(comments) ? comments : [];
  const reviewComments: CourseCommentRecord[] = [];
  const qaComments: CourseCommentRecord[] = [];

  for (const item of safeList) {
    const numRating = Number(item?.rating);
    if (Number.isFinite(numRating) && numRating >= 1 && numRating <= 5) {
      reviewComments.push(item);
    } else {
      qaComments.push(item);
    }
  }

  const averageRating =
    reviewComments.length > 0
      ? Math.round(
          (reviewComments.reduce((sum, r) => sum + Number(r.rating || 0), 0) /
            reviewComments.length) *
            10
        ) / 10
      : Number(fallbackCourseRating) || 0;

  return {
    qaComments,
    reviewComments,
    averageRating
  };
}

export function getCourseDetailPermissions(params: {
  isAuthenticated: boolean;
  userRole: string | null | undefined;
  isAuthor: boolean;
  isFree: boolean;
  courseType?: string;
  myBooking?: CourseBookingRecord | null;
}): CourseDetailPermissions {
  const { isAuthenticated, userRole, isAuthor, isFree, courseType, myBooking } = params;
  const isStudent = Boolean(isAuthenticated && userRole === 'student');

  const isPaidBooking = Boolean(
    myBooking &&
      (myBooking.payment_status === 'paid' ||
        myBooking.status === 'confirmed' ||
        myBooking.status === 'completed')
  );
  const isCompletedBooking = Boolean(myBooking && myBooking.status === 'completed');
  const isEnrolledFree = Boolean(isFree && myBooking);

  // Chỉ role Học viên mới thấy form Hỏi đáp và Đánh giá
  const canPostQuestion = isStudent;

  let canSubmitReview = false;
  let reviewBlockedReason = '';

  if (isStudent) {
    if (!myBooking) {
      reviewBlockedReason =
        'Bạn chưa đăng ký mua khóa học này nên chỉ có thể xem đánh giá từ các học viên khác.';
    } else if (!isVideoCourseType(courseType) && courseType !== 'offline') {
      // Khóa Online Live yêu cầu hoàn thành khóa học mới được đánh giá
      if (isCompletedBooking) {
        canSubmitReview = true;
      } else {
        reviewBlockedReason =
          'Khóa học Online cần kết thúc toàn bộ buổi học (trạng thái Hoàn thành) mới có thể gửi đánh giá.';
      }
    } else {
      // Khóa Video (hoặc offline legacy) yêu cầu đã thanh toán (hoặc đã đăng ký khóa miễn phí)
      if (isPaidBooking || isEnrolledFree) {
        canSubmitReview = true;
      } else {
        reviewBlockedReason =
          'Bạn cần hoàn tất thanh toán khóa học mới có thể gửi đánh giá.';
      }
    }
  }

  let sidebarMode: CourseSidebarMode = 'enroll_cta';
  if (isAuthenticated && userRole === 'tutor') {
    sidebarMode = isAuthor ? 'owner_tutor' : 'viewer_tutor';
  } else if (isAuthenticated && userRole === 'admin') {
    sidebarMode = 'admin';
  } else if (isStudent && (isPaidBooking || isEnrolledFree)) {
    sidebarMode = 'student_enrolled';
  } else if (isStudent && myBooking && !isPaidBooking && !isFree) {
    sidebarMode = 'student_pending_payment';
  }

  return {
    isStudent,
    canPostQuestion,
    canSubmitReview,
    canShowWatchVideoButton: userRole !== 'tutor',
    reviewBlockedReason,
    sidebarMode
  };
}

export interface CourseScheduleStatusBadgeInfo {
  label: string;
  bg: string;
  color: string;
  border: string;
}

/**
 * Nhãn trạng thái buổi học trong lịch trình khóa Online (Đã học / Sắp tới / Đang học / Đã hủy).
 */
export function getCourseScheduleStatusBadge(
  status?: string | null
): CourseScheduleStatusBadgeInfo {
  switch ((status || '').toLowerCase()) {
    case 'completed':
      return {
        label: 'Đã học',
        bg: '#f1f5f9',
        color: '#334155',
        border: '#cbd5e1'
      };
    case 'ongoing':
      return {
        label: 'Đang học',
        bg: '#fff7ed',
        color: '#c2410c',
        border: '#fdba74'
      };
    case 'cancelled':
      return {
        label: 'Đã hủy',
        bg: '#fef2f2',
        color: '#b91c1c',
        border: '#fecaca'
      };
    default:
      return {
        label: 'Sắp tới',
        bg: '#eff6ff',
        color: '#1d4ed8',
        border: '#bfdbfe'
      };
  }
}

/**
 * Trả về nhãn điểm danh của học viên đã đăng ký đối với buổi học đã hoàn thành (completed).
 */
export function getCompletedSessionAttendanceBadge(params: {
  sessionStatus?: string | null;
  isStudentEnrolled: boolean;
  attendanceStatus?: AttendanceStatus | null;
}): AttendanceBadgeInfo | null {
  if (!params.isStudentEnrolled) return null;
  if ((params.sessionStatus || '').toLowerCase() !== 'completed') return null;
  if (!params.attendanceStatus) return null;
  return getAttendanceBadgeInfo(params.attendanceStatus);
}

