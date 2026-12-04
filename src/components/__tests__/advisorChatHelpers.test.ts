/**
 * advisorChatHelpers.test.ts
 * Kiểm thử hàm thuần và advisorApi của Chatbox AI tư vấn [FE-ADV-01]
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ADVISOR_HISTORY_LIMIT,
  formatVndPrice,
  isAdvisorMessageValid,
  shouldShowAdvisorWidget,
  trimHistory
} from '../advisorChat.helpers';
import type { AdvisorChatMessage, AdvisorChatResponse } from '../../types/advisor.types';

const { mockPost } = vi.hoisted(() => ({ mockPost: vi.fn() }));

vi.mock('../../services/axiosClient', () => ({
  default: { post: mockPost }
}));

import { advisorApi } from '../../services/advisorApi';

function makeMessages(count: number): AdvisorChatMessage[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `m${index}`,
    role: index % 2 === 0 ? 'user' : 'assistant',
    content: `tin ${index}`
  }));
}

describe('shouldShowAdvisorWidget', () => {
  it('ẩn ở /admin* và /classroom/*', () => {
    expect(shouldShowAdvisorWidget('/admin/users')).toBe(false);
    expect(shouldShowAdvisorWidget('/admin')).toBe(false);
    expect(shouldShowAdvisorWidget('/classroom/abc')).toBe(false);
    expect(shouldShowAdvisorWidget('/Classroom/abc?x=1')).toBe(false);
  });

  it('hiện ở các trang còn lại', () => {
    expect(shouldShowAdvisorWidget('/courses')).toBe(true);
    expect(shouldShowAdvisorWidget('/')).toBe(true);
    expect(shouldShowAdvisorWidget('/courses/123')).toBe(true);
    expect(shouldShowAdvisorWidget('/administrator-guide')).toBe(true);
    expect(shouldShowAdvisorWidget('')).toBe(true);
    expect(shouldShowAdvisorWidget(undefined)).toBe(true);
  });
});

describe('isAdvisorMessageValid', () => {
  it('rỗng, chỉ khoảng trắng hoặc không phải chuỗi ➜ không hợp lệ', () => {
    expect(isAdvisorMessageValid('')).toBe(false);
    expect(isAdvisorMessageValid('   \n\t ')).toBe(false);
    expect(isAdvisorMessageValid(null)).toBe(false);
    expect(isAdvisorMessageValid(undefined)).toBe(false);
  });

  it('quá 500 ký tự ➜ không hợp lệ; 1 và 500 ký tự ➜ hợp lệ', () => {
    expect(isAdvisorMessageValid('a'.repeat(501))).toBe(false);
    expect(isAdvisorMessageValid('a'.repeat(500))).toBe(true);
    expect(isAdvisorMessageValid('a')).toBe(true);
    expect(isAdvisorMessageValid(`  ${'a'.repeat(500)}  `)).toBe(true);
  });
});

describe('trimHistory', () => {
  it('giữ tối đa 8 tin gần nhất theo đúng thứ tự', () => {
    const result = trimHistory(makeMessages(12));
    expect(ADVISOR_HISTORY_LIMIT).toBe(8);
    expect(result).toHaveLength(8);
    expect(result[0].content).toBe('tin 4');
    expect(result[7].content).toBe('tin 11');
  });

  it('ít tin hơn giới hạn thì giữ nguyên; chỉ trả role và content', () => {
    const result = trimHistory(makeMessages(3));
    expect(result).toEqual([
      { role: 'user', content: 'tin 0' },
      { role: 'assistant', content: 'tin 1' },
      { role: 'user', content: 'tin 2' }
    ]);
  });

  it('bỏ tin báo lỗi và tin rỗng; limit <= 0 ➜ rỗng', () => {
    const messages: AdvisorChatMessage[] = [
      { id: '1', role: 'user', content: 'xin chào' },
      { id: '2', role: 'assistant', content: 'Có lỗi xảy ra', isError: true },
      { id: '3', role: 'assistant', content: '   ' }
    ];
    expect(trimHistory(messages)).toEqual([{ role: 'user', content: 'xin chào' }]);
    expect(trimHistory(messages, 0)).toEqual([]);
  });
});

describe('formatVndPrice', () => {
  it('0 ➜ "Miễn phí"', () => {
    expect(formatVndPrice(0)).toBe('Miễn phí');
  });

  it('định dạng kiểu Việt Nam', () => {
    expect(formatVndPrice(1200000)).toBe('1.200.000đ');
    expect(formatVndPrice(500000)).toBe('500.000đ');
  });

  it('giá không hợp lệ ➜ "Liên hệ", không ra NaN', () => {
    expect(formatVndPrice(null)).toBe('Liên hệ');
    expect(formatVndPrice(undefined)).toBe('Liên hệ');
    expect(formatVndPrice(Number.NaN)).toBe('Liên hệ');
  });
});

describe('advisorApi.chat', () => {
  const sample: AdvisorChatResponse = {
    reply: 'Chào bạn',
    cards: [],
    quick_replies: [],
    slots: { learning_mode: 'any' },
    confidence: 'LOW',
    sessionId: 'sess-1'
  };

  beforeEach(() => {
    mockPost.mockReset();
  });

  it('gọi POST /ai/advisor/chat và bóc lớp { success, data }', async () => {
    mockPost.mockResolvedValue({ data: { success: true, data: sample } });
    const payload = { message: 'con mất gốc toán', sessionId: 'sess-1' };

    await expect(advisorApi.chat(payload)).resolves.toEqual(sample);
    expect(mockPost).toHaveBeenCalledWith('/ai/advisor/chat', payload);
  });

  it('chấp nhận backend trả thẳng dữ liệu', async () => {
    mockPost.mockResolvedValue({ data: sample });
    await expect(advisorApi.chat({ message: 'hi' })).resolves.toEqual(sample);
  });

  it('phản hồi sai định dạng ➜ ném lỗi rõ ràng', async () => {
    mockPost.mockResolvedValue({ data: { success: false, error: 'Hết lượt hỏi' } });
    await expect(advisorApi.chat({ message: 'hi' })).rejects.toThrow('Hết lượt hỏi');
  });
});
