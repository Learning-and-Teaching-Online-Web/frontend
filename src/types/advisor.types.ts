/**
 * Type của Chatbox AI tư vấn khóa học [FE-ADV-01].
 * Khớp với backend/src/types/advisor.types.ts (response của POST /ai/advisor/chat).
 */

export type LearningMode = 'online' | 'video' | 'offline' | 'any';

export type AdvisorGradeLevel =
  | 'grade_1'
  | 'grade_2'
  | 'grade_3'
  | 'grade_4'
  | 'grade_5'
  | 'grade_6'
  | 'grade_7'
  | 'grade_8'
  | 'grade_9'
  | 'grade_10'
  | 'grade_11'
  | 'grade_12';

/** Các "ô thông tin" bot đã hiểu về nhu cầu của người dùng. */
export interface AdvisorSlots {
  learning_mode: LearningMode;
  subject?: string;
  grade_level?: AdvisorGradeLevel;
  level?: string;
  /** Đơn vị VND. */
  min_price?: number;
  /** Đơn vị VND. */
  max_price?: number;
  goal?: string;
  sessions_per_week?: number;
  district?: string;
  province?: string;
}

export type AdvisorChatRole = 'user' | 'assistant';

export interface AdvisorHistoryMessage {
  role: AdvisorChatRole;
  content: string;
}

export type AdvisorCourseType = 'online' | 'offline' | 'video';

export interface AdvisorCourseCard {
  kind: 'course';
  course_id: string;
  title: string;
  course_type: AdvisorCourseType;
  price: number;
  is_free: boolean;
  price_label: string;
  tutor_name: string;
  rating: number | null;
  has_seats: boolean;
  url: string;
}

export interface AdvisorTutorCard {
  kind: 'tutor';
  tutor_id: string;
  full_name: string;
  avatar_url: string | null;
  university: string | null;
  major: string | null;
  rating: number | null;
  url: string;
}

export type AdvisorActionType = 'login' | 'open_wallet' | 'open_request_form';

export interface AdvisorActionCard {
  kind: 'action';
  action: AdvisorActionType;
  label: string;
  url: string;
}

export type AdvisorCard = AdvisorCourseCard | AdvisorTutorCard | AdvisorActionCard;

export interface AdvisorQuickReply {
  label: string;
  /** Nội dung gửi đi khi người dùng bấm nút. */
  message: string;
}

export type AdvisorConfidenceLevel = 'HIGH' | 'MEDIUM' | 'LOW';

export interface AdvisorChatRequest {
  message: string;
  history?: AdvisorHistoryMessage[];
  slots?: Partial<AdvisorSlots>;
  lastCardIds?: string[];
  sessionId?: string;
}

export interface AdvisorChatResponse {
  reply: string;
  cards: AdvisorCard[];
  quick_replies: AdvisorQuickReply[];
  slots: AdvisorSlots;
  confidence: AdvisorConfidenceLevel;
  sessionId: string;
  /** true khi AI lỗi và bot dùng câu trả lời mẫu. */
  fallback_used?: boolean;
  /** Chế độ hạ cấp của truy hồi (chỉ tìm theo ký tự khi embedding lỗi). */
  degraded?: 'lexical_only';
}

/** Một tin nhắn hiển thị trong cửa sổ chat (kèm thẻ/nút trả lời nhanh nếu là tin của bot). */
export interface AdvisorChatMessage {
  id: string;
  role: AdvisorChatRole;
  content: string;
  cards?: AdvisorCard[];
  quickReplies?: AdvisorQuickReply[];
  /** true nếu đây là tin báo lỗi do giao diện tự sinh, không gửi lại cho backend làm lịch sử. */
  isError?: boolean;
  /** Mức tự tin của bot ở lượt này; LOW ➜ ẩn thẻ, nổi bật câu hỏi làm rõ. */
  confidence?: AdvisorConfidenceLevel;
  /** true khi bot đang ở chế độ tìm kiếm cơ bản (AI lỗi hoặc chỉ tìm theo ký tự). */
  basicMode?: boolean;
}
