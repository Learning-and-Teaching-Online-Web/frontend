/**
 * QuizExamView.test.ts
 * Kiểm thử màn hình thi trắc nghiệm & chọn đáp án [FE-D09]
 */
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import {
  QuizExamView,
  selectQuizAnswer,
  navigateToQuestion,
  formatExamAnswersForSubmit,
  getOptionLetter,
  type ExamQuizData,
  type QuizAnswersMap
} from '../QuizExamView';

vi.mock('lucide-react', () => ({
  ArrowLeft: () => null,
  CheckCircle2: () => null,
  ChevronLeft: () => null,
  ChevronRight: () => null,
  Clock: () => null,
  Send: () => null
}));

const MOCK_QUIZ: ExamQuizData = {
  quiz_id: 'quiz-uuid-001',
  course_id: 'course-uuid-001',
  title: 'Kiểm tra React & TypeScript',
  time_limit_minutes: 15,
  questions: [
    {
      question_id: '1',
      question_text: 'Hook nào dùng để quản lý state trong React Function Component?',
      options: [
        { option_id: 'q1-opt-a', content: 'useEffect' },
        { option_id: 'q1-opt-b', content: 'useState' },
        { option_id: 'q1-opt-c', content: 'useRef' },
        { option_id: 'q1-opt-d', content: 'useMemo' }
      ]
    },
    {
      question_id: '2',
      question_text: 'Trong TypeScript, từ khóa nào dùng để khai báo cấu trúc object?',
      options: [
        { option_id: 'q2-opt-a', content: 'interface' },
        { option_id: 'q2-opt-b', content: 'package' },
        { option_id: 'q2-opt-c', content: 'extends' },
        { option_id: 'q2-opt-d', content: 'module' }
      ]
    },
    {
      question_id: '3',
      question_text: 'Lệnh nào dùng để chạy test với Vitest?',
      options: [
        { option_id: 'q3-opt-a', content: 'vitest run' },
        { option_id: 'q3-opt-b', content: 'tsc --noEmit' },
        { option_id: 'q3-opt-c', content: 'vite build' },
        { option_id: 'q3-opt-d', content: 'npm init' }
      ]
    }
  ]
};

function extractButtonByTestId(html: string, testId: string): string {
  const marker = `data-testid="${testId}"`;
  const idx = html.indexOf(marker);
  if (idx === -1) return '';
  const openStart = html.lastIndexOf('<button', idx);
  const closeEnd = html.indexOf('</button>', idx);
  if (openStart === -1 || closeEnd === -1) return '';
  return html.slice(openStart, closeEnd + '</button>'.length);
}

describe('QuizExamView – Màn hình thi trắc nghiệm [FE-D09]', () => {
  // =========================================================================
  // Test Case 1: Click chọn đáp án B cho câu 1 ➜ State answers[1] lưu đúng ID của đáp án B
  // =========================================================================
  describe('Test Case 1: Chọn đáp án B cho câu 1', () => {
    it('selectQuizAnswer lưu đúng ID của đáp án B vào answers[1]', () => {
      let answers: QuizAnswersMap = {};
      const question1 = MOCK_QUIZ.questions[0];
      const optionB = question1.options[1]; // Đáp án B: q1-opt-b

      expect(getOptionLetter(1)).toBe('B');

      answers = selectQuizAnswer(answers, question1.question_id, optionB.option_id);

      expect(answers[1]).toBe('q1-opt-b');
      expect(answers['1']).toBe('q1-opt-b');
    });

    it('Render QuizExamView sau khi chọn đáp án B cho câu 1 ➜ Đáp án B được đánh dấu selected', () => {
      const answers = selectQuizAnswer({}, '1', 'q1-opt-b');
      const html = renderToString(
        React.createElement(QuizExamView, {
          quiz: MOCK_QUIZ,
          answers,
          currentQuestionIndex: 0
        })
      );

      expect(html).toContain('Kiểm tra React &amp; TypeScript');
      expect(html).toContain('Câu 1 / 3');

      const optBHtml = extractButtonByTestId(html, 'exam-option-B');
      expect(optBHtml).toContain('exam-option-selected');
      expect(optBHtml).toContain('aria-pressed="true"');

      const optAHtml = extractButtonByTestId(html, 'exam-option-A');
      expect(optAHtml).not.toContain('exam-option-selected');
      expect(optAHtml).toContain('aria-pressed="false"');
    });
  });

  // =========================================================================
  // Test Case 2: Chuyển giữa các câu hỏi ➜ Đáp án đã chọn trước đó không bị mất
  // =========================================================================
  describe('Test Case 2: Chuyển giữa các câu hỏi giữ nguyên đáp án đã chọn', () => {
    it('Chọn đáp án câu 1, chuyển sang câu 2 chọn đáp án rồi quay lại câu 1 ➜ cả 2 đáp án vẫn còn nguyên', () => {
      let answers: QuizAnswersMap = {};
      let currentIndex = 0;

      // Bước 1: Chọn đáp án B cho câu 1
      answers = selectQuizAnswer(answers, '1', 'q1-opt-b');

      // Bước 2: Chuyển sang câu 2 (index = 1) và chọn đáp án A
      currentIndex = navigateToQuestion(currentIndex + 1, MOCK_QUIZ.questions.length);
      expect(currentIndex).toBe(1);
      answers = selectQuizAnswer(answers, '2', 'q2-opt-a');

      // Bước 3: Chuyển sang câu 3 rồi quay lại câu 1 (index = 0)
      currentIndex = navigateToQuestion(2, MOCK_QUIZ.questions.length);
      expect(currentIndex).toBe(2);
      currentIndex = navigateToQuestion(0, MOCK_QUIZ.questions.length);
      expect(currentIndex).toBe(0);

      // Đáp án câu 1 và câu 2 đều phải còn nguyên
      expect(answers[1]).toBe('q1-opt-b');
      expect(answers[2]).toBe('q2-opt-a');
      expect(answers[3]).toBeUndefined();

      // Render lại tại câu 2 để xác minh câu 1 vẫn được đánh dấu đã làm ở sidebar palette
      const htmlAtQ2 = renderToString(
        React.createElement(QuizExamView, {
          quiz: MOCK_QUIZ,
          answers,
          currentQuestionIndex: 1
        })
      );
      expect(htmlAtQ2).toContain('Câu 2 / 3');
      expect(htmlAtQ2).toContain('Đã chọn: <strong>2</strong> / 3 câu');
      expect(extractButtonByTestId(htmlAtQ2, 'question-nav-1')).toContain('exam-nav-answered');
      expect(extractButtonByTestId(htmlAtQ2, 'exam-option-A')).toContain('exam-option-selected');

      // Quay lại câu 1: đáp án B vẫn selected
      const htmlBackToQ1 = renderToString(
        React.createElement(QuizExamView, {
          quiz: MOCK_QUIZ,
          answers,
          currentQuestionIndex: 0
        })
      );
      expect(htmlBackToQ1).toContain('Câu 1 / 3');
      expect(extractButtonByTestId(htmlBackToQ1, 'exam-option-B')).toContain('exam-option-selected');
    });

    it('formatExamAnswersForSubmit chuyển đổi answers map thành payload đúng cho API nộp bài', () => {
      let answers: QuizAnswersMap = {};
      answers = selectQuizAnswer(answers, '1', 'q1-opt-b');
      answers = selectQuizAnswer(answers, '3', 'q3-opt-a');

      const payload = formatExamAnswersForSubmit(MOCK_QUIZ, answers);
      expect(payload).toEqual([
        { question_id: '1', selected_option_id: 'q1-opt-b' },
        { question_id: '3', selected_option_id: 'q3-opt-a' }
      ]);
    });
  });
});

