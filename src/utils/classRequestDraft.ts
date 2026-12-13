import type { AdvisorSlots } from '../types/advisor.types';

/**
 * Bản nháp yêu cầu mở lớp do chatbox soạn [FE-ADV-05].
 * Chỉ chứa thứ người dùng đã nói; thông tin liên hệ (tên, SĐT, địa chỉ chi tiết) để người dùng tự điền.
 * Bot KHÔNG tự gửi: người dùng kiểm tra rồi bấm gửi trên form.
 */
export interface ClassRequestDraft {
  grade_level?: string;
  subject_name?: string;
  sessions_per_week?: number;
  district?: string;
  province?: string;
  desired_price?: number;
  academic_level?: string;
  selected_tutor_code?: string;
}

/** Các trường form được điền sẵn (chỉ có trường nào hợp lệ). */
export interface ClassRequestPrefill {
  grade_level?: string;
  subject_name?: string;
  sessions_per_week?: number;
  district?: string;
  province?: string;
  /** Đã định dạng kiểu Việt Nam (vd 1.200.000) để gán thẳng vào ô nhập. */
  desired_price?: string;
  academic_level?: string;
  selected_tutor_code?: string;
}

export const REQUEST_FORM_PROVINCES = [
  'Hồ Chí Minh',
  'Hà Nội',
  'Đà Nẵng',
  'Cần Thơ',
  'Bình Dương',
  'Đồng Nai',
  'Khác'
] as const;

const PROVINCE_ALIASES: Record<string, (typeof REQUEST_FORM_PROVINCES)[number]> = {
  'ho chi minh': 'Hồ Chí Minh',
  'tp hcm': 'Hồ Chí Minh',
  'tphcm': 'Hồ Chí Minh',
  'hcm': 'Hồ Chí Minh',
  'sai gon': 'Hồ Chí Minh',
  'ha noi': 'Hà Nội',
  'hn': 'Hà Nội',
  'da nang': 'Đà Nẵng',
  'can tho': 'Cần Thơ',
  'binh duong': 'Bình Dương',
  'dong nai': 'Đồng Nai'
};

const MAX_TEXT_LENGTH = 100;

export function foldVietnamese(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function cleanText(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const text = value.replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT_LENGTH);
  return text || undefined;
}

/** 'grade_9' / 'Lớp 9' / 9 ➜ 'Lớp 9' (tên khối như bảng grades); không nhận ra ➜ undefined. */
export function normalizeGradeName(value: unknown): string | undefined {
  const raw = typeof value === 'number' ? String(value) : typeof value === 'string' ? value : '';
  const match = foldVietnamese(raw).match(/(?:grade|lop)?\s*(\d{1,2})$/);
  if (!match) return undefined;
  const grade = Number(match[1]);
  return grade >= 1 && grade <= 12 ? `Lớp ${grade}` : undefined;
}

export function normalizeProvince(value: unknown): string | undefined {
  const text = cleanText(value);
  if (!text) return undefined;
  const folded = foldVietnamese(text).replace(/^(thanh pho|tp|tinh)\s+/, '');
  const known = REQUEST_FORM_PROVINCES.find((province) => foldVietnamese(province) === folded);
  return known ?? PROVINCE_ALIASES[folded] ?? 'Khác';
}

function toPositiveInteger(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.round(value) : undefined;
}

/**
 * Ánh xạ bản nháp ➜ giá trị điền sẵn cho form. Bỏ qua trường lạ/sai kiểu, không bao giờ ném lỗi.
 * Số buổi/tuần chỉ nhận 2–5 (khớp quy định form).
 */
export function mapDraftToFormData(draft: unknown): ClassRequestPrefill {
  if (typeof draft !== 'object' || draft === null || Array.isArray(draft)) return {};
  const source = draft as Record<string, unknown>;
  const result: ClassRequestPrefill = {};

  const grade = normalizeGradeName(source.grade_level);
  if (grade) result.grade_level = grade;

  const subject = cleanText(source.subject_name);
  if (subject) result.subject_name = subject;

  const sessions = toPositiveInteger(source.sessions_per_week);
  if (sessions !== undefined && sessions >= 2 && sessions <= 5) result.sessions_per_week = sessions;

  const district = cleanText(source.district);
  if (district) result.district = district;

  const province = normalizeProvince(source.province);
  if (province) result.province = province;

  const price = toPositiveInteger(source.desired_price);
  if (price !== undefined) result.desired_price = price.toLocaleString('vi-VN');

  const level = cleanText(source.academic_level);
  if (level) result.academic_level = level;

  const tutorCode = cleanText(source.selected_tutor_code);
  if (tutorCode) result.selected_tutor_code = tutorCode;

  return result;
}

/** Đọc bản nháp từ location.state của react-router; không có/sai dạng ➜ null. */
export function readDraftFromLocationState(state: unknown): ClassRequestDraft | null {
  if (typeof state !== 'object' || state === null) return null;
  const draft = (state as { classRequestDraft?: unknown }).classRequestDraft;
  if (typeof draft !== 'object' || draft === null || Array.isArray(draft)) return null;
  return Object.keys(mapDraftToFormData(draft)).length > 0 ? (draft as ClassRequestDraft) : null;
}

/** Dựng bản nháp từ các thông tin (slots) bot đã hiểu được trong cuộc trò chuyện. */
export function buildDraftFromSlots(slots: Partial<AdvisorSlots>): ClassRequestDraft {
  const draft: ClassRequestDraft = {};
  if (slots.grade_level) draft.grade_level = slots.grade_level;
  if (slots.subject) draft.subject_name = slots.subject;
  if (typeof slots.sessions_per_week === 'number') draft.sessions_per_week = slots.sessions_per_week;
  if (slots.district) draft.district = slots.district;
  if (slots.province) draft.province = slots.province;
  if (typeof slots.max_price === 'number' && slots.max_price > 0) draft.desired_price = slots.max_price;
  if (slots.level) draft.academic_level = slots.level;
  return draft;
}

/** Tìm môn trong danh sách của hệ thống (không phân biệt hoa thường/dấu); không có ➜ undefined. */
export function matchSubject(subjectList: readonly string[], subject: string): string | undefined {
  const target = foldVietnamese(subject);
  return subjectList.find((item) => foldVietnamese(item) === target);
}

export interface LoggedInUserProfilePrefill {
  student_name?: string;
  phone?: string;
  email?: string;
  address_detail?: string;
}

/**
 * Trích xuất thông tin cơ bản của người dùng đã đăng nhập từ payload `/auth/profile`
 * để điền sẵn vào form Tìm gia sư mà không ghi đè dữ liệu người dùng đã nhập.
 */
export function extractUserProfilePrefill(
  profile: unknown,
  fallbackName?: string | null
): LoggedInUserProfilePrefill {
  const result: LoggedInUserProfilePrefill = {};
  const record =
    typeof profile === 'object' && profile !== null && !Array.isArray(profile)
      ? (profile as Record<string, unknown>)
      : {};

  const studentName =
    cleanText(record.full_name) ??
    cleanText(record.fullName) ??
    cleanText(record.name) ??
    cleanText(fallbackName);
  if (studentName) result.student_name = studentName;

  const phone = cleanText(record.phone);
  if (phone) result.phone = phone;

  const email = cleanText(record.email);
  if (email) result.email = email;

  const address =
    cleanText(record.address_detail) ??
    cleanText(record.address) ??
    cleanText((record.metadata as Record<string, unknown> | undefined)?.address);
  if (address) result.address_detail = address;

  return result;
}
