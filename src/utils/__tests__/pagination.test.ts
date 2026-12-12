import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('lucide-react', () => ({
  ChevronLeft: () => null,
  ChevronRight: () => null,
  Eye: () => null,
  Search: () => null,
  Sparkles: () => null,
  Clock: () => null,
  ArrowLeft: () => null,
  CheckCircle2: () => null,
  AlertCircle: () => null,
  Send: () => null,
  Trophy: () => null,
  XCircle: () => null,
  HelpCircle: () => null,
  X: () => null,
  Loader2: () => null,
  BookOpen: () => null,
  Layers: () => null,
  CheckCircle: () => null,
  BrainCircuit: () => null,
  SlidersHorizontal: () => null,
}));

vi.mock('react-toastify', () => ({
  toast: {
    info: vi.fn(),
    success: vi.fn(),
    error: vi.fn(),
  },
}));

import { DEFAULT_QUIZ_PAGE_SIZE, paginateItems } from '../pagination';
import { QuizzesTab } from '../../components/student/tabs/QuizzesTab';
import type { QuizAttempt } from '../../data/mockStudentData';

const makeAttempts = (count: number): QuizAttempt[] =>
  Array.from({ length: count }, (_, idx) => ({
    attempt_id: `attempt-${idx + 1}`,
    quizTitle: `Bài kiểm tra số ${idx + 1}`,
    courseTitle: 'Khóa học Test',
    score: 8,
    totalPoints: 10,
    isPassed: true,
    completedAt: '2026-12-08T10:00:00.000Z',
  }));

describe('paginateItems helper', () => {
  it('returns empty state cleanly when items list is empty', () => {
    const result = paginateItems([], 1, 5);
    expect(result).toEqual({
      items: [],
      currentPage: 1,
      pageSize: 5,
      totalItems: 0,
      totalPages: 1,
      startIndex: 0,
      endIndex: 0,
    });
  });

  it('slices exact items for requested page and clamps out-of-range page numbers', () => {
    const items = [1, 2, 3, 4, 5, 6, 7];

    const page1 = paginateItems(items, 1, DEFAULT_QUIZ_PAGE_SIZE);
    expect(page1.items).toEqual([1, 2, 3, 4, 5]);
    expect(page1.totalPages).toBe(2);
    expect(page1.startIndex).toBe(1);
    expect(page1.endIndex).toBe(5);

    const clampedHigh = paginateItems(items, 99, DEFAULT_QUIZ_PAGE_SIZE);
    expect(clampedHigh.currentPage).toBe(2);
    expect(clampedHigh.items).toEqual([6, 7]);
    expect(clampedHigh.startIndex).toBe(6);
    expect(clampedHigh.endIndex).toBe(7);

    const clampedLow = paginateItems(items, 0, DEFAULT_QUIZ_PAGE_SIZE);
    expect(clampedLow.currentPage).toBe(1);
  });
});

describe('QuizzesTab pagination rendering', () => {
  it('renders only DEFAULT_QUIZ_PAGE_SIZE rows per page and shows pagination controls when attempts exceed page size', () => {
    const html = renderToStaticMarkup(
      React.createElement(QuizzesTab, {
        quizAttempts: makeAttempts(7),
        enrolledCourses: [],
        formatDate: (d: string) => d,
      })
    );

    expect(html).toContain('Bài kiểm tra số 1');
    expect(html).toContain('Bài kiểm tra số 5');
    expect(html).not.toContain('Bài kiểm tra số 6');
    expect(html).toContain('Hiển thị 1-5 trong tổng số 7 kết quả');
    expect(html).toContain('data-testid="quiz-attempts-pagination"');
  });

  it('hides pagination navigation buttons when total attempts fit on one page', () => {
    const html = renderToStaticMarkup(
      React.createElement(QuizzesTab, {
        quizAttempts: makeAttempts(3),
        enrolledCourses: [],
        formatDate: (d: string) => d,
      })
    );

    expect(html).toContain('Hiển thị 1-3 trong tổng số 3 kết quả');
    expect(html).not.toContain('data-testid="quiz-attempts-pagination"');
  });
});

