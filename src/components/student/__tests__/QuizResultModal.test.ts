/**
 * QuizResultModal.test.ts
 * Kiểm thử Modal Kết quả thi & hiển thị câu đúng/sai, lời giải thích của AI [FE-D11]
 */
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { QuizResultModal, type QuizResultData } from '../QuizResultModal';

vi.mock('lucide-react', () => ({
  Bot: () => null,
  CheckCircle2: () => React.createElement('svg', { 'data-testid': 'lucide-check-green', stroke: '#22c55e' }),
  Clock: () => null,
  ExternalLink: () => null,
  Trophy: () => null,
  Video: () => null,
  X: () => null,
  XCircle: () => React.createElement('svg', { 'data-testid': 'lucide-x-red', stroke: '#ef4444' })
}));

const CORRECT_ONLY_RESULT: QuizResultData = {
  attempt_id: 'attempt-001',
  quiz_id: 'quiz-001',
  quiz_title: 'Kiểm tra React Hooks',
  course_title: 'ReactJS Toàn Tập',
  score: 10,
  total_points: 10,
  correct_count: 1,
  total_questions: 1,
  is_passed: true,
  questions: [
    {
      question_id: 'q-1',
      question_text: 'Hook nào dùng để quản lý state trong function component?',
      explanation: 'useState dùng để khai báo state cục bộ trong function component.',
      selected_option_id: 'opt-1a',
      correct_option_id: 'opt-1a',
      selected_option_content: 'useState',
      correct_option_content: 'useState',
      is_correct: true
    }
  ]
};

const WRONG_ONLY_RESULT: QuizResultData = {
  attempt_id: 'attempt-002',
  quiz_id: 'quiz-001',
  quiz_title: 'Kiểm tra React Hooks',
  course_title: 'ReactJS Toàn Tập',
  score: 0,
  total_points: 10,
  correct_count: 0,
  total_questions: 1,
  is_passed: false,
  questions: [
    {
      question_id: 'q-2',
      question_text: 'Hook nào dùng để xử lý side-effect sau khi render?',
      explanation: 'useEffect chạy sau mỗi lần render để gọi API hoặc thao tác DOM.',
      selected_option_id: 'opt-2a',
      correct_option_id: 'opt-2b',
      selected_option_content: 'useMemo',
      correct_option_content: 'useEffect',
      is_correct: false
    }
  ]
};

describe('QuizResultModal – Modal Kết quả thi [FE-D11]', () => {
  // =========================================================================
  // Test Case 1: Câu làm đúng ➜ Render icon Check xanh lá
  // =========================================================================
  it('Test Case 1: Câu làm đúng ➜ Render icon Check xanh lá', () => {
    const html = renderToString(
      React.createElement(QuizResultModal, {
        isOpen: true,
        onClose: vi.fn(),
        result: CORRECT_ONLY_RESULT
      })
    );

    expect(html).toContain('data-testid="quiz-result-modal"');
    expect(html).toContain('10 / 10');
    expect(html).toContain('data-testid="result-icon-check"');
    expect(html).toContain('quiz-result-icon-correct');
    expect(html).toContain('#22c55e');
    expect(html).toContain('data-testid="lucide-check-green"');
    expect(html).not.toContain('data-testid="result-icon-x"');
  });

  // =========================================================================
  // Test Case 2: Câu làm sai ➜ Render icon X đỏ và hiện khối "Lời giải thích của AI"
  // =========================================================================
  it('Test Case 2: Câu làm sai ➜ Render icon X đỏ và hiện khối "Lời giải thích của AI"', () => {
    const html = renderToString(
      React.createElement(QuizResultModal, {
        isOpen: true,
        onClose: vi.fn(),
        result: WRONG_ONLY_RESULT
      })
    );

    expect(html).toContain('data-testid="quiz-result-modal"');
    expect(html).toContain('0 / 10');
    expect(html).toContain('data-testid="result-icon-x"');
    expect(html).toContain('quiz-result-icon-wrong');
    expect(html).toContain('#ef4444');
    expect(html).toContain('data-testid="lucide-x-red"');
    expect(html).toContain('data-testid="ai-explanation-block"');
    expect(html).toContain('Lời giải thích của AI');
    expect(html).toContain('useEffect chạy sau mỗi lần render để gọi API hoặc thao tác DOM.');
    expect(html).toContain('useEffect');
  });

  it('Hiển thị tên bài giảng video, giây thứ mấy và nút "Xem lại đoạn này" cho cả câu đúng và sai', () => {
    const sourcedResult: QuizResultData = {
      ...CORRECT_ONLY_RESULT,
      course_id: 'course-cpp-1',
      questions: [
        {
          ...CORRECT_ONLY_RESULT.questions[0],
          source_lesson_id: 'lesson-cpp-2',
          source_lesson_title: 'Con trỏ và địa chỉ trong C++',
          source_lesson_order_index: 2,
          source_timestamp_seconds: 225
        }
      ]
    };

    const html = renderToString(
      React.createElement(QuizResultModal, {
        isOpen: true,
        onClose: vi.fn(),
        result: sourcedResult
      })
    );

    expect(html).toContain('data-testid="video-source-citation"');
    expect(html).toContain('Bài 2: Con trỏ và địa chỉ trong C++');
    expect(html).toContain('03:45 (giây thứ 225)');
    expect(html).toContain('Xem lại đoạn này');
    expect(html).toContain('/courses/course-cpp-1?lessonId=lesson-cpp-2&amp;t=225');
  });

  it('Đề có cả câu đúng và câu sai ➜ Hiển thị đúng số lượng icon Check xanh lá, icon X đỏ và khối giải thích AI', () => {
    const mixedResult: QuizResultData = {
      ...CORRECT_ONLY_RESULT,
      score: 5,
      correct_count: 1,
      total_questions: 2,
      is_passed: true,
      questions: [...CORRECT_ONLY_RESULT.questions, ...WRONG_ONLY_RESULT.questions]
    };

    const html = renderToString(
      React.createElement(QuizResultModal, {
        isOpen: true,
        onClose: vi.fn(),
        result: mixedResult
      })
    );

    expect(html).toContain('5 / 10');
    expect(html).toContain('Trả lời đúng: 1/2 câu');
    expect(html.match(/data-testid="result-icon-check"/g)).toHaveLength(1);
    expect(html.match(/data-testid="result-icon-x"/g)).toHaveLength(1);
    expect(html.match(/data-testid="ai-explanation-block"/g)).toHaveLength(2);
  });

  it('Khi isOpen = false ➜ không render modal', () => {
    const html = renderToString(
      React.createElement(QuizResultModal, {
        isOpen: false,
        onClose: vi.fn(),
        result: CORRECT_ONLY_RESULT
      })
    );

    expect(html).toBe('');
  });
});

