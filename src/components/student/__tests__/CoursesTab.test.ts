import { describe, expect, it } from 'vitest';
import {
  filterEnrolledCoursesBySubTab,
  resolveLearnCourseAction,
  shouldDisplayEnrolledCourse
} from '../../../utils/courseType';

describe('CoursesTab resolveLearnCourseAction', () => {
  it('chặn vào học nếu khóa học chưa thanh toán', () => {
    const res = resolveLearnCourseAction({
      course_id: 'course-1',
      title: 'Python cơ bản',
      paymentStatus: 'unpaid'
    });
    expect(res.canNavigate).toBe(false);
    if ('message' in res) {
      expect(res.message).toContain('thanh toán học phí');
    }
  });

  it('chặn vào học nếu đơn đăng ký đã được hoàn tiền (refunded)', () => {
    const res = resolveLearnCourseAction({
      course_id: 'course-1',
      title: 'Python cơ bản',
      bookingStatus: 'refunded',
      paymentStatus: 'refunded'
    });
    expect(res.canNavigate).toBe(false);
    if ('message' in res) {
      expect(res.message).toContain('hoàn tiền');
    }
  });

  it('mở thẳng tab chương trình học với khóa Video và giữ mặc định với khóa Online đã thanh toán', () => {
    expect(
      resolveLearnCourseAction({
        course_id: 'course-online-1',
        title: 'Python cơ bản',
        type: 'online',
        paymentStatus: 'paid'
      })
    ).toEqual({
      canNavigate: true,
      path: '/courses/course-online-1'
    });

    expect(
      resolveLearnCourseAction({
        course_id: 'course-video-1',
        title: 'Khóa học lập trình React video',
        type: 'video',
        paymentStatus: 'paid'
      })
    ).toEqual({
      canNavigate: true,
      path: '/courses/course-video-1?tab=curriculum'
    });

    expect(
      resolveLearnCourseAction({
        course_id: 'course-legacy-video',
        title: 'Khóa học legacy',
        type: 'offline',
        paymentStatus: 'paid'
      })
    ).toEqual({
      canNavigate: true,
      path: '/courses/course-legacy-video?tab=curriculum'
    });
  });

  it('trả về thông báo lỗi nếu thiếu course_id', () => {
    const res = resolveLearnCourseAction({
      course_id: '',
      title: 'Khóa học lỗi',
      paymentStatus: 'paid'
    });
    expect(res.canNavigate).toBe(false);
  });
});

describe('shouldDisplayEnrolledCourse', () => {
  it('ẩn booking đã hủy hoặc khóa đã ẩn/lưu trữ chưa thanh toán', () => {
    expect(
      shouldDisplayEnrolledCourse({
        bookingStatus: 'cancelled',
        paymentStatus: 'paid',
        courseStatus: 'published'
      })
    ).toBe(false);

    expect(
      shouldDisplayEnrolledCourse({
        bookingStatus: 'refunded',
        paymentStatus: 'refunded',
        courseStatus: 'published'
      })
    ).toBe(false);

    expect(
      shouldDisplayEnrolledCourse({
        bookingStatus: 'confirmed',
        paymentStatus: 'unpaid',
        courseStatus: 'archived'
      })
    ).toBe(false);

    expect(
      shouldDisplayEnrolledCourse({
        bookingStatus: 'pending',
        paymentStatus: 'unpaid',
        courseStatus: 'hidden'
      })
    ).toBe(false);
  });

  it('giữ lại khóa đã thanh toán dù ngừng tuyển sinh và khóa đang published chưa thanh toán', () => {
    expect(
      shouldDisplayEnrolledCourse({
        bookingStatus: 'confirmed',
        paymentStatus: 'paid',
        courseStatus: 'archived'
      })
    ).toBe(true);

    expect(
      shouldDisplayEnrolledCourse({
        bookingStatus: 'confirmed',
        paymentStatus: 'unpaid',
        courseStatus: 'published'
      })
    ).toBe(true);
  });
});

describe('filterEnrolledCoursesBySubTab', () => {
  it('lọc đúng danh sách theo 2 sub-tab Video và Online Live', () => {
    const items = [
      { id: '1', type: 'video' },
      { id: '2', type: 'online' },
      { id: '3', type: 'offline' },
      { id: '4' }
    ];

    expect(filterEnrolledCoursesBySubTab(items, 'all').map((c) => c.id)).toEqual(['1', '2', '3', '4']);
    expect(filterEnrolledCoursesBySubTab(items, 'video').map((c) => c.id)).toEqual(['1', '3']);
    expect(filterEnrolledCoursesBySubTab(items, 'online').map((c) => c.id)).toEqual(['2', '4']);
  });
});
