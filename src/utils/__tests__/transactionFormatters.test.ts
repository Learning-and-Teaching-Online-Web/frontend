import { describe, expect, it } from 'vitest';
import { formatTransactionDescription } from '../transactionFormatters';

describe('formatTransactionDescription', () => {
  it('chuyển đổi TUTOR_FAULT và STUDENT_FAULT sang tiếng Việt rõ ràng', () => {
    expect(
      formatTransactionDescription(
        'Hoàn phí nhận lớp Offline (Mã lớp gốc: 83505) - Lý do: TUTOR_FAULT'
      )
    ).toBe('Hoàn phí nhận lớp Offline (Mã lớp gốc: 83505) - Lý do: Lỗi từ phía Gia sư');

    expect(
      formatTransactionDescription(
        'Hoàn tiền hủy lớp Offline (Mã lớp gốc: 83505) - Lý do: STUDENT_FAULT'
      )
    ).toBe('Hoàn tiền hủy lớp Offline (Mã lớp gốc: 83505) - Lý do: Lỗi từ phía Học viên');
  });

  it('giữ nguyên mô tả bình thường và trả chuỗi rỗng khi null/undefined', () => {
    expect(formatTransactionDescription('Nạp tiền vào ví học viên qua ZaloPay')).toBe(
      'Nạp tiền vào ví học viên qua ZaloPay'
    );
    expect(formatTransactionDescription(null)).toBe('');
    expect(formatTransactionDescription(undefined)).toBe('');
  });
});
