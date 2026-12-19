export type CourseType = 'online' | 'video' | 'offline';
export type CourseFilterType = 'online' | 'video';

/**
 * Backend dùng `type = 'video'` cho khóa học bài giảng quay sẵn.
 * Vẫn hỗ trợ fallback `'offline'` cho dữ liệu legacy còn sót trong DB.
 */
export function isVideoCourseType(type?: string | null): boolean {
  return type === 'video' || type === 'offline';
}

export function normalizeCourseFilterType(type?: string | null): CourseFilterType {
  return isVideoCourseType(type) ? 'video' : 'online';
}

export function getCourseTypeBadgeLabel(type?: string | null): string {
  return isVideoCourseType(type) ? '📹 Video bài giảng' : '🔴 Online (Live)';
}

export function getCourseTypeDetailLabel(type?: string | null): string {
  return isVideoCourseType(type) ? '📹 Video tự học (có sẵn)' : '🔴 Online (Live trực tuyến)';
}

export function countCoursesByType(
  courses: ReadonlyArray<{ type?: string | null }>,
  target: CourseFilterType
): number {
  return courses.filter((course) => normalizeCourseFilterType(course.type) === target).length;
}

export function filterCoursesByTypes<T extends { type?: string | null }>(
  courses: ReadonlyArray<T>,
  selectedTypes: ReadonlyArray<CourseFilterType>
): T[] {
  if (selectedTypes.length === 0) {
    return [...courses];
  }
  return courses.filter((course) => selectedTypes.includes(normalizeCourseFilterType(course.type)));
}

export function resolveLearnCourseAction(course: {
  course_id?: string;
  title: string;
  bookingStatus?: string;
  paymentStatus?: string;
  type?: string | null;
}): { canNavigate: true; path: string } | { canNavigate: false; message: string } {
  if (course.bookingStatus === 'refunded' || course.paymentStatus === 'refunded') {
    return {
      canNavigate: false,
      message: `Đơn đăng ký khóa "${course.title}" đã được hoàn tiền.`
    };
  }
  if (course.paymentStatus === 'unpaid') {
    return {
      canNavigate: false,
      message: `Bạn cần phải thanh toán học phí cho khóa "${course.title}" trước khi vào học!`
    };
  }
  if (!course.course_id) {
    return {
      canNavigate: false,
      message: 'Không tìm thấy thông tin khóa học để mở.'
    };
  }
  const basePath = `/courses/${course.course_id}`;
  return {
    canNavigate: true,
    path: isVideoCourseType(course.type) ? `${basePath}?tab=curriculum` : basePath
  };
}

export function shouldDisplayEnrolledCourse(course: {
  bookingStatus?: string;
  paymentStatus?: string;
  courseStatus?: string;
}): boolean {
  if (
    course.bookingStatus === 'cancelled' ||
    course.bookingStatus === 'refunded' ||
    course.paymentStatus === 'refunded'
  ) {
    return false;
  }

  const isPaid = course.paymentStatus === 'paid' || course.bookingStatus === 'completed';
  if (course.courseStatus && course.courseStatus !== 'published' && !isPaid) {
    return false;
  }

  return true;
}

export type EnrolledCourseSubTab = 'all' | 'video' | 'online';

export function filterEnrolledCoursesBySubTab<T extends { type?: string | null }>(
  courses: ReadonlyArray<T>,
  subTab: EnrolledCourseSubTab
): T[] {
  if (subTab === 'all') {
    return [...courses];
  }
  return courses.filter((course) => normalizeCourseFilterType(course.type) === subTab);
}

