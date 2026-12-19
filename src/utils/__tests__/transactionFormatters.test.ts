import { describe, expect, it } from 'vitest';
import {
  formatTransactionDescription,
  resolveTransactionMeta,
} from '../transactionFormatters';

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

  it('chuẩn hóa các mô tả nạp tiền giả lập/thủ công cũ và bỏ log nội bộ (tự động quét bù)', () => {
    expect(formatTransactionDescription('Nạp tiền giả lập vào ví học viên')).toBe(
      'Nạp tiền vào ví học viên'
    );
    expect(formatTransactionDescription('Nạp tiền giả lập (Mock)')).toBe('Nạp tiền vào ví');
    expect(formatTransactionDescription('Nạp tiền thủ công vào ví (Dev)')).toBe('Nạp tiền vào ví');
    expect(
      formatTransactionDescription(
        'Hoàn tiền 100% học phí tháng đầu escrow MS:89513 do Gia sư từ chối/hủy nhận lớp (tự động quét bù)'
      )
    ).toBe('Hoàn tiền 100% học phí tháng đầu escrow MS:89513 do Gia sư từ chối/hủy nhận lớp');
  });

  it('giữ nguyên mô tả bình thường và trả chuỗi rỗng khi null/undefined', () => {
    expect(formatTransactionDescription('Nạp tiền vào ví học viên qua ZaloPay')).toBe(
      'Nạp tiền vào ví học viên qua ZaloPay'
    );
    expect(formatTransactionDescription(null)).toBe('');
    expect(formatTransactionDescription(undefined)).toBe('');
  });
});

describe('resolveTransactionMeta', () => {
  it('ưu tiên tuyệt đối cột category và direction từ Database', () => {
    const earning = resolveTransactionMeta({
      category: 'course_earning',
      direction: 'credit',
      description: 'Nhận học phí khóa học: Kế toán Khấu trừ & Hoàn tiền (đã khấu trừ 10% phí nền tảng)',
    });
    expect(earning.isExpense).toBe(false);
    expect(earning.shortLabel).toBe('Thu nhập');
    expect(earning.detailLabel).toBe('Thu nhập giảng dạy');

    const clawback = resolveTransactionMeta({
      category: 'clawback',
      direction: 'debit',
      description: 'Thu hồi tiền khóa học: Toán 12 (hoàn cho học viên)',
    });
    expect(clawback.isExpense).toBe(true);
    expect(clawback.shortLabel).toBe('Thu hồi học phí');
  });

  it('fallback an toàn theo tiền tố đầu câu cho dữ liệu chưa có category', () => {
    // 1. Thu nhập khóa học gia sư có cụm "(đã khấu trừ ...%)" không bao giờ bị nhận nhầm là Phí nhận lớp
    const legacyTutorEarning = resolveTransactionMeta({
      description: 'Nhận học phí khóa học: Toán 12 (đã khấu trừ 20% phí nền tảng)',
      userRole: 'tutor',
    });
    expect(legacyTutorEarning.category).toBe('course_earning');
    expect(legacyTutorEarning.isExpense).toBe(false);

    // 2. Thu hồi học phí có cụm "(hoàn cho học viên)" không bị nhận nhầm là Hoàn tiền (+)
    const legacyClawback = resolveTransactionMeta({
      description: 'Thu hồi tiền khóa học: Toán 12 (hoàn cho học viên)',
      userRole: 'tutor',
    });
    expect(legacyClawback.category).toBe('clawback');
    expect(legacyClawback.isExpense).toBe(true);

    // 3. Học phí tháng đầu escrow lớp Offline của học viên được nhận diện là khoản trừ (-)
    const legacyOfflineTuition = resolveTransactionMeta({
      description: 'Học phí tháng đầu escrow MS:89513 — Địa lý',
      userRole: 'student',
    });
    expect(legacyOfflineTuition.category).toBe('offline_tuition');
    expect(legacyOfflineTuition.isExpense).toBe(true);

    // 4. Tên khóa học chứa chữ "Hoàn tiền" không làm sai lệch giao dịch thanh toán
    const trickyCourseTitle = resolveTransactionMeta({
      description: 'Thanh toán học phí khóa học: Kế toán Hoàn tiền & Khấu trừ thuế',
      userRole: 'student',
    });
    expect(trickyCourseTitle.category).toBe('course_payment');
    expect(trickyCourseTitle.isExpense).toBe(true);
  });
});
