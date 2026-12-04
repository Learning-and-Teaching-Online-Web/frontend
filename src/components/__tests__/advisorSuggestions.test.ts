import { describe, it, expect } from 'vitest';
import {
  getStarterReplies,
  loadAdvisorSession,
  normalizeViewerRole,
  saveAdvisorSession,
  shouldShowAdvisorWidget
} from '../advisorChat.helpers';

const labels = (role: string | null) => getStarterReplies(role).map((reply) => reply.label);
const messages = (role: string | null) => getStarterReplies(role).map((reply) => reply.message);

describe('gợi ý đầu tiên theo vai trò', () => {
  it('Test Case 1: student ➜ chip đầu tiên về ví', () => {
    const first = getStarterReplies('student')[0];
    expect(first.message).toBe('Ví của mình có đủ mua khóa này không?');
    expect(first.label).toContain('Ví');
  });

  it('Test Case 1: tutor/admin ➜ không có chip mua khóa hay ví, chỉ giải đáp quy trình', () => {
    for (const role of ['tutor', 'admin']) {
      const text = [...labels(role), ...messages(role)].join(' ').toLowerCase();
      expect(text).not.toContain('ví');
      expect(text).not.toContain('mua');
      expect(text).not.toContain('gợi ý khóa');
      expect(text).toContain('quy trình');
    }
  });

  it('Test Case 2: khách / chưa đăng nhập / vai trò lạ ➜ chip chung hướng dẫn chọn khóa, không có chip ví', () => {
    for (const role of [null, undefined, '', 'hacker', 'guest']) {
      const replies = getStarterReplies(role as string | null);
      expect(replies[0].label).toBe('Hướng dẫn chọn khóa');
      expect(replies.map((reply) => reply.message).join(' ')).not.toContain('Ví của mình');
    }
  });

  it('trả bản sao, sửa kết quả không ảnh hưởng lần gọi sau', () => {
    getStarterReplies('guest')[0].label = 'đã bị sửa';
    expect(getStarterReplies('guest')[0].label).toBe('Hướng dẫn chọn khóa');
  });

  it('chuẩn hóa vai trò', () => {
    expect(normalizeViewerRole('student')).toBe('student');
    expect(normalizeViewerRole('tutor')).toBe('tutor');
    expect(normalizeViewerRole('admin')).toBe('admin');
    expect(normalizeViewerRole(null)).toBe('guest');
    expect(normalizeViewerRole('x')).toBe('guest');
  });
});

describe('ẩn widget và phiên theo vai trò', () => {
  it('ẩn ở /admin* và /classroom/*, hiện ở trang khác', () => {
    expect(shouldShowAdvisorWidget('/admin/users')).toBe(false);
    expect(shouldShowAdvisorWidget('/classroom/abc')).toBe(false);
    expect(shouldShowAdvisorWidget('/')).toBe(true);
    expect(shouldShowAdvisorWidget('/courses/1')).toBe(true);
  });

  it('phiên lưu kèm vai trò để phân biệt người dùng', () => {
    const data = new Map<string, string>();
    const storage = {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k)
    };
    saveAdvisorSession({ slots: { learning_mode: 'any' }, messages: [], lastCardIds: [], role: 'student' }, storage);
    expect(loadAdvisorSession(storage)?.role).toBe('student');
  });
});
