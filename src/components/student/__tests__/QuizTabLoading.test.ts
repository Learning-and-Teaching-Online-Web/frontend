/**
 * QuizTabLoading.test.ts
 * Kiểm thử nút bấm sinh đề AI & trạng thái Loading của QuizzesTab [FE-D08]
 */
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { QuizzesTab, getQuizGenerateButtonState, type QuizzesTabProps } from '../tabs/QuizzesTab';

vi.mock('lucide-react', () => ({
  Award: () => null,
  Plus: () => null,
  Sparkles: () => null,
  X: () => null,
  BookOpen: () => null,
  Layers: () => null,
  Hash: () => null,
  AlertCircle: () => null,
  ArrowLeft: () => null,
  CheckCircle2: () => null,
  ChevronLeft: () => null,
  ChevronRight: () => null,
  Clock: () => null,
  Send: () => null,
  XCircle: () => null,
  Bot: () => null,
  Eye: () => null,
  Trophy: () => null
}));

vi.mock('react-toastify', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn()
  }
}));

const baseProps: QuizzesTabProps = {
  quizAttempts: [],
  handleSimulateQuiz: vi.fn(),
  formatDate: (iso: string) => iso
};

function extractGenerateButtonMarkup(html: string): string {
  const btnMarker = 'data-testid="btn-generate-quiz-ai"';
  const idx = html.indexOf(btnMarker);
  if (idx === -1) return '';
  const openStart = html.lastIndexOf('<button', idx);
  const closeEnd = html.indexOf('</button>', idx);
  if (openStart === -1 || closeEnd === -1) return '';
  return html.slice(openStart, closeEnd + '</button>'.length);
}

describe('QuizzesTab – Nút bấm sinh đề AI & Trạng thái Loading [FE-D08]', () => {
  // =========================================================================
  // Test Case 1: Khi isLoading = true ➜ Hiển thị Spinner xoay tròn và disable nút bấm
  // =========================================================================
  describe('Test Case 1: Khi isLoading = true', () => {
    it('Helper getQuizGenerateButtonState(true) trả về isDisabled = true và showSpinner = true', () => {
      const state = getQuizGenerateButtonState(true);
      expect(state.isDisabled).toBe(true);
      expect(state.showSpinner).toBe(true);
      expect(state.label).toBe('Đang sinh đề AI...');
    });

    it('Render QuizzesTab với isLoading = true ➜ Hiển thị Spinner xoay tròn và disable nút bấm sinh đề AI', () => {
      const html = renderToString(
        React.createElement(QuizzesTab, {
          ...baseProps,
          isLoading: true
        })
      );

      // 1. Có Spinner xoay tròn hiển thị
      expect(html).toContain('data-testid="quiz-loading-spinner"');
      expect(html).toContain('class="quiz-spinner"');
      expect(html).toContain('Đang sinh đề AI...');

      // 2. Nút bấm bị disable và đánh dấu aria-busy="true"
      const buttonHtml = extractGenerateButtonMarkup(html);
      expect(buttonHtml).toContain('data-testid="btn-generate-quiz-ai"');
      expect(buttonHtml).toContain('disabled');
      expect(buttonHtml).toContain('aria-busy="true"');
    });
  });

  // =========================================================================
  // Test Case 2: Khi isLoading = false ➜ Ẩn Spinner, hiển thị bình thường
  // =========================================================================
  describe('Test Case 2: Khi isLoading = false', () => {
    it('Helper getQuizGenerateButtonState(false) trả về isDisabled = false và showSpinner = false', () => {
      const state = getQuizGenerateButtonState(false);
      expect(state.isDisabled).toBe(false);
      expect(state.showSpinner).toBe(false);
      expect(state.label).toBe('Tạo đề thi AI');
    });

    it('Render QuizzesTab với isLoading = false ➜ Ẩn Spinner và bật nút bấm bình thường', () => {
      const html = renderToString(
        React.createElement(QuizzesTab, {
          ...baseProps,
          isLoading: false
        })
      );

      // 1. Không hiển thị Spinner
      expect(html).not.toContain('data-testid="quiz-loading-spinner"');
      expect(html).not.toContain('class="quiz-spinner"');

      // 2. Nút bấm hiển thị bình thường, không bị disable
      const buttonHtml = extractGenerateButtonMarkup(html);
      expect(buttonHtml).toContain('data-testid="btn-generate-quiz-ai"');
      expect(buttonHtml).toContain('Tạo đề thi AI');
      expect(buttonHtml).not.toContain('disabled');
      expect(buttonHtml).toContain('aria-busy="false"');
    });

    it('Không truyền isLoading (mặc định false) ➜ Ẩn Spinner và hiển thị bình thường', () => {
      const html = renderToString(React.createElement(QuizzesTab, baseProps));

      expect(html).not.toContain('data-testid="quiz-loading-spinner"');
      const buttonHtml = extractGenerateButtonMarkup(html);
      expect(buttonHtml).toContain('Tạo đề thi AI');
      expect(buttonHtml).not.toContain('disabled');
    });
  });
});

