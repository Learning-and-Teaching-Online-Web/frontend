import { describe, it, expect } from 'vitest';
import {
  splitCourseComments,
  getCourseDetailPermissions,
  resolveCourseDetailTab,
  getCourseScheduleStatusBadge,
  getCompletedSessionAttendanceBadge
} from '../courseDetailHelpers';

describe('courseDetailHelpers', () => {
  it('tách chính xác bình luận Hỏi đáp (không rating) và Đánh giá (có 1-5 sao)', () => {
    const result = splitCourseComments(
      [
        { comment_id: '1', content: 'Cho em hỏi lịch học ạ', rating: null, created_at: '2026-12-01' },
        { comment_id: '2', content: 'Khóa rất hay!', rating: 5, created_at: '2026-12-02' },
        { comment_id: '3', content: 'Dễ hiểu', rating: 4, created_at: '2026-12-03' }
      ],
      5
    );

    expect(result.qaComments).toHaveLength(1);
    expect(result.qaComments[0].comment_id).toBe('1');
    expect(result.reviewComments).toHaveLength(2);
    expect(result.averageRating).toBe(4.5);
  });

  it('ẩn form bình luận và đánh giá với Gia sư, Admin, và Khách', () => {
    const tutorPerm = getCourseDetailPermissions({
      isAuthenticated: true,
      userRole: 'tutor',
      isAuthor: true,
      isFree: false,
      courseType: 'video',
      myBooking: null
    });
    expect(tutorPerm.isStudent).toBe(false);
    expect(tutorPerm.canPostQuestion).toBe(false);
    expect(tutorPerm.canSubmitReview).toBe(false);
    expect(tutorPerm.canShowWatchVideoButton).toBe(false);
    expect(tutorPerm.sidebarMode).toBe('owner_tutor');

    const viewerTutorPerm = getCourseDetailPermissions({
      isAuthenticated: true,
      userRole: 'tutor',
      isAuthor: false,
      isFree: false,
      courseType: 'video',
      myBooking: null
    });
    expect(viewerTutorPerm.sidebarMode).toBe('viewer_tutor');

    const adminPerm = getCourseDetailPermissions({
      isAuthenticated: true,
      userRole: 'admin',
      isAuthor: false,
      isFree: false,
      courseType: 'online',
      myBooking: null
    });
    expect(adminPerm.canPostQuestion).toBe(false);
    expect(adminPerm.canSubmitReview).toBe(false);
    expect(adminPerm.sidebarMode).toBe('admin');

    const guestPerm = getCourseDetailPermissions({
      isAuthenticated: false,
      userRole: null,
      isAuthor: false,
      isFree: false,
      courseType: 'video',
      myBooking: null
    });
    expect(guestPerm.canPostQuestion).toBe(false);
    expect(guestPerm.canSubmitReview).toBe(false);
    expect(guestPerm.sidebarMode).toBe('enroll_cta');
  });

  it('học viên chưa mua chỉ được bình luận Hỏi đáp và xem đánh giá, không được đánh giá; đã mua khóa Video mới được đánh giá', () => {
    const unpurchasedStudent = getCourseDetailPermissions({
      isAuthenticated: true,
      userRole: 'student',
      isAuthor: false,
      isFree: false,
      courseType: 'video',
      myBooking: null
    });
    expect(unpurchasedStudent.isStudent).toBe(true);
    expect(unpurchasedStudent.canPostQuestion).toBe(true);
    expect(unpurchasedStudent.canSubmitReview).toBe(false);
    expect(unpurchasedStudent.reviewBlockedReason).toContain('chưa đăng ký mua khóa học');
    expect(unpurchasedStudent.sidebarMode).toBe('enroll_cta');

    const paidVideoStudent = getCourseDetailPermissions({
      isAuthenticated: true,
      userRole: 'student',
      isAuthor: false,
      isFree: false,
      courseType: 'video',
      myBooking: { booking_id: 'b-1', payment_status: 'paid', status: 'confirmed' }
    });
    expect(paidVideoStudent.canPostQuestion).toBe(true);
    expect(paidVideoStudent.canSubmitReview).toBe(true);
    expect(paidVideoStudent.canShowWatchVideoButton).toBe(true);
    expect(paidVideoStudent.sidebarMode).toBe('student_enrolled');
  });

  it('resolveCourseDetailTab chỉ nhận tab hợp lệ và mặc định về overview', () => {
    expect(resolveCourseDetailTab('curriculum')).toBe('curriculum');
    expect(resolveCourseDetailTab('reviews')).toBe('reviews');
    expect(resolveCourseDetailTab('faqs')).toBe('faqs');
    expect(resolveCourseDetailTab('instructor')).toBe('instructor');
    expect(resolveCourseDetailTab('overview')).toBe('overview');
    expect(resolveCourseDetailTab('invalid-tab')).toBe('overview');
    expect(resolveCourseDetailTab(null)).toBe('overview');
  });

  it('getCourseScheduleStatusBadge trả về đúng nhãn Đã học / Sắp tới / Đang học / Đã hủy', () => {
    expect(getCourseScheduleStatusBadge('completed').label).toBe('Đã học');
    expect(getCourseScheduleStatusBadge('upcoming').label).toBe('Sắp tới');
    expect(getCourseScheduleStatusBadge('scheduled').label).toBe('Sắp tới');
    expect(getCourseScheduleStatusBadge('ongoing').label).toBe('Đang học');
    expect(getCourseScheduleStatusBadge('cancelled').label).toBe('Đã hủy');
    expect(getCourseScheduleStatusBadge(null).label).toBe('Sắp tới');
  });

  it('getCompletedSessionAttendanceBadge chỉ hiện trạng thái có mặt cho học viên đã đăng ký ở buổi completed', () => {
    expect(
      getCompletedSessionAttendanceBadge({
        sessionStatus: 'completed',
        isStudentEnrolled: true,
        attendanceStatus: 'present'
      })?.label
    ).toBe('Có mặt');

    expect(
      getCompletedSessionAttendanceBadge({
        sessionStatus: 'completed',
        isStudentEnrolled: true,
        attendanceStatus: 'late'
      })?.label
    ).toBe('Đi muộn');

    expect(
      getCompletedSessionAttendanceBadge({
        sessionStatus: 'completed',
        isStudentEnrolled: true,
        attendanceStatus: 'absent'
      })?.label
    ).toBe('Vắng');

    expect(
      getCompletedSessionAttendanceBadge({
        sessionStatus: 'completed',
        isStudentEnrolled: true,
        attendanceStatus: 'excused'
      })?.label
    ).toBe('Có phép');

    // Chưa diễn ra hoặc chưa đăng ký hoặc chưa tải attendance -> ẩn badge điểm danh
    expect(
      getCompletedSessionAttendanceBadge({
        sessionStatus: 'upcoming',
        isStudentEnrolled: true,
        attendanceStatus: 'present'
      })
    ).toBeNull();

    expect(
      getCompletedSessionAttendanceBadge({
        sessionStatus: 'completed',
        isStudentEnrolled: false,
        attendanceStatus: 'present'
      })
    ).toBeNull();

    expect(
      getCompletedSessionAttendanceBadge({
        sessionStatus: 'completed',
        isStudentEnrolled: true,
        attendanceStatus: null
      })
    ).toBeNull();
  });

  it('chặn đăng ký/thanh toán lại khi gia sư bị khóa hoặc đơn đã được hoàn tiền', () => {
    // 1. Gia sư bị khóa, học viên có đơn đã hoàn tiền -> hiện thông báo tutor_suspended, không hiện nút thanh toán lại
    const refundedOnSuspendedTutor = getCourseDetailPermissions({
      isAuthenticated: true,
      userRole: 'student',
      isAuthor: false,
      isFree: false,
      courseType: 'video',
      tutorAccountStatus: 'suspended',
      myBooking: { booking_id: 'b-ref', status: 'refunded', payment_status: 'refunded' }
    });
    expect(refundedOnSuspendedTutor.sidebarMode).toBe('tutor_suspended');
    expect(refundedOnSuspendedTutor.canSubmitReview).toBe(false);
    expect(refundedOnSuspendedTutor.reviewBlockedReason).toContain('hoàn tiền');

    // 2. Gia sư bị khóa, học viên mới chưa mua -> cũng khóa nút đăng ký (tutor_suspended)
    const newStudentOnSuspendedTutor = getCourseDetailPermissions({
      isAuthenticated: true,
      userRole: 'student',
      isAuthor: false,
      isFree: false,
      courseType: 'online',
      tutorAccountStatus: 'suspended',
      myBooking: null
    });
    expect(newStudentOnSuspendedTutor.sidebarMode).toBe('tutor_suspended');

    // 3. Nếu sau này gia sư được mở khóa (active), đơn cũ đã refunded không bị nhảy sang student_pending_payment mà cho phép đăng ký đơn mới (enroll_cta)
    const refundedOnActiveTutor = getCourseDetailPermissions({
      isAuthenticated: true,
      userRole: 'student',
      isAuthor: false,
      isFree: false,
      courseType: 'online',
      tutorAccountStatus: 'active',
      myBooking: { booking_id: 'b-ref', status: 'refunded', payment_status: 'refunded' }
    });
    expect(refundedOnActiveTutor.sidebarMode).toBe('enroll_cta');
    expect(refundedOnActiveTutor.canSubmitReview).toBe(false);
  });
});

