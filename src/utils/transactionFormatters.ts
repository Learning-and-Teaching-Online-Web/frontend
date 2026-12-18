const TRANSACTION_ENUM_LABELS: Readonly<Record<string, string>> = {
  TUTOR_FAULT: 'Lỗi từ phía Gia sư',
  STUDENT_FAULT: 'Lỗi từ phía Học viên',
};

/**
 * Chuẩn hóa mô tả giao dịch sang tiếng Việt thân thiện với người dùng
 * (chuyển đổi các mã enum hệ thống cũ như TUTOR_FAULT / STUDENT_FAULT).
 */
export function formatTransactionDescription(description?: string | null): string {
  if (!description) return '';
  return description.replace(/\b(TUTOR_FAULT|STUDENT_FAULT)\b/g, (match) => {
    return TRANSACTION_ENUM_LABELS[match] ?? match;
  });
}
