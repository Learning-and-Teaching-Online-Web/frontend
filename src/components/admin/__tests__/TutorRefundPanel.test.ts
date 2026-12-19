import { describe, it, expect } from 'vitest';
import { estimateClawback } from '../TutorRefundPanel';

// Phải khớp computeClawback ở backend (src/services/tutorRefund.service.ts)
describe('estimateClawback', () => {
  it('thu hồi theo tỉ lệ gia sư đã nhận', () => {
    expect(estimateClawback(1_200_000, 2_000_000, 1_800_000)).toBe(1_080_000);
  });
  it('không vượt quá số gia sư đã nhận', () => {
    expect(estimateClawback(2_000_000, 2_000_000, 1_800_000)).toBe(1_800_000);
  });
  it('khóa miễn phí hoặc số tiền 0 ➜ 0', () => {
    expect(estimateClawback(0, 2_000_000, 1_800_000)).toBe(0);
    expect(estimateClawback(1_000, 0, 0)).toBe(0);
  });
});
