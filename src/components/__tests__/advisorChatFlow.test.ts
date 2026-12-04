import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { AiChatWidgetView, type AiChatWidgetViewProps } from '../AiChatWidget';
import {
  DEFAULT_RETRY_AFTER_SECONDS,
  MAX_RETRY_AFTER_SECONDS,
  buildChatRequest,
  extractLastCardIds,
  formatRateLimitMessage,
  getRetryAfterSeconds,
  isBasicMode,
  isNetworkError,
  isRateLimitError,
  shouldShowCards,
  toAssistantMessage
} from '../advisorChat.helpers';
import type { AdvisorCard, AdvisorChatMessage, AdvisorChatResponse } from '../../types/advisor.types';

const ID = (n: number) => `${String(n).repeat(8)}-1111-4111-8111-111111111111`;

const courseCard = (n: number): AdvisorCard => ({
  kind: 'course',
  course_id: ID(n),
  title: `Khóa ${n}`,
  course_type: 'online',
  price: 100000,
  is_free: false,
  price_label: '100.000đ',
  tutor_name: 'Cô Lan',
  rating: 4.5,
  has_seats: true,
  url: `/courses/${ID(n)}`
});

const response = (overrides: Partial<AdvisorChatResponse> = {}): AdvisorChatResponse => ({
  reply: 'Mình gợi ý nhé',
  cards: [],
  quick_replies: [],
  slots: { learning_mode: 'any' },
  confidence: 'HIGH',
  sessionId: '22222222-2222-4222-8222-222222222222',
  ...overrides
});

describe('buildChatRequest', () => {
  const messages: AdvisorChatMessage[] = Array.from({ length: 12 }, (_, i) => ({
    id: String(i),
    role: i % 2 === 0 ? 'user' : 'assistant',
    content: `tin ${i}`
  }));

  it('Test Case 1: luôn kèm đúng slots, lastCardIds (≤5), history (≤8)', () => {
    const request = buildChatRequest({
      message: '  rẻ hơn  ',
      messages,
      slots: { learning_mode: 'online', subject: 'Toán' },
      lastCardIds: [1, 2, 3, 4, 5, 6, 7].map(ID),
      sessionId: 'sess'
    });

    expect(request.message).toBe('rẻ hơn');
    expect(request.slots).toEqual({ learning_mode: 'online', subject: 'Toán' });
    expect(request.lastCardIds).toHaveLength(5);
    expect(request.history).toHaveLength(8);
    expect(request.history?.[7].content).toBe('tin 11');
    expect(request.sessionId).toBe('sess');
  });

  it('chưa có phiên ➜ không gửi sessionId; tin báo lỗi không vào history', () => {
    const request = buildChatRequest({
      message: 'chào',
      messages: [{ id: 'e', role: 'assistant', content: 'lỗi', isError: true }],
      slots: { learning_mode: 'any' },
      lastCardIds: []
    });

    expect(request).not.toHaveProperty('sessionId');
    expect(request.history).toEqual([]);
    expect(request.lastCardIds).toEqual([]);
  });
});

describe('lỗi 429 và lỗi mạng', () => {
  it('đọc số giây từ body, rồi header, rồi mặc định; giới hạn 1–300', () => {
    expect(getRetryAfterSeconds({ response: { status: 429, data: { retry_after_seconds: 42 } } })).toBe(42);
    expect(getRetryAfterSeconds({ response: { status: 429, data: {}, headers: { 'retry-after': '15' } } })).toBe(15);
    expect(getRetryAfterSeconds({ response: { status: 429 } })).toBe(DEFAULT_RETRY_AFTER_SECONDS);
    expect(getRetryAfterSeconds({ response: { data: { retry_after_seconds: 99999 } } })).toBe(MAX_RETRY_AFTER_SECONDS);
    expect(getRetryAfterSeconds({ response: { data: { retry_after_seconds: -5 } } })).toBe(DEFAULT_RETRY_AFTER_SECONDS);
    expect(getRetryAfterSeconds(new Error('x'))).toBe(DEFAULT_RETRY_AFTER_SECONDS);
  });

  it('phân loại lỗi', () => {
    expect(isRateLimitError({ response: { status: 429 } })).toBe(true);
    expect(isRateLimitError({ response: { status: 500 } })).toBe(false);
    expect(isNetworkError(new Error('Network Error'))).toBe(true);
    expect(isNetworkError({ response: { status: 500 } })).toBe(false);
  });

  it('câu đếm ngược đúng nội dung', () => {
    expect(formatRateLimitMessage(12)).toBe('Bạn gửi quá nhanh, vui lòng đợi 12 giây');
  });
});

describe('phản hồi của bot', () => {
  it('chế độ cơ bản khi fallback_used hoặc degraded', () => {
    expect(isBasicMode({})).toBe(false);
    expect(isBasicMode({ fallback_used: true })).toBe(true);
    expect(isBasicMode({ degraded: 'lexical_only' })).toBe(true);
    expect(toAssistantMessage(response({ fallback_used: true }), 'b1').basicMode).toBe(true);
  });

  it('LOW ➜ ẩn khối thẻ; HIGH/MEDIUM ➜ hiện', () => {
    const cards = [courseCard(1)];
    expect(shouldShowCards({ cards, confidence: 'LOW' })).toBe(false);
    expect(shouldShowCards({ cards, confidence: 'HIGH' })).toBe(true);
    expect(shouldShowCards({ cards, confidence: 'MEDIUM' })).toBe(true);
    expect(shouldShowCards({ cards: [], confidence: 'HIGH' })).toBe(false);
  });

  it('lastCardIds chỉ gồm thẻ khóa học, đúng thứ tự, tối đa 5', () => {
    const cards: AdvisorCard[] = [
      { kind: 'action', action: 'login', label: 'Đăng nhập', url: '/auth' },
      ...[1, 2, 3, 4, 5, 6].map(courseCard)
    ];
    expect(extractLastCardIds(cards)).toEqual([1, 2, 3, 4, 5].map(ID));
  });
});

describe('AiChatWidgetView — luồng chat', () => {
  const render = (overrides: Partial<AiChatWidgetViewProps> = {}): string =>
    renderToString(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(AiChatWidgetView, {
          isOpen: true,
          isLoading: false,
          messages: [{ id: '1', role: 'assistant', content: 'Chào bạn' }],
          quickReplies: [{ label: 'Toán', message: 'Mình muốn học Toán' }],
          input: 'khóa Toán',
          error: null,
          onToggle: () => undefined,
          onInputChange: () => undefined,
          onSend: () => undefined,
          onQuickReply: () => undefined,
          ...overrides
        })
      )
    );

  it('Test Case 2: 429 ➜ hiện đếm ngược, khóa nút gửi và nút trả lời nhanh', () => {
    const html = render({ retryAfterSeconds: 20 });
    expect(html).toContain('Bạn gửi quá nhanh, vui lòng đợi 20 giây');
    expect(html).toMatch(/<button[^>]*class="ai-chat-send"[^>]*disabled/);
    expect(html).toMatch(/<button[^>]*class="ai-chat-quick-reply"[^>]*disabled/);
    expect(html).not.toContain('Thử lại');
  });

  it('hết đếm ngược ➜ nút gửi bật lại', () => {
    expect(render({ retryAfterSeconds: 0 })).not.toMatch(/<button[^>]*class="ai-chat-send"[^>]*disabled/);
  });

  it('lỗi mạng ➜ có nút "Thử lại"', () => {
    const html = render({ error: 'Không kết nối được', canRetry: true, onRetry: () => undefined });
    expect(html).toContain('Không kết nối được');
    expect(html).toContain('Thử lại');
  });

  it('chế độ cơ bản ➜ hiện nhãn nhỏ; LOW ➜ ẩn thẻ và nổi bật câu hỏi', () => {
    const basic = render({
      messages: [{ id: 'b', role: 'assistant', content: 'Mẫu', basicMode: true }]
    });
    expect(basic).toContain('Đang dùng chế độ tìm kiếm cơ bản');

    const low = render({
      messages: [{ id: 'l', role: 'assistant', content: 'Bạn muốn học môn nào?', confidence: 'LOW', cards: [courseCard(1)] }]
    });
    expect(low).toContain('ai-chat-message-clarify');
    expect(low).not.toContain('advisor-card');

    const high = render({
      messages: [{ id: 'h', role: 'assistant', content: 'Đây nhé', confidence: 'HIGH', cards: [courseCard(1)] }]
    });
    expect(high).toContain('advisor-card');
  });
});
