import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('lucide-react', () => ({
  Plus: () => null,
  Edit2: () => null,
  Trash2: () => null,
  BookOpen: () => null,
  Search: () => null,
  ChevronLeft: () => null,
  ChevronRight: () => null
}));

import { CoursesTab } from '../../components/teacher/tabs/CoursesTab';

const makeCourses = (count: number) =>
  Array.from({ length: count }, (_, idx) => ({
    course_id: `course-${idx + 1}`,
    title: `Khóa học mẫu số ${idx + 1}`,
    subject: 'Lập trình & Web',
    type: 'online',
    status: 'published',
    price: 300000,
    level: 'Beginner',
    studentsCount: 1,
    lessons: [],
    documents: []
  }));

describe('Teacher CoursesTab pagination', () => {
  it('renders at most 6 course cards per page and shows shared Pagination controls when courses exceed 6', () => {
    const html = renderToStaticMarkup(
      React.createElement(CoursesTab, {
        courses: makeCourses(9),
        formatVND: (n: number) => `${n} đ`,
        openCreateCourseModal: vi.fn(),
        openEditCourseModal: vi.fn(),
        openLessonsModal: vi.fn(),
        openDocumentsModal: vi.fn(),
        handleDeleteCourse: vi.fn()
      })
    );

    expect(html).toContain('Khóa học của tôi (9)');
    expect(html).toContain('Khóa học mẫu số 1');
    expect(html).toContain('Khóa học mẫu số 6');
    expect(html).not.toContain('Khóa học mẫu số 7');
    expect(html).toContain('Trang trước');
    expect(html).toContain('Trang sau');
  });

  it('hides Pagination controls when courses fit on a single page', () => {
    const html = renderToStaticMarkup(
      React.createElement(CoursesTab, {
        courses: makeCourses(4),
        formatVND: (n: number) => `${n} đ`,
        openCreateCourseModal: vi.fn(),
        openEditCourseModal: vi.fn(),
        openLessonsModal: vi.fn(),
        openDocumentsModal: vi.fn(),
        handleDeleteCourse: vi.fn()
      })
    );

    expect(html).toContain('Khóa học mẫu số 4');
    expect(html).not.toContain('Trang trước');
    expect(html).not.toContain('Trang sau');
  });
});

