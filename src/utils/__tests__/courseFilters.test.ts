import { describe, expect, it } from 'vitest';
import {
  extractCourseCategories,
  getCourseRatingBucket,
  matchesCourseCategories,
  matchesCourseRatings
} from '../courseFilters';

describe('courseFilters helpers', () => {
  it('trích xuất danh mục từ subject dù tags/categories rỗng', () => {
    const course = { subject: 'Tiếng Anh', categories: [] };
    expect(extractCourseCategories(course)).toEqual(['Tiếng Anh']);
    expect(matchesCourseCategories(course, ['Tiếng Anh'])).toBe(true);
    expect(matchesCourseCategories(course, ['Toán học'])).toBe(false);
    expect(matchesCourseCategories(course, [])).toBe(true);
  });

  it('gộp không trùng lặp giữa subject và categories bổ sung', () => {
    const course = {
      subject: 'Lập trình & Web',
      categories: ['Lập trình & Web', 'Backend', '']
    };
    expect(extractCourseCategories(course)).toEqual(['Lập trình & Web', 'Backend']);
    expect(matchesCourseCategories(course, ['Backend'])).toBe(true);
    expect(matchesCourseCategories(course, ['Lập trình & Web'])).toBe(true);
  });

  it('lọc số sao khớp với cách đếm làm tròn xuống ở sidebar', () => {
    expect(getCourseRatingBucket(4.8)).toBe(4);
    expect(getCourseRatingBucket(0)).toBe(5);
    expect(matchesCourseRatings({ rating: 4.8 }, [4])).toBe(true);
    expect(matchesCourseRatings({ rating: 4.8 }, [5])).toBe(false);
  });
});

