import type { AdvisorChatMessage, AdvisorHistoryMessage } from '../types/advisor.types';

/** Số tin nhắn gần nhất gửi kèm làm ngữ cảnh. */
export const ADVISOR_HISTORY_LIMIT = 8;
export const ADVISOR_MESSAGE_MAX_LENGTH = 500;

/** Các trang không hiện widget: admin, và phòng học (tránh đè khung Jitsi). */
const HIDDEN_PATH_PREFIXES = ['/admin', '/classroom'];

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function shouldShowAdvisorWidget(pathname: string | null | undefined): boolean {
  const path = (pathname ?? '').split(/[?#]/)[0].toLowerCase();
  return !HIDDEN_PATH_PREFIXES.some((prefix) => matchesPrefix(path, prefix));
}

/** Tin nhắn hợp lệ: 1–500 ký tự sau khi bỏ khoảng trắng đầu/cuối. */
export function isAdvisorMessageValid(text: string | null | undefined): boolean {
  if (typeof text !== 'string') return false;
  const length = text.trim().length;
  return length >= 1 && length <= ADVISOR_MESSAGE_MAX_LENGTH;
}

/**
 * Lấy tối đa `limit` tin gần nhất làm lịch sử gửi backend.
 * Bỏ tin báo lỗi của giao diện và tin rỗng.
 */
export function trimHistory(
  messages: readonly AdvisorChatMessage[],
  limit: number = ADVISOR_HISTORY_LIMIT
): AdvisorHistoryMessage[] {
  if (limit <= 0) return [];
  return messages
    .filter((message) => !message.isError && message.content.trim().length > 0)
    .slice(-limit)
    .map((message) => ({ role: message.role, content: message.content }));
}

/** 0 ➜ "Miễn phí"; giá không hợp lệ ➜ "Liên hệ"; còn lại định dạng kiểu Việt Nam: 1.200.000đ. */
export function formatVndPrice(amount: number | null | undefined): string {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) {
    return 'Liên hệ';
  }
  if (amount <= 0) {
    return 'Miễn phí';
  }
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(amount))}đ`;
}
