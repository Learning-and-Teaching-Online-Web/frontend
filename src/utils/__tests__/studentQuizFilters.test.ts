import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('lucide-react', () => ({
  ChevronLeft: () => null,
  ChevronRight: () => null,
  Eye: () => null,
  Search: () => null,
  Sparkles: () => null,
  X: () => null,
  Clock: () => null,
  ArrowLeft: () => null,
  CheckCircle2: () => null,
  AlertCircle: () => null,
  Send: () => null,
  Trophy: () => null,
  XCircle: () => null,
  HelpCircle: () => null,
  Loader2: () => null,
  BookOpen: () => null,
  Layers: () => null,
  CheckCircle: () => null,
  BrainCircuit: () => null,
  SlidersHorizontal: () => null
}));

vi.mock('react-toastify', () => ({
  toast: {
    info: vi.fn(),
    success: vi.fn(),
    error: vi.fn()
  }
}));

import type { QuizAttempt } from '../../data/mockStudentData';
import { QuizzesTab } from '../../components/student/tabs/QuizzesTab';
import {
  countQuizAttemptResults,
  filterQuizAttempts
} from '../studentTabFilters';

const SAMPLE_ATTEMPTS: QuizAttempt[] = [
  {
    attempt_id: 'a1',
    quizTitle: 'Kiểm tra React Hooks',
    courseTitle: 'ReactJS Cơ Bản',
    score: 9,
    totalPoints: 10,
    isPassed: true,
    completedAt: '2026-12-08T10:00:00Z'
  },
  {
    attempt_id: 'a2',
    quizTitle: 'Kiểm tra SQL Index',
    courseTitle: 'SQL Tối Ưu',
    score: 4,
    totalPoints: 10,
    isPassed: false,
    completedAt: '2026-12-07T10:00:00Z'
  },
  {
    attempt_id: 'a3',
    quizTitle: 'Ôn tập React State',
    courseTitle: 'ReactJS Cơ Bản',
    score: 8,
    totalPoints: 10,
    isPassed: true,
    completedAt: '2026-12-06T10:00:00Z'
  }
];

describe('studentTabFilters — Quiz attempt filters & search', () => {
  it('counts passed and failed quiz attempts overall and per course', () => {
    expect(countQuizAttemptResults(SAMPLE_ATTEMPTS)).toEqual({
      all: 3,
      passed: 2,
      failed: 1
    });

    expect(countQuizAttemptResults(SAMPLE_ATTEMPTS, 'ReactJS Cơ Bản')).toEqual({
      all: 2,
      passed: 2,
      failed: 0
    });
  });

  it('filters attempts by result status, course title, and keyword across quizTitle and courseTitle', () => {
    expect(
      filterQuizAttempts(SAMPLE_ATTEMPTS, {
        resultFilter: 'failed',
        courseTitle: 'all',
        searchQuery: ''
      }).map((a) => a.attempt_id)
    ).toEqual(['a2']);

    expect(
      filterQuizAttempts(SAMPLE_ATTEMPTS, {
        resultFilter: 'passed',
        courseTitle: 'ReactJS Cơ Bản',
        searchQuery: 'hooks'
      }).map((a) => a.attempt_id)
    ).toEqual(['a1']);

    // Keyword matches courseTitle
    expect(
      filterQuizAttempts(SAMPLE_ATTEMPTS, {
        resultFilter: 'all',
        courseTitle: 'all',
        searchQuery: 'sql tối ưu'
      }).map((a) => a.attempt_id)
    ).toEqual(['a2']);
  });
});

describe('QuizzesTab filter toolbar rendering', () => {
  it('renders pass/fail pills, search box, and course dropdown when attempts exist', () => {
    const html = renderToStaticMarkup(
      React.createElement(QuizzesTab, {
        quizAttempts: SAMPLE_ATTEMPTS,
        enrolledCourses: [],
        formatDate: (d: string) => d
      })
    );

    expect(html).toContain('data-testid="student-quiz-filters"');
    expect(html).toContain('Tất cả (3)');
    expect(html).toContain('Đạt (2)');
    expect(html).toContain('Không đạt (1)');
    expect(html).toContain('data-testid="quiz-search-input"');
    expect(html).toContain('data-testid="quiz-course-select"');
    expect(html).toContain('Tất cả khóa học (2)');
  });
});

