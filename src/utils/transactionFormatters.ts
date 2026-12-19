import type { TransactionCategory, TransactionDirection } from '../types/payment.types';

const TRANSACTION_ENUM_LABELS: Readonly<Record<string, string>> = {
  TUTOR_FAULT: 'Lỗi từ phía Gia sư',
  STUDENT_FAULT: 'Lỗi từ phía Học viên',
};

export interface TransactionClassifierInput {
  category?: TransactionCategory | null;
  direction?: TransactionDirection | null;
  type?: 'deposit' | 'expense' | 'earning' | 'withdrawal';
  status?: string | null;
  payment_method?: string | null;
  description?: string | null;
  booking_id?: string | null;
  userRole?: string | null;
}

export interface ResolvedTransactionMeta {
  category: TransactionCategory;
  direction: TransactionDirection;
  isExpense: boolean;
  shortLabel: string;
  detailLabel: string;
  color: string;
  bg: string;
  border: string;
  modalType: 'deposit' | 'expense' | 'earning' | 'withdrawal';
}

const CATEGORY_META: Readonly<
  Record<TransactionCategory, Omit<ResolvedTransactionMeta, 'category' | 'direction' | 'isExpense'>>
> = {
  wallet_deposit: {
    shortLabel: 'Nạp tiền',
    detailLabel: 'Nạp tiền vào ví',
    color: '#047857',
    bg: '#ecfdf5',
    border: '#a7f3d0',
    modalType: 'deposit',
  },
  withdrawal: {
    shortLabel: 'Rút tiền',
    detailLabel: 'Rút tiền về ngân hàng',
    color: '#b45309',
    bg: '#fffbeb',
    border: '#fde68a',
    modalType: 'withdrawal',
  },
  course_payment: {
    shortLabel: 'Thanh toán',
    detailLabel: 'Thanh toán học phí',
    color: '#4338ca',
    bg: '#eef2ff',
    border: '#c7d2fe',
    modalType: 'expense',
  },
  course_earning: {
    shortLabel: 'Thu nhập',
    detailLabel: 'Thu nhập giảng dạy',
    color: '#059669',
    bg: '#ecfdf5',
    border: '#a7f3d0',
    modalType: 'earning',
  },
  offline_tuition: {
    shortLabel: 'Học phí Offline',
    detailLabel: 'Đóng học phí giữ chỗ Offline',
    color: '#4338ca',
    bg: '#eef2ff',
    border: '#c7d2fe',
    modalType: 'expense',
  },
  offline_fee: {
    shortLabel: 'Phí nhận lớp',
    detailLabel: 'Phí nhận lớp Offline',
    color: '#dc2626',
    bg: '#fef2f2',
    border: '#fecaca',
    modalType: 'expense',
  },
  refund: {
    shortLabel: 'Hoàn tiền',
    detailLabel: 'Hoàn tiền vào ví',
    color: '#2563eb',
    bg: '#eff6ff',
    border: '#bfdbfe',
    modalType: 'deposit',
  },
  clawback: {
    shortLabel: 'Thu hồi học phí',
    detailLabel: 'Thu hồi học phí khóa học',
    color: '#dc2626',
    bg: '#fef2f2',
    border: '#fecaca',
    modalType: 'expense',
  },
};

const DEFAULT_DIRECTION_BY_CATEGORY: Readonly<Record<TransactionCategory, TransactionDirection>> = {
  wallet_deposit: 'credit',
  withdrawal: 'debit',
  course_payment: 'debit',
  course_earning: 'credit',
  offline_tuition: 'debit',
  offline_fee: 'debit',
  refund: 'credit',
  clawback: 'debit',
};

function inferCategoryFallback(input: TransactionClassifierInput): TransactionCategory {
  const desc = (input.description || '').trim().toLowerCase();
  const status = (input.status || '').toLowerCase();
  const method = (input.payment_method || '').toLowerCase();
  const role = (input.userRole || '').toLowerCase();

  if (input.type === 'withdrawal' || desc.startsWith('rút tiền')) {
    return 'withdrawal';
  }
  if (desc.startsWith('thu hồi')) {
    return 'clawback';
  }
  if (
    status === 'refunded' ||
    desc.startsWith('hoàn tiền') ||
    desc.startsWith('hoàn phí') ||
    desc.startsWith('hoàn lại')
  ) {
    return 'refund';
  }
  if (desc.startsWith('nạp tiền')) {
    return 'wallet_deposit';
  }
  if (desc.startsWith('phí nhận lớp')) {
    return 'offline_fee';
  }
  if (desc.startsWith('học phí tháng đầu')) {
    return 'offline_tuition';
  }
  if (
    desc.startsWith('nhận học phí') ||
    desc.startsWith('học phí nhận') ||
    desc.startsWith('thu nhập')
  ) {
    return 'course_earning';
  }
  if (desc.startsWith('thanh toán')) {
    return 'course_payment';
  }
  if (input.booking_id) {
    return role === 'tutor' || input.type === 'earning' ? 'course_earning' : 'course_payment';
  }
  if (input.type === 'expense') {
    return role === 'tutor' ? 'offline_fee' : 'course_payment';
  }
  if (method === 'zalopay' || method === 'mock') {
    return 'wallet_deposit';
  }
  return role === 'tutor' || input.type === 'earning' ? 'course_earning' : 'wallet_deposit';
}

/**
 * Trả về metadata hiển thị thống nhất cho giao dịch ở Ví Học viên, Ví Gia sư, Admin và Modal chi tiết.
 * Ưu tiên đọc trực tiếp cột `category` & `direction` từ Database (chính xác 100%).
 */
export function resolveTransactionMeta(input: TransactionClassifierInput): ResolvedTransactionMeta {
  const category =
    input.category && input.category in CATEGORY_META
      ? input.category
      : inferCategoryFallback(input);

  const direction =
    input.direction === 'credit' || input.direction === 'debit'
      ? input.direction
      : DEFAULT_DIRECTION_BY_CATEGORY[category];

  const meta = CATEGORY_META[category];
  return {
    category,
    direction,
    isExpense: direction === 'debit',
    ...meta,
  };
}

/**
 * Chuẩn hóa mô tả giao dịch sang tiếng Việt thân thiện với người dùng
 * (chuyển đổi các mã enum hệ thống cũ như TUTOR_FAULT / STUDENT_FAULT
 * và loại bỏ từ "giả lập" / "thủ công" từ các giao dịch nạp ví cũ).
 */
export function formatTransactionDescription(description?: string | null): string {
  if (!description) return '';
  return description
    .replace(/\b(TUTOR_FAULT|STUDENT_FAULT)\b/g, (match) => {
      return TRANSACTION_ENUM_LABELS[match] ?? match;
    })
    .replace(/Nạp tiền giả lập vào ví học viên/gi, 'Nạp tiền vào ví học viên')
    .replace(/Nạp tiền giả lập/gi, 'Nạp tiền vào ví')
    .replace(/Nạp tiền thủ công vào ví/gi, 'Nạp tiền vào ví')
    .replace(/\s*\((Mock|Dev|tự động quét bù)\)/gi, '')
    .trim();
}
