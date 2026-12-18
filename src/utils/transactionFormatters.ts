const TRANSACTION_ENUM_LABELS: Readonly<Record<string, string>> = {
  TUTOR_FAULT: 'Lỗi từ phía Gia sư',
  STUDENT_FAULT: 'Lỗi từ phía Học viên',
};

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
    .replace(/\s*\((Mock|Dev)\)/gi, '');
}
