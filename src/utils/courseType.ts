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

