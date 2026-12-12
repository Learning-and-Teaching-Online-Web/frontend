/**
 * GenerateQuizModal.test.ts
 * Kiểm thử Form Modal tạo đề thi AI [FE-D07]
 */
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import {
  GenerateQuizModal,
  validateGenerateQuizForm,
  isGenerateQuizSubmitEnabled
} from '../GenerateQuizModal';

vi.mock('lucide-react', () => ({
  Sparkles: () => null,
  X: () => null,
  BookOpen: () => null,
  Layers: () => null,
  Hash: () => null,
  AlertCircle: () => null,
  Video: () => null,
  CheckSquare: () => null,
  Square: () => null
}));

const baseProps = {
  isOpen: true,
  onClose: vi.fn(),
  onGenerate: vi.fn()
};

describe('GenerateQuizModal – Validate Form [FE-D07]', () => {
  // =========================================================================
  // Test Case 1: Nhập đầy đủ Chủ đề, Độ khó, Số câu ➜ Bật nút "Bắt đầu sinh đề"
  // =========================================================================
  describe('Test Case 1: Nhập đầy đủ thông tin hợp lệ', () => {
    it('Validate hợp lệ khi nhập đủ Chủ đề, Độ khó và Số câu ➜ bật nút "Bắt đầu sinh đề"', () => {
      const formData = {
        topic: 'React Hooks và State Management',
        difficulty: 'medium' as const,
        numQuestions: 10
      };

      const validation = validateGenerateQuizForm(formData);
      expect(validation.valid).toBe(true);
      expect(validation.error).toBeUndefined();
      expect(isGenerateQuizSubmitEnabled(formData)).toBe(true);
    });

    it('Render Modal với initialTopic hợp lệ ➜ nút "Bắt đầu sinh đề" không bị disabled', () => {
      const html = renderToString(
        React.createElement(GenerateQuizModal, {
          ...baseProps,
          initialTopic: 'Giải tích lớp 12'
        })
      );

      expect(html).toContain('data-testid="btn-start-generate-quiz"');
      expect(html).toContain('Bắt đầu sinh đề');

      const btnIdx = html.indexOf('data-testid="btn-start-generate-quiz"');
      const btnTagSlice = html.slice(Math.max(0, btnIdx - 120), btnIdx + 120);
      expect(btnTagSlice).not.toContain('disabled');
    });

    it('Render đầy đủ các trường Chủ đề, Độ khó, Số câu hỏi và danh sách khóa học nếu có', () => {
      const html = renderToString(
        React.createElement(GenerateQuizModal, {
          ...baseProps,
          courses: [
            {
              course_id: 'course-1',
              title: 'ReactJS Cơ Bản',
              subject: 'CNTT',
              instructor: 'Gia sư A',
              thumbnail: '',
              progress: 0,
              completedLessons: 0,
              totalLessons: 8
            }
          ]
        })
      );

      expect(html).toContain('data-testid="input-quiz-topic"');
      expect(html).toContain('data-testid="select-quiz-difficulty"');
      expect(html).toContain('data-testid="select-quiz-num-questions"');
      expect(html).toContain('data-testid="select-quiz-course"');
      expect(html).toContain('ReactJS Cơ Bản');
    });
  });

  // =========================================================================
  // Test Case 2: Để trống ô Chủ đề ➜ Báo lỗi "Vui lòng nhập chủ đề bài kiểm tra"
  // =========================================================================
  describe('Test Case 2: Để trống ô Chủ đề', () => {
    it('Để trống ô Chủ đề (chuỗi rỗng hoặc khoảng trắng) ➜ Trả về lỗi "Vui lòng nhập chủ đề bài kiểm tra" và khóa nút gửi', () => {
      const emptyValidation = validateGenerateQuizForm({
        topic: '',
        difficulty: 'medium',
        numQuestions: 5
      });
      expect(emptyValidation.valid).toBe(false);
      expect(emptyValidation.error).toBe('Vui lòng nhập chủ đề bài kiểm tra');
      expect(isGenerateQuizSubmitEnabled({ topic: '', difficulty: 'medium', numQuestions: 5 })).toBe(
        false
      );

      const whitespaceValidation = validateGenerateQuizForm({
        topic: '   ',
        difficulty: 'hard',
        numQuestions: 10
      });
      expect(whitespaceValidation.valid).toBe(false);
      expect(whitespaceValidation.error).toBe('Vui lòng nhập chủ đề bài kiểm tra');
      expect(
        isGenerateQuizSubmitEnabled({ topic: '   ', difficulty: 'hard', numQuestions: 10 })
      ).toBe(false);
    });

    it('Cho phép bỏ trống Chủ đề khi đã chọn ít nhất 1 bài giảng video (lessonIds)', () => {
      const withLessonsValidation = validateGenerateQuizForm({
        topic: '',
        lessonIds: ['lesson-cpp-1', 'lesson-cpp-2', 'lesson-cpp-3', 'lesson-cpp-4'],
        difficulty: 'medium',
        numQuestions: 10
      });
      expect(withLessonsValidation.valid).toBe(true);
      expect(
        isGenerateQuizSubmitEnabled({
          topic: '',
          lessonIds: ['lesson-cpp-1', 'lesson-cpp-2'],
          difficulty: 'medium',
          numQuestions: 5
        })
      ).toBe(true);
    });

    it('Render Modal mặc định khi chưa nhập Chủ đề ➜ nút "Bắt đầu sinh đề" bị disabled', () => {
      const html = renderToString(React.createElement(GenerateQuizModal, baseProps));

      expect(html).toContain('data-testid="btn-start-generate-quiz"');
      const btnIdx = html.indexOf('data-testid="btn-start-generate-quiz"');
      const btnTagSlice = html.slice(Math.max(0, btnIdx - 120), btnIdx + 120);
      expect(btnTagSlice).toContain('disabled');
    });

    it('isOpen = false ➜ không render modal', () => {
      const html = renderToString(
        React.createElement(GenerateQuizModal, {
          ...baseProps,
          isOpen: false
        })
      );
      expect(html).toBe('');
    });

    it('isLoading = true ➜ khóa nút "Bắt đầu sinh đề"', () => {
      expect(
        isGenerateQuizSubmitEnabled(
          { topic: 'TypeScript', difficulty: 'easy', numQuestions: 5 },
          true
        )
      ).toBe(false);
    });
  });
});
