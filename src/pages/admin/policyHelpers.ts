import type {
  NumericPolicyFieldKey,
  PolicyConstraintMeta,
  PolicyConstraintsMap,
  PolicyFaqItem,
  PolicySectionItem,
  PolicySettingKey,
  PolicySettingsConfig,
} from '../../types/policy.types';

export type PolicyTabKey = 'params' | 'content';
export type PolicyGroupKey = 'online_video' | 'offline_escrow' | 'attendance';
export type PolicySectionRouteGroup = 'all' | 'terms' | 'privacy' | 'policies';

export const DEFAULT_POLICY_SETTINGS: PolicySettingsConfig = {
  platform_fee_percent: 10,
  commission_rate_percent: 35,
  student_commission_percent: 15,
  escrow_payment_deadline_hours: 48,
  refund_window_days: 7,
  student_fault_penalty_percent: 20,
  tutor_fault_penalty_percent: 20,
  attendance_late_grace_minutes: 15,
  allow_online_video_refund: false,
};

export const DEFAULT_POLICY_CONSTRAINTS: PolicyConstraintsMap = {
  platform_fee_percent: {
    kind: 'number',
    min: 0,
    max: 50,
    label: 'Phí nền tảng khóa Online/Video (%)',
  },
  commission_rate_percent: {
    kind: 'number',
    min: 0,
    max: 80,
    label: 'Phí nhận lớp Offline của gia sư (%)',
  },
  student_commission_percent: {
    kind: 'number',
    min: 0,
    max: 50,
    label: 'Hoa hồng lớp Offline từ học viên (%)',
  },
  escrow_payment_deadline_hours: {
    kind: 'number',
    min: 1,
    max: 168,
    label: 'Thời hạn nộp tiền giữ chỗ ký quỹ (giờ)',
  },
  refund_window_days: {
    kind: 'number',
    min: 1,
    max: 30,
    label: 'Thời hạn gửi yêu cầu hoàn tiền (ngày)',
  },
  student_fault_penalty_percent: {
    kind: 'number',
    min: 0,
    max: 100,
    label: 'Mức phạt khi lỗi thuộc học viên (%)',
  },
  tutor_fault_penalty_percent: {
    kind: 'number',
    min: 0,
    max: 100,
    label: 'Mức phạt khi lỗi thuộc gia sư (%)',
  },
  attendance_late_grace_minutes: {
    kind: 'number',
    min: 1,
    max: 60,
    label: 'Ngưỡng vào trễ điểm danh (phút)',
  },
  allow_online_video_refund: {
    kind: 'boolean',
    label: 'Cho phép hoàn tiền khóa Online/Video',
  },
};

export interface PolicyFieldDescriptor {
  key: PolicySettingKey;
  group: PolicyGroupKey;
  unit: string;
  description: string;
  integerOnly?: boolean;
}

export const POLICY_FIELD_DESCRIPTORS: PolicyFieldDescriptor[] = [
  {
    key: 'platform_fee_percent',
    group: 'online_video',
    unit: '%',
    description:
      'Tỷ lệ phần trăm phí dịch vụ nền tảng thu trên mỗi giao dịch khóa Online/Video. Phần còn lại chuyển tự động vào ví gia sư.',
  },
  {
    key: 'allow_online_video_refund',
    group: 'online_video',
    unit: 'Bật / Tắt',
    description:
      'Cho phép hoặc tắt chính sách xem xét hoàn tiền sau khi học viên đã thanh toán khóa học Online hoặc Video.',
  },
  {
    key: 'commission_rate_percent',
    group: 'offline_escrow',
    unit: '%',
    description:
      'Tỷ lệ phần trăm phí nhận lớp Offline gia sư cần nộp ký quỹ tính trên học phí tháng đầu tiên.',
  },
  {
    key: 'student_commission_percent',
    group: 'offline_escrow',
    unit: '%',
    description:
      'Tỷ lệ phần trăm học phí tháng đầu nền tảng giữ lại làm hoa hồng khi hết thời hạn bảo hộ mà không có khiếu nại. Phần còn lại tự động hoàn về ví học viên.',
  },
  {
    key: 'escrow_payment_deadline_hours',
    group: 'offline_escrow',
    unit: 'giờ',
    integerOnly: true,
    description:
      'Số giờ tối đa sau khi Admin giao lớp để học viên và gia sư hoàn tất nộp tiền giữ chỗ (escrow).',
  },
  {
    key: 'refund_window_days',
    group: 'offline_escrow',
    unit: 'ngày',
    integerOnly: true,
    description:
      'Số ngày kể từ thời điểm giao lớp Offline cho phép học viên hoặc gia sư gửi yêu cầu hủy lớp/hoàn tiền.',
  },
  {
    key: 'student_fault_penalty_percent',
    group: 'offline_escrow',
    unit: '%',
    description:
      'Tỷ lệ phần trăm khấu trừ trên học phí tháng đầu khi Admin kết luận lỗi hủy lớp thuộc về học viên.',
  },
  {
    key: 'tutor_fault_penalty_percent',
    group: 'offline_escrow',
    unit: '%',
    description:
      'Tỷ lệ phần trăm khấu trừ trên phí nhận lớp khi Admin kết luận lỗi hủy lớp thuộc về gia sư.',
  },
  {
    key: 'attendance_late_grace_minutes',
    group: 'attendance',
    unit: 'phút',
    integerOnly: true,
    description:
      'Số phút ân hạn kể từ giờ bắt đầu buổi học Online để học viên vào phòng vẫn được tính đúng giờ (present).',
  },
];

export const POLICY_GROUPS: Array<{ key: PolicyGroupKey; title: string; subtitle: string }> = [
  {
    key: 'online_video',
    title: 'Khóa học Online & Video',
    subtitle: 'Tỷ lệ chia doanh thu và quy định hoàn tiền khóa học trực tuyến/tự học',
  },
  {
    key: 'offline_escrow',
    title: 'Lớp Offline, Ký quỹ (Escrow) & Hoàn tiền',
    subtitle: 'Phí nhận lớp, hạn nộp tiền giữ chỗ, thời hạn khiếu nại và mức khấu trừ theo bên có lỗi',
  },
  {
    key: 'attendance',
    title: 'Điểm danh lớp học Online',
    subtitle: 'Ngưỡng thời gian phân loại có mặt (present) và đi trễ (late)',
  },
];

export const NUMERIC_POLICY_KEYS: NumericPolicyFieldKey[] = [
  'platform_fee_percent',
  'commission_rate_percent',
  'student_commission_percent',
  'escrow_payment_deadline_hours',
  'refund_window_days',
  'student_fault_penalty_percent',
  'tutor_fault_penalty_percent',
  'attendance_late_grace_minutes',
];

export interface PolicyValidationResult {
  isValid: boolean;
  errors: Partial<Record<PolicySettingKey, string>>;
  errorMessages: string[];
}

export function validatePolicySettings(
  settings: PolicySettingsConfig,
  constraints: PolicyConstraintsMap = DEFAULT_POLICY_CONSTRAINTS,
): PolicyValidationResult {
  const errors: Partial<Record<PolicySettingKey, string>> = {};
  const errorMessages: string[] = [];

  for (const descriptor of POLICY_FIELD_DESCRIPTORS) {
    const key = descriptor.key;
    const constraint: PolicyConstraintMeta | undefined = constraints[key] ?? DEFAULT_POLICY_CONSTRAINTS[key];
    const value = settings[key];

    if (constraint.kind === 'boolean') {
      if (typeof value !== 'boolean') {
        const msg = `${constraint.label} phải là giá trị Bật/Tắt hợp lệ.`;
        errors[key] = msg;
        errorMessages.push(msg);
      }
      continue;
    }

    const min = constraint.min ?? 0;
    const max = constraint.max ?? 100;
    const numericValue = typeof value === 'number' ? value : Number.NaN;

    if (!Number.isFinite(numericValue)) {
      const msg = `${constraint.label} phải là một số hợp lệ.`;
      errors[key] = msg;
      errorMessages.push(msg);
      continue;
    }

    if (descriptor.integerOnly && !Number.isInteger(numericValue)) {
      const msg = `${constraint.label} phải là số nguyên (${min}–${max} ${descriptor.unit}).`;
      errors[key] = msg;
      errorMessages.push(msg);
      continue;
    }

    if (numericValue < min || numericValue > max) {
      const msg = `${constraint.label} phải nằm trong khoảng ${min}–${max} ${descriptor.unit}.`;
      errors[key] = msg;
      errorMessages.push(msg);
    }
  }

  return {
    isValid: errorMessages.length === 0,
    errors,
    errorMessages,
  };
}

export interface PolicyPreviewCalculation {
  sampleAmount: number;
  platformFeePercent: number;
  tutorSharePercent: number;
  platformFeeAmount: number;
  tutorShareAmount: number;
  allowOnlineVideoRefund: boolean;
  commissionRatePercent: number;
  offlinePlacementFeeAmount: number;
  studentCommissionPercent: number;
  studentCommissionAmount: number;
  studentDepositReturnAmount: number;
  escrowPaymentDeadlineHours: number;
  refundWindowDays: number;
  studentFaultPenaltyPercent: number;
  studentFaultPenaltyAmount: number;
  studentFaultRefundAmount: number;
  tutorFaultPenaltyPercent: number;
  tutorFaultPenaltyAmount: number;
  tutorFaultRefundToTutorAmount: number;
  attendanceLateGraceMinutes: number;
}

export function calculatePolicyPreviews(
  settings: PolicySettingsConfig,
  sampleAmount = 1_000_000,
): PolicyPreviewCalculation {
  const safeAmount = Number.isFinite(sampleAmount) && sampleAmount >= 0 ? sampleAmount : 0;

  const platformFeePercent = Number.isFinite(settings.platform_fee_percent)
    ? settings.platform_fee_percent
    : DEFAULT_POLICY_SETTINGS.platform_fee_percent;
  const tutorSharePercent = Math.round((100 - platformFeePercent) * 100) / 100;
  const platformFeeAmount = Math.round((safeAmount * platformFeePercent) / 100);
  const tutorShareAmount = safeAmount - platformFeeAmount;

  const commissionRatePercent = Number.isFinite(settings.commission_rate_percent)
    ? settings.commission_rate_percent
    : DEFAULT_POLICY_SETTINGS.commission_rate_percent;
  const offlinePlacementFeeAmount = Math.round((safeAmount * commissionRatePercent) / 100);

  const studentCommissionPercent = Number.isFinite(settings.student_commission_percent)
    ? settings.student_commission_percent
    : DEFAULT_POLICY_SETTINGS.student_commission_percent;
  const studentCommissionAmount = Math.round((safeAmount * studentCommissionPercent) / 100);
  const studentDepositReturnAmount = safeAmount - studentCommissionAmount;

  const studentFaultPenaltyPercent = Number.isFinite(settings.student_fault_penalty_percent)
    ? settings.student_fault_penalty_percent
    : DEFAULT_POLICY_SETTINGS.student_fault_penalty_percent;
  const studentFaultPenaltyAmount = Math.round((safeAmount * studentFaultPenaltyPercent) / 100);
  const studentFaultRefundAmount = safeAmount - studentFaultPenaltyAmount;

  const tutorFaultPenaltyPercent = Number.isFinite(settings.tutor_fault_penalty_percent)
    ? settings.tutor_fault_penalty_percent
    : DEFAULT_POLICY_SETTINGS.tutor_fault_penalty_percent;
  const tutorFaultPenaltyAmount = Math.round(
    (offlinePlacementFeeAmount * tutorFaultPenaltyPercent) / 100,
  );
  const tutorFaultRefundToTutorAmount = offlinePlacementFeeAmount - tutorFaultPenaltyAmount;

  return {
    sampleAmount: safeAmount,
    platformFeePercent,
    tutorSharePercent,
    platformFeeAmount,
    tutorShareAmount,
    allowOnlineVideoRefund: Boolean(settings.allow_online_video_refund),
    commissionRatePercent,
    offlinePlacementFeeAmount,
    studentCommissionPercent,
    studentCommissionAmount,
    studentDepositReturnAmount,
    escrowPaymentDeadlineHours: settings.escrow_payment_deadline_hours,
    refundWindowDays: settings.refund_window_days,
    studentFaultPenaltyPercent,
    studentFaultPenaltyAmount,
    studentFaultRefundAmount,
    tutorFaultPenaltyPercent,
    tutorFaultPenaltyAmount,
    tutorFaultRefundToTutorAmount,
    attendanceLateGraceMinutes: settings.attendance_late_grace_minutes,
  };
}

export function formatPolicyVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString('vi-VN')}đ`;
}

export const POLICY_PLACEHOLDER_TOKENS = [
  '[PLATFORM_FEE_PERCENT]',
  '[TUTOR_SHARE_PERCENT]',
  '[COMMISSION_RATE_PERCENT]',
  '[STUDENT_COMMISSION_PERCENT]',
  '[STUDENT_DEPOSIT_RETURN_PERCENT]',
  '[ESCROW_DEADLINE_HOURS]',
  '[REFUND_WINDOW_DAYS]',
  '[STUDENT_FAULT_PENALTY_PERCENT]',
  '[STUDENT_REFUND_PERCENT]',
  '[TUTOR_FAULT_PENALTY_PERCENT]',
  '[TUTOR_REFUND_PERCENT]',
  '[ONLINE_LATE_GRACE_MINUTES]',
  '[ONLINE_VIDEO_REFUND_NOTE]',
] as const;

export function resolvePolicyPlaceholders(text: string, settings: PolicySettingsConfig): string {
  const tutorShare = Math.round((100 - settings.platform_fee_percent) * 100) / 100;
  const studentRefund = Math.round((100 - settings.student_fault_penalty_percent) * 100) / 100;
  const tutorRefund = Math.round((100 - settings.tutor_fault_penalty_percent) * 100) / 100;
  const studentCommission = Number.isFinite(settings.student_commission_percent)
    ? settings.student_commission_percent
    : DEFAULT_POLICY_SETTINGS.student_commission_percent;
  const studentDepositReturn = Math.round((100 - studentCommission) * 100) / 100;
  const onlineRefundNote = settings.allow_online_video_refund
    ? 'Khóa Online và Video được hỗ trợ xem xét hoàn tiền theo quy định hiện hành trên hệ thống.'
    : 'Hiện chưa có chức năng hoàn tiền sau khi đã thanh toán khóa Online hoặc Video.';

  const replacements: Record<string, string> = {
    '[PLATFORM_FEE_PERCENT]': String(settings.platform_fee_percent),
    '[TUTOR_SHARE_PERCENT]': String(tutorShare),
    '[COMMISSION_RATE_PERCENT]': String(settings.commission_rate_percent),
    '[STUDENT_COMMISSION_PERCENT]': String(studentCommission),
    '[STUDENT_DEPOSIT_RETURN_PERCENT]': String(studentDepositReturn),
    '[ESCROW_DEADLINE_HOURS]': String(settings.escrow_payment_deadline_hours),
    '[REFUND_WINDOW_DAYS]': String(settings.refund_window_days),
    '[STUDENT_FAULT_PENALTY_PERCENT]': String(settings.student_fault_penalty_percent),
    '[STUDENT_REFUND_PERCENT]': String(studentRefund),
    '[TUTOR_FAULT_PENALTY_PERCENT]': String(settings.tutor_fault_penalty_percent),
    '[TUTOR_REFUND_PERCENT]': String(tutorRefund),
    '[ONLINE_LATE_GRACE_MINUTES]': String(settings.attendance_late_grace_minutes),
    '[ONLINE_VIDEO_REFUND_NOTE]': onlineRefundNote,
  };

  return Object.entries(replacements).reduce(
    (acc, [token, val]) => acc.split(token).join(val),
    text,
  );
}

export interface PolicyContentValidationResult {
  isValid: boolean;
  sectionErrors: Record<string, { title?: string; content?: string }>;
  faqErrors: Record<number, { question?: string; answer?: string }>;
  errorMessages: string[];
}

export function validatePolicyContent(
  sections: PolicySectionItem[],
  faqs: PolicyFaqItem[],
): PolicyContentValidationResult {
  const sectionErrors: Record<string, { title?: string; content?: string }> = {};
  const faqErrors: Record<number, { question?: string; answer?: string }> = {};
  const errorMessages: string[] = [];

  if (!Array.isArray(sections) || sections.length === 0) {
    errorMessages.push('Cần có ít nhất 1 mục điều khoản / chính sách.');
  } else {
    for (const section of sections) {
      const err: { title?: string; content?: string } = {};
      if (!section.title.trim()) {
        err.title = `Tiêu đề mục "${section.id}" không được để trống.`;
        errorMessages.push(err.title);
      }
      if (!section.content.trim()) {
        err.content = `Nội dung mục "${section.id}" không được để trống.`;
        errorMessages.push(err.content);
      }
      if (err.title || err.content) {
        sectionErrors[section.id] = err;
      }
    }
  }

  for (let i = 0; i < faqs.length; i += 1) {
    const faq = faqs[i];
    const err: { question?: string; answer?: string } = {};
    if (!faq.question.trim()) {
      err.question = `Câu hỏi FAQ #${i + 1} không được để trống.`;
      errorMessages.push(err.question);
    }
    if (!faq.answer.trim()) {
      err.answer = `Câu trả lời FAQ #${i + 1} không được để trống.`;
      errorMessages.push(err.answer);
    }
    if (err.question || err.answer) {
      faqErrors[i] = err;
    }
  }

  return {
    isValid: errorMessages.length === 0,
    sectionErrors,
    faqErrors,
    errorMessages,
  };
}

export function getSectionRouteGroup(sectionId: string): Exclude<PolicySectionRouteGroup, 'all'> {
  if (['role_restrictions', 'free_course', 'video_moderation', 'attendance'].includes(sectionId)) {
    return 'terms';
  }
  if (sectionId === 'ai_privacy') {
    return 'privacy';
  }
  return 'policies';
}

export function getSectionRouteLabel(group: Exclude<PolicySectionRouteGroup, 'all'>): string {
  if (group === 'terms') return '/terms — Điều khoản sử dụng';
  if (group === 'privacy') return '/privacy — Bảo mật & AI';
  return '/policies — Thanh toán & Hoàn tiền';
}

export const FALLBACK_POLICY_SECTIONS: PolicySectionItem[] = [
  {
    id: 'buy_online_video',
    title: 'Cách mua khóa học Online và Video',
    content:
      'Học viên thanh toán qua ví trên hệ thống. Gia sư nhận [TUTOR_SHARE_PERCENT]% học phí và nền tảng thu [PLATFORM_FEE_PERCENT]% phí dịch vụ.',
  },
  {
    id: 'wallet',
    title: 'Ví trên hệ thống',
    content:
      'Ví của học viên dùng để thanh toán khóa học Online/Video và nộp học phí tháng đầu khi học Offline với gia sư.',
  },
  {
    id: 'offline_flow',
    title: 'Quy trình học Offline với gia sư tại nhà',
    content:
      'Sau khi Admin giao lớp, hai bên có [ESCROW_DEADLINE_HOURS] giờ để nộp ký quỹ và có [REFUND_WINDOW_DAYS] ngày đầu để gửi yêu cầu hủy lớp hoặc hoàn tiền. Hết hạn mà không có khiếu nại, học viên được hoàn [STUDENT_DEPOSIT_RETURN_PERCENT]% học phí tháng đầu.',
  },
  {
    id: 'escrow_48h',
    title: 'Ký quỹ giữ chỗ khi học Offline',
    content:
      'Học viên nộp 100% học phí tháng đầu làm tiền đặt cọc và gia sư nộp [COMMISSION_RATE_PERCENT]% phí nhận lớp trong vòng [ESCROW_DEADLINE_HOURS] giờ. Nền tảng thu [STUDENT_COMMISSION_PERCENT]% từ học viên, phần còn lại được hoàn khi hết thời hạn bảo hộ.',
  },
  {
    id: 'refund_7_days',
    title: 'Hủy lớp và hoàn tiền Offline trong [REFUND_WINDOW_DAYS] ngày',
    content:
      'Trong vòng [REFUND_WINDOW_DAYS] ngày kể từ ngày giao lớp: lỗi thuộc học viên bị phạt [STUDENT_FAULT_PENALTY_PERCENT]% học phí; lỗi thuộc gia sư bị phạt [TUTOR_FAULT_PENALTY_PERCENT]% phí nhận lớp. Hết hạn mà không có khiếu nại, học viên được hoàn [STUDENT_DEPOSIT_RETURN_PERCENT]% học phí tháng đầu.',
  },
  {
    id: 'role_restrictions',
    title: 'Ai được mua khóa học',
    content:
      'Chỉ tài khoản học viên mới đăng ký và thanh toán khóa học hoặc nộp học phí lớp Offline.',
  },
  {
    id: 'free_course',
    title: 'Khóa học miễn phí',
    content: 'Khóa học 0đ không cần nạp ví nhưng học viên vẫn cần đăng nhập để theo dõi tiến độ.',
  },
  {
    id: 'video_moderation',
    title: 'Kiểm duyệt bài giảng Video và bảo vệ video_url',
    content:
      'Khóa Video phải ở trạng thái published và có ít nhất 1 bài giảng được Admin duyệt trước khi mở bán.',
  },
  {
    id: 'attendance',
    title: 'Quy định điểm danh lớp học Online',
    content:
      'Vào lớp đúng giờ hoặc trong [ONLINE_LATE_GRACE_MINUTES] phút đầu tính có mặt (present); quá [ONLINE_LATE_GRACE_MINUTES] phút tính đi trễ (late).',
  },
  {
    id: 'ai_privacy',
    title: 'Bảo mật và nguyên tắc hoạt động của Chatbox AI Gemini',
    content:
      'Trợ lý AI tư vấn chỉ sử dụng dữ liệu khóa học và quy định thật qua grounding guard, không thu thập mật khẩu hay thông tin thẻ ngân hàng.',
  },
  {
    id: 'copyright_payout',
    title: 'Bản quyền bài giảng và thanh toán cho gia sư (Payout)',
    content:
      'Nghiêm cấm sao chép trái phép nội dung bài giảng. Gia sư nhận [TUTOR_SHARE_PERCENT]% học phí khóa Online/Video (nền tảng thu [PLATFORM_FEE_PERCENT]%).',
  },
];

export const FALLBACK_POLICY_FAQS: PolicyFaqItem[] = [
  {
    id: 'faq-1',
    question: 'Nền tảng thu phí bao nhiêu cho khóa học Online và Video?',
    answer:
      'Khi học viên thanh toán khóa Online hoặc Video, gia sư nhận [TUTOR_SHARE_PERCENT]% học phí vào ví và nền tảng thu [PLATFORM_FEE_PERCENT]% phí dịch vụ.',
  },
  {
    id: 'faq-2',
    question: 'Phí nhận lớp Offline của gia sư là bao nhiêu?',
    answer:
      'Gia sư nộp phí nhận lớp bằng [COMMISSION_RATE_PERCENT]% học phí tháng đầu khi tham gia ký quỹ (escrow) cho lớp Offline.',
  },
  {
    id: 'faq-3',
    question: 'Thời hạn nộp tiền giữ chỗ (ký quỹ) lớp Offline là bao lâu?',
    answer:
      'Sau khi Admin giao lớp, học viên và gia sư có [ESCROW_DEADLINE_HOURS] giờ để hoàn tất nộp tiền giữ chỗ qua ví.',
  },
  {
    id: 'faq-4',
    question: 'Học viên hoặc gia sư được yêu cầu hủy lớp/hoàn tiền Offline trong bao lâu?',
    answer:
      'Trong vòng [REFUND_WINDOW_DAYS] ngày kể từ khi lớp được giao, hai bên có thể gửi yêu cầu hủy lớp và hoàn tiền. Lỗi thuộc học viên bị phạt [STUDENT_FAULT_PENALTY_PERCENT]% học phí; lỗi thuộc gia sư bị phạt [TUTOR_FAULT_PENALTY_PERCENT]% phí nhận lớp. Hết hạn mà không có khiếu nại, học viên được hoàn [STUDENT_DEPOSIT_RETURN_PERCENT]% học phí tháng đầu.',
  },
  {
    id: 'faq-5',
    question: 'Vào lớp Online trễ bao nhiêu phút thì bị tính đi trễ (late)?',
    answer:
      'Học viên vào phòng học trong vòng [ONLINE_LATE_GRACE_MINUTES] phút đầu tính là có mặt (present); quá [ONLINE_LATE_GRACE_MINUTES] phút sẽ tính đi trễ (late).',
  },
];

