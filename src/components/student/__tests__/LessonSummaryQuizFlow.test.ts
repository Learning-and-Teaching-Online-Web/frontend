import React from 'react';
import { renderToString } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import {
  LessonAiSummaryCard,
  canAccessLessonAiContent,
  hasLessonReadyAiSummary,
  buildLessonQuizPracticeRoute
} from '../LessonAiSummaryCard';
import { QuizzesTab } from '../tabs/QuizzesTab';
import { GenerateQuizModal } from '../GenerateQuizModal';
import type { LessonSummaryDetailData } from '../../../types/lessonSummary.types';

vi.mock('react-toastify', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn()
  }
}));

const SAMPLE_SUMMARY_DETAIL: LessonSummaryDetailData = {
  lesson_id: 'lesson-uuid-1',
  course_id: 'course-uuid-1',
  title: 'Bài 1: Đạo hàm cơ bản',
  summary_status: 'completed',
  has_ai_summary: true,
  ai_summary: {
    overview: 'Bài giảng hướng dẫn định nghĩa đạo hàm và cách tính nhanh bằng bảng công thức.',
    key_points: [
      'Đạo hàm tại điểm x0 là giới hạn tỉ số số gia',
      'Công thức đạo hàm của hàm hợp f(u(x))'
    ],
    keywords: ['đạo hàm', 'giới hạn', 'hàm hợp'],
    timestamps: [
      {
        time: '00:00',
        title: 'Mở đầu khái niệm',
        detail: 'Ý nghĩa vật lý và hình học của đạo hàm.'
      },
      {
        time: '12:30',
        title: 'Bài tập ví dụ',
        detail: 'Giải chi tiết 3 ví dụ hàm hợp.'
      }
    ]
  },
  transcript: '[00:00] Chào mừng các em đến với bài Đạo hàm cơ bản...',
  summary_error: null,
  summary_model: 'gemini-2.5-flash',
  summary_updated_at: '2026-12-01T10:00:00.000Z'
};

describe('LessonSummaryQuizFlow [FE-SUM-02]', () => {
  it('Helpers quyền truy cập, kiểm tra tóm tắt và buildLessonQuizPracticeRoute hoạt động chính xác', () => {
    expect(
      canAccessLessonAiContent({ isFree: false, isPaid: false, isAuthor: false, isAdmin: false })
    ).toBe(false);
    expect(canAccessLessonAiContent({ isPaid: true })).toBe(true);
    expect(canAccessLessonAiContent({ isFree: true })).toBe(true);
    expect(canAccessLessonAiContent({ isAuthor: true })).toBe(true);

    expect(hasLessonReadyAiSummary({ summary_status: 'none', has_ai_summary: false })).toBe(false);
    expect(hasLessonReadyAiSummary({ summary_status: 'processing', has_ai_summary: false })).toBe(
      false
    );
    expect(hasLessonReadyAiSummary({ summary_status: 'completed', has_ai_summary: false })).toBe(
      true
    );
    expect(hasLessonReadyAiSummary({ has_ai_summary: true })).toBe(true);

    const route = buildLessonQuizPracticeRoute(
      'course-123',
      'lesson-456',
      'Bài 1: Đạo hàm cơ bản'
    );
    expect(route).toContain('/student/dashboard?');
    expect(route).toContain('tab=quizzes');
    expect(route).toContain('courseId=course-123');
    expect(route).toContain('lessonId=lesson-456');
    expect(route).toContain('topic=B%C3%A0i+1%3A+%C4%90%E1%BA%A1o+h%C3%A0m+c%C6%A1+b%E1%BA%A3n');
  });

  it('LessonAiSummaryCard render đầy đủ nhãn "Tóm tắt buổi học từ AI", kiến thức trọng tâm, transcript & nút Luyện tập Quiz', () => {
    const html = renderToString(
      React.createElement(LessonAiSummaryCard, {
        lessonTitle: 'Bài 1: Đạo hàm cơ bản',
        summaryDetail: SAMPLE_SUMMARY_DETAIL,
        onPracticeQuiz: vi.fn(),
        onClose: vi.fn(),
        defaultShowTranscript: true
      })
    );

    expect(html).toContain('Tóm tắt buổi học từ AI');
    expect(html).toContain('data-testid="btn-close-lesson-summary"');
    expect(html).toContain('Thu gọn tóm tắt AI');
    expect(html).toContain('Bài giảng hướng dẫn định nghĩa đạo hàm');
    expect(html).toContain('Đạo hàm tại điểm x0 là giới hạn tỉ số số gia');
    expect(html).toContain('12:30');
    expect(html).toContain('#đạo hàm');
    expect(html).toContain('data-testid="lesson-transcript-content"');
    expect(html).toContain('Chào mừng các em đến với bài Đạo hàm cơ bản');
    expect(html).toContain('data-testid="btn-practice-lesson-quiz"');
    expect(html).toContain('Luyện tập Quiz theo nội dung bài học');
  });

  it('QuizzesTab tự động mở GenerateQuizModal với prefill courseId, lessonId và topic khi chuyển từ bài giảng', () => {
    const html = renderToString(
      React.createElement(QuizzesTab, {
        quizAttempts: [],
        formatDate: (s: string) => s,
        enrolledCourses: [
          {
            course_id: 'course-uuid-1',
            title: 'Toán 12 Toàn Tập',
            subject: 'Toán',
            instructor: 'Thầy Nam',
            thumbnail: '',
            progress: 25,
            completedLessons: 1,
            totalLessons: 4
          }
        ],
        prefillQuiz: {
          courseId: 'course-uuid-1',
          lessonId: 'lesson-uuid-1',
          topic: 'Bài 1: Đạo hàm cơ bản'
        }
      })
    );

    expect(html).toContain('data-testid="lesson-quiz-context-banner"');
    expect(html).toContain('Tóm tắt AI');
    expect(html).not.toContain('Mock Exam');
    expect(html).not.toContain('WooCommerce');
    expect(html).toContain('Bài 1: Đạo hàm cơ bản');
    expect(html).toContain('Toán 12 Toàn Tập');
    expect(html).toContain('data-testid="btn-start-generate-quiz"');

    // Nút "Bắt đầu sinh đề" không bị disabled khi đã có topic prefill
    const btnIdx = html.indexOf('data-testid="btn-start-generate-quiz"');
    const btnSlice = html.slice(Math.max(0, btnIdx - 120), btnIdx + 120);
    expect(btnSlice).not.toContain('disabled');
  });

  it('GenerateQuizModal hiển thị banner ngữ cảnh bài học và option khóa học fallback nếu danh sách khóa chưa tải xong', () => {
    const html = renderToString(
      React.createElement(GenerateQuizModal, {
        isOpen: true,
        onClose: vi.fn(),
        onGenerate: vi.fn(),
        courses: [],
        initialCourseId: 'course-fallback-1',
        initialLessonId: 'lesson-fallback-1',
        initialTopic: 'Bài 2: Nguyên hàm',
        initialLessonTitle: 'Bài 2: Nguyên hàm'
      })
    );

    expect(html).toContain('data-testid="lesson-quiz-context-banner"');
    expect(html).toContain('data-testid="select-quiz-course"');
    expect(html).toContain('course-fallback-1');
    expect(html).toContain('Bài 2: Nguyên hàm');
  });
});

