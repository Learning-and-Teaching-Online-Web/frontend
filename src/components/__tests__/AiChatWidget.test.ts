import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { AiChatWidgetView, type AiChatWidgetViewProps } from '../AiChatWidget';
import {
  ADVISOR_STORAGE_KEY,
  ADVISOR_STORED_MESSAGES_MAX,
  loadAdvisorSession,
  saveAdvisorSession,
  shouldSubmitOnKey,
  toFriendlyAdvisorError,
  type AdvisorStoredSession
} from '../advisorChat.helpers';
import type { AdvisorChatMessage } from '../../types/advisor.types';

const noop = () => undefined;

function render(overrides: Partial<AiChatWidgetViewProps> = {}): string {
  const props: AiChatWidgetViewProps = {
    isOpen: true,
    isLoading: false,
    messages: [{ id: '1', role: 'assistant', content: 'Xin chào bạn' }],
    quickReplies: [],
    input: '',
    error: null,
    onToggle: noop,
    onInputChange: noop,
    onSend: noop,
    onQuickReply: noop,
    ...overrides
  };
  return renderToString(React.createElement(AiChatWidgetView, props));
}

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key)
  };
}

describe('AiChatWidgetView — mở/đóng', () => {
  it('đóng ➜ chỉ có nút nổi, không có cửa sổ chat', () => {
    const html = render({ isOpen: false });
    expect(html).toContain('ai-chat-fab');
    expect(html).toContain('Mở trợ lý tư vấn');
    expect(html).not.toContain('ai-chat-window');
  });

  it('mở ➜ có cửa sổ chat, nút đóng và tin nhắn', () => {
    const html = render({ isOpen: true });
    expect(html).toContain('ai-chat-window');
    expect(html).toContain('Đóng trợ lý');
    expect(html).toContain('Xin chào bạn');
  });
});

describe('AiChatWidgetView — loading, lỗi, nút trả lời nhanh', () => {
  it('isLoading ➜ nút gửi bị khóa, hiện spinner và dòng đang soạn', () => {
    const html = render({ isLoading: true, input: 'khóa Toán' });
    expect(html).toContain('ai-chat-spinner');
    expect(html).toContain('Đang soạn câu trả lời');
    expect(html).toMatch(/<button[^>]*class="ai-chat-send"[^>]*disabled/);
  });

  it('không loading + có nội dung hợp lệ ➜ nút gửi bật; ô trống ➜ khóa', () => {
    expect(render({ input: 'khóa Toán' })).not.toMatch(/<button[^>]*class="ai-chat-send"[^>]*disabled/);
    expect(render({ input: '   ' })).toMatch(/<button[^>]*class="ai-chat-send"[^>]*disabled/);
  });

  it('hiện đủ các nút trả lời nhanh', () => {
    const html = render({
      quickReplies: [
        { label: 'Toán', message: 'Mình muốn học Toán' },
        { label: 'Tiếng Anh', message: 'Mình muốn học Tiếng Anh' },
        { label: 'Lý', message: 'Mình muốn học Lý' }
      ]
    });
    expect((html.match(/ai-chat-quick-reply"/g) ?? []).length).toBe(3);
    expect(html).toContain('Tiếng Anh');
  });

  it('đang loading ➜ nút trả lời nhanh bị khóa', () => {
    const html = render({ isLoading: true, quickReplies: [{ label: 'Toán', message: 'Toán' }] });
    expect(html).toMatch(/<button[^>]*class="ai-chat-quick-reply"[^>]*disabled/);
  });

  it('có lỗi ➜ hiện thông báo thân thiện; tin báo lỗi có kiểu riêng', () => {
    const messages: AdvisorChatMessage[] = [{ id: 'e', role: 'assistant', content: 'Lỗi rồi', isError: true }];
    const html = render({ error: 'Bạn gửi hơi nhanh', messages });
    expect(html).toContain('Bạn gửi hơi nhanh');
    expect(html).toContain('ai-chat-message-error');
  });
});

describe('shouldSubmitOnKey', () => {
  it('Enter gửi; Shift+Enter xuống dòng; đang gõ bằng bộ gõ không gửi', () => {
    expect(shouldSubmitOnKey({ key: 'Enter', shiftKey: false })).toBe(true);
    expect(shouldSubmitOnKey({ key: 'Enter', shiftKey: true })).toBe(false);
    expect(shouldSubmitOnKey({ key: 'Enter', shiftKey: false, isComposing: true })).toBe(false);
    expect(shouldSubmitOnKey({ key: 'a', shiftKey: false })).toBe(false);
  });
});

describe('lưu/khôi phục phiên bằng sessionStorage', () => {
  const session: AdvisorStoredSession = {
    sessionId: '22222222-2222-4222-8222-222222222222',
    slots: { learning_mode: 'online', subject: 'Toán' },
    messages: [
      { id: '1', role: 'user', content: 'khóa Toán' },
      { id: '2', role: 'assistant', content: 'Đây nhé' }
    ],
    lastCardIds: ['11111111-1111-4111-8111-111111111111']
  };

  it('lưu rồi đọc lại đúng nguyên dữ liệu', () => {
    const storage = memoryStorage();
    saveAdvisorSession(session, storage);
    expect(loadAdvisorSession(storage)).toEqual(session);
  });

  it('chưa có / JSON hỏng / sai cấu trúc ➜ null, không ném lỗi', () => {
    expect(loadAdvisorSession(memoryStorage())).toBeNull();
    expect(loadAdvisorSession(memoryStorage({ [ADVISOR_STORAGE_KEY]: '{hỏng' }))).toBeNull();
    expect(loadAdvisorSession(memoryStorage({ [ADVISOR_STORAGE_KEY]: '{"messages":"x"}' }))).toBeNull();
    expect(loadAdvisorSession(null)).toBeNull();
  });

  it('bỏ tin nhắn sai kiểu, giữ tối đa số tin cho phép', () => {
    const many = Array.from({ length: ADVISOR_STORED_MESSAGES_MAX + 10 }, (_, i) => ({
      id: String(i),
      role: 'user',
      content: 'x'
    }));
    const raw = JSON.stringify({ messages: [...many, { id: 1 }, null], slots: null });
    const loaded = loadAdvisorSession(memoryStorage({ [ADVISOR_STORAGE_KEY]: raw }));

    expect(loaded?.messages).toHaveLength(ADVISOR_STORED_MESSAGES_MAX);
    expect(loaded?.slots).toEqual({ learning_mode: 'any' });
  });

  it('storage ném lỗi (đầy/bị chặn) ➜ bỏ qua êm', () => {
    const broken = {
      getItem: vi.fn(() => {
        throw new Error('blocked');
      }),
      setItem: vi.fn(() => {
        throw new Error('quota');
      }),
      removeItem: vi.fn()
    };
    expect(() => saveAdvisorSession(session, broken)).not.toThrow();
    expect(loadAdvisorSession(broken)).toBeNull();
  });
});

describe('toFriendlyAdvisorError', () => {
  it('429 / 400 / mất mạng / lỗi khác đều có câu thân thiện, không lộ chi tiết kỹ thuật', () => {
    expect(toFriendlyAdvisorError({ response: { status: 429 } })).toContain('đợi');
    expect(toFriendlyAdvisorError({ response: { status: 400 } })).toContain('500');
    expect(toFriendlyAdvisorError(new Error('Network Error'))).toContain('mạng');
    expect(toFriendlyAdvisorError({ response: { status: 500 } })).toContain('thử lại');
  });
});
