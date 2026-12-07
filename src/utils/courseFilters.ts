export interface FilterableCourseShape {
  subject?: string | null;
  category?: string | null;
  categories?: ReadonlyArray<string> | null;
  rating?: number | null;
}

/**
 * Gom nhóm danh mục hiển thị & lọc cho 1 khóa học:
 * ưu tiên tên môn học (`subject` / `category`) kèm các `categories` (tags) nếu có.
 */
export function extractCourseCategories(course: FilterableCourseShape): string[] {
  const result: string[] = [];
  const seen = new Set<string>();

  const pushUnique = (value?: string | null) => {
    const normalized = typeof value === 'string' ? value.trim() : '';
    if (!normalized || seen.has(normalized)) return;
    seen.add(normalized);
    result.push(normalized);
  };

  pushUnique(course.subject || course.category);
  if (Array.isArray(course.categories)) {
    course.categories.forEach((cat) => pushUnique(cat));
  }

  return result;
}

export function matchesCourseCategories(
  course: FilterableCourseShape,
  selectedCategories: ReadonlyArray<string>
): boolean {
  if (selectedCategories.length === 0) return true;
  const courseCategories = extractCourseCategories(course);
  return courseCategories.some((cat) => selectedCategories.includes(cat));
}

export function getCourseRatingBucket(rating?: number | null): number {
  return Math.floor(Number(rating) || 5);
}

export function matchesCourseRatings(
  course: FilterableCourseShape,
  selectedRatings: ReadonlyArray<number>
): boolean {
  if (selectedRatings.length === 0) return true;
  return selectedRatings.includes(getCourseRatingBucket(course.rating));
}

