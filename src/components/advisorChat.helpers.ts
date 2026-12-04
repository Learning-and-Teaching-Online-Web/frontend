import type {
  AdvisorChatMessage,
  AdvisorCourseCard,
  AdvisorHistoryMessage,
  AdvisorQuickReply,
  AdvisorSlots
} from '../types/advisor.types';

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

// ---------------------------------------------------------------------------
// Khung widget [FE-ADV-02]
// ---------------------------------------------------------------------------

export const ADVISOR_STORAGE_KEY = 'novalearn.advisor.session';
export const ADVISOR_STORED_MESSAGES_MAX = 50;

export const ADVISOR_WELCOME_MESSAGE =
  'Chào bạn! Mình là trợ lý tư vấn khóa học của NovaLearn. Bạn đang muốn học gì, hoặc cần mình giúp chọn khóa/gia sư phù hợp?';

export const ADVISOR_STARTER_REPLIES: AdvisorQuickReply[] = [
  { label: 'Gợi ý khóa học', message: 'Bạn gợi ý giúp mình khóa học phù hợp nhé' },
  { label: 'Tìm gia sư dạy kèm', message: 'Mình muốn tìm gia sư dạy kèm tại nhà' },
  { label: 'Chính sách hoàn tiền', message: 'Chính sách hoàn tiền của NovaLearn thế nào?' }
];

export const DEFAULT_ADVISOR_SLOTS: AdvisorSlots = { learning_mode: 'any' };

export interface AdvisorStoredSession {
  sessionId?: string;
  slots: AdvisorSlots;
  messages: AdvisorChatMessage[];
  lastCardIds: string[];
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function getDefaultStorage(): StorageLike | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage;
  } catch {
    return null;
  }
}

function isStoredMessage(value: unknown): value is AdvisorChatMessage {
  if (typeof value !== 'object' || value === null) return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === 'string' &&
    (item.role === 'user' || item.role === 'assistant') &&
    typeof item.content === 'string'
  );
}

/** Đọc phiên chat đã lưu; dữ liệu hỏng/không có ➜ null (không bao giờ ném lỗi). */
export function loadAdvisorSession(storage: StorageLike | null = getDefaultStorage()): AdvisorStoredSession | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(ADVISOR_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return null;
    const data = parsed as Record<string, unknown>;
    if (!Array.isArray(data.messages)) return null;

    const slots =
      typeof data.slots === 'object' && data.slots !== null && !Array.isArray(data.slots)
        ? ({ ...DEFAULT_ADVISOR_SLOTS, ...(data.slots as Partial<AdvisorSlots>) } as AdvisorSlots)
        : { ...DEFAULT_ADVISOR_SLOTS };

    return {
      sessionId: typeof data.sessionId === 'string' ? data.sessionId : undefined,
      slots,
      messages: data.messages.filter(isStoredMessage).slice(-ADVISOR_STORED_MESSAGES_MAX),
      lastCardIds: Array.isArray(data.lastCardIds)
        ? data.lastCardIds.filter((id): id is string => typeof id === 'string')
        : []
    };
  } catch {
    return null;
  }
}

/** Lưu phiên chat; sessionStorage đầy/bị chặn ➜ bỏ qua êm. */
export function saveAdvisorSession(
  session: AdvisorStoredSession,
  storage: StorageLike | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(
      ADVISOR_STORAGE_KEY,
      JSON.stringify({ ...session, messages: session.messages.slice(-ADVISOR_STORED_MESSAGES_MAX) })
    );
  } catch {
    // bỏ qua
  }
}

export function clearAdvisorSession(storage: StorageLike | null = getDefaultStorage()): void {
  try {
    storage?.removeItem(ADVISOR_STORAGE_KEY);
  } catch {
    // bỏ qua
  }
}

/** Enter gửi, Shift+Enter xuống dòng, đang gõ tiếng Việt bằng bộ gõ (IME) thì không gửi. */
export function shouldSubmitOnKey(event: { key: string; shiftKey: boolean; isComposing?: boolean }): boolean {
  return event.key === 'Enter' && !event.shiftKey && !event.isComposing;
}

export const ADVISOR_GENERIC_ERROR = 'Trợ lý đang bận một chút, bạn thử lại sau ít phút nhé.';

/** Biến lỗi gọi API thành câu thân thiện (không lộ chi tiết kỹ thuật). */
export function toFriendlyAdvisorError(error: unknown): string {
  const status =
    typeof error === 'object' && error !== null && 'response' in error
      ? (error as { response?: { status?: number } }).response?.status
      : undefined;
  if (status === 429) return 'Bạn gửi hơi nhanh, vui lòng đợi một chút rồi thử lại nhé.';
  if (status === 400) return 'Tin nhắn chưa hợp lệ, bạn kiểm tra lại giúp mình nhé (tối đa 500 ký tự).';
  if (typeof status !== 'number') return 'Không kết nối được tới máy chủ, bạn kiểm tra mạng rồi thử lại nhé.';
  return ADVISOR_GENERIC_ERROR;
}

let messageCounter = 0;
export function createAdvisorMessageId(prefix: string = 'msg'): string {
  messageCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${messageCounter}`;
}

// ---------------------------------------------------------------------------
// Thẻ gợi ý [FE-ADV-03]
// ---------------------------------------------------------------------------

export function courseTypeLabel(courseType: AdvisorCourseCard['course_type']): string {
  if (courseType === 'online') return 'Online live';
  if (courseType === 'video') return 'Video';
  return 'Offline';
}

/** Chỉ khóa online mới có giới hạn chỗ; offline/video không hiện "Hết chỗ". */
export function isCourseFull(card: Pick<AdvisorCourseCard, 'course_type' | 'has_seats'>): boolean {
  return card.course_type === 'online' && !card.has_seats;
}

/** Nhãn giá: ưu tiên tính từ price (0 ➜ Miễn phí) thay vì tin nhãn chữ. */
export function coursePriceLabel(card: Pick<AdvisorCourseCard, 'price' | 'is_free'>): string {
  return card.is_free ? 'Miễn phí' : formatVndPrice(card.price);
}

export function formatRating(rating: number | null | undefined): string | null {
  if (typeof rating !== 'number' || !Number.isFinite(rating) || rating <= 0) return null;
  return rating.toFixed(1);
}

/** Chỉ cho phép đường dẫn nội bộ của ứng dụng (chặn //host, javascript:, http...). */
export function safeInternalPath(url: string): string {
  return /^\/(?!\/)/.test(url) ? url : '/';
}
