import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import AdminSidebar from '../../../components/admin/AdminSidebar';
import { PolicyManagementContent } from '../PolicyManagement';
import {
  DEFAULT_POLICY_CONSTRAINTS,
  DEFAULT_POLICY_SETTINGS,
  FALLBACK_POLICY_FAQS,
  FALLBACK_POLICY_SECTIONS,
  calculatePolicyPreviews,
  resolvePolicyPlaceholders,
  validatePolicyContent,
  validatePolicySettings,
} from '../policyHelpers';

describe('PolicyManagement [FE-POL-01]', () => {
  it('Test Case 1: Render Tab 1 với cấu hình mẫu -> hiển thị đủ ô nhập phí, ký quỹ, hoàn tiền, điểm danh và bảng mô phỏng', () => {
    const html = renderToString(
      React.createElement(PolicyManagementContent, {
        initialTab: 'params',
        initialSettings: DEFAULT_POLICY_SETTINGS,
        initialDefaults: DEFAULT_POLICY_SETTINGS,
        initialConstraints: DEFAULT_POLICY_CONSTRAINTS,
        initialVersion: 'a1b2c3d4',
        initialSections: FALLBACK_POLICY_SECTIONS,
        initialFaqs: FALLBACK_POLICY_FAQS,
      }),
    );

    expect(html).toContain('Phí nền tảng khóa Online/Video (%)');
    expect(html).toContain('Phí nhận lớp Offline của gia sư (%)');
    expect(html).toContain('Thời hạn nộp tiền giữ chỗ ký quỹ (giờ)');
    expect(html).toContain('Thời hạn gửi yêu cầu hoàn tiền (ngày)');
    expect(html).toContain('Mức phạt khi lỗi thuộc học viên (%)');
    expect(html).toContain('Mức phạt khi lỗi thuộc gia sư (%)');
    expect(html).toContain('Ngưỡng vào trễ điểm danh (phút)');
    expect(html).toContain('Cho phép hoàn tiền khóa Online/Video');
    expect(html).toContain('Gia sư nhận (90%)');
    expect(html).toContain('900.000đ');
    expect(html).toContain('100.000đ');
    expect(html).toContain('Khôi phục mặc định');
  });

  it('Test Case 1b: Render Tab 2 -> hiển thị danh sách sections (/terms, /privacy, /policies) và FAQ kèm số liệu đã thay placeholder', () => {
    const customSettings = {
      ...DEFAULT_POLICY_SETTINGS,
      platform_fee_percent: 15,
      refund_window_days: 10,
    };

    const html = renderToString(
      React.createElement(PolicyManagementContent, {
        initialTab: 'content',
        initialSettings: customSettings,
        initialSections: FALLBACK_POLICY_SECTIONS,
        initialFaqs: FALLBACK_POLICY_FAQS,
      }),
    );

    expect(html).toContain('Cách mua khóa học Online và Video');
    expect(html).toContain('85%');
    expect(html).toContain('15%');
    expect(html).toContain('10 ngày');
    expect(html).toContain('/terms — Điều khoản sử dụng');
    expect(html).toContain('/privacy — Bảo mật &amp; AI');
    expect(html).toContain('Thêm câu hỏi FAQ');
    expect(html).toContain('data-testid="btn-save-policy-content"');
    expect(html).toContain('Lưu nội dung &amp; FAQ');
    expect(html).toContain('Khôi phục văn bản mặc định');
  });

  it('Test Case 1c: validatePolicyContent báo lỗi khi để trống tiêu đề/nội dung section hoặc câu hỏi/trả lời FAQ', () => {
    const valid = validatePolicyContent(FALLBACK_POLICY_SECTIONS, FALLBACK_POLICY_FAQS);
    expect(valid.isValid).toBe(true);
    expect(valid.errorMessages).toHaveLength(0);

    const invalid = validatePolicyContent(
      [{ id: 'buy_online_video', title: '   ', content: 'Hợp lệ' }],
      [{ id: 'faq-1', question: 'Hỏi?', answer: '   ' }],
    );
    expect(invalid.isValid).toBe(false);
    expect(invalid.sectionErrors.buy_online_video?.title).toContain('không được để trống');
    expect(invalid.faqErrors[0]?.answer).toContain('không được để trống');
  });

  it('Test Case 2: validatePolicySettings báo lỗi khi % hoặc giờ/ngày ngoài khoảng hợp lệ', () => {
    const valid = validatePolicySettings(DEFAULT_POLICY_SETTINGS, DEFAULT_POLICY_CONSTRAINTS);
    expect(valid.isValid).toBe(true);
    expect(valid.errorMessages).toHaveLength(0);

    const invalid = validatePolicySettings(
      {
        ...DEFAULT_POLICY_SETTINGS,
        platform_fee_percent: 120,
        escrow_payment_deadline_hours: 0,
        refund_window_days: -2,
        student_fault_penalty_percent: -5,
      },
      DEFAULT_POLICY_CONSTRAINTS,
    );

    expect(invalid.isValid).toBe(false);
    expect(invalid.errors.platform_fee_percent).toContain('0–50');
    expect(invalid.errors.escrow_payment_deadline_hours).toContain('1–168');
    expect(invalid.errors.refund_window_days).toContain('1–30');
    expect(invalid.errors.student_fault_penalty_percent).toContain('0–100');
  });

  it('Test Case 2b: Đổi platform_fee_percent = 15 -> preview gia sư nhận đúng 85% (850.000đ trên 1.000.000đ)', () => {
    const preview = calculatePolicyPreviews(
      {
        ...DEFAULT_POLICY_SETTINGS,
        platform_fee_percent: 15,
        commission_rate_percent: 40,
        student_fault_penalty_percent: 25,
        tutor_fault_penalty_percent: 30,
      },
      1_000_000,
    );

    expect(preview.platformFeePercent).toBe(15);
    expect(preview.tutorSharePercent).toBe(85);
    expect(preview.platformFeeAmount).toBe(150_000);
    expect(preview.tutorShareAmount).toBe(850_000);
    expect(preview.offlinePlacementFeeAmount).toBe(400_000);
    expect(preview.studentFaultRefundAmount).toBe(750_000);
    expect(preview.tutorFaultRefundToTutorAmount).toBe(280_000);
  });

  it('Hoa hồng học viên mặc định 15% -> hết hạn bảo hộ hoàn 850.000đ trên 1.000.000đ; phạt lỗi học viên mặc định 20%', () => {
    expect(DEFAULT_POLICY_SETTINGS.student_commission_percent).toBe(15);
    expect(DEFAULT_POLICY_SETTINGS.student_fault_penalty_percent).toBe(20);

    const preview = calculatePolicyPreviews(DEFAULT_POLICY_SETTINGS, 1_000_000);
    expect(preview.studentCommissionAmount).toBe(150_000);
    expect(preview.studentDepositReturnAmount).toBe(850_000);
    expect(preview.studentFaultRefundAmount).toBe(800_000);

    const resolved = resolvePolicyPlaceholders(
      'Giữ [STUDENT_COMMISSION_PERCENT]%, hoàn [STUDENT_DEPOSIT_RETURN_PERCENT]%.',
      { ...DEFAULT_POLICY_SETTINGS, student_commission_percent: 20 },
    );
    expect(resolved).toBe('Giữ 20%, hoàn 80%.');

    const invalid = validatePolicySettings({ ...DEFAULT_POLICY_SETTINGS, student_commission_percent: 60 });
    expect(invalid.errors.student_commission_percent).toContain('0–50');
  });

  it('resolvePolicyPlaceholders thay thế đúng tất cả token và AdminSidebar có link /admin/policies', () => {
    const resolved = resolvePolicyPlaceholders(
      'Phí [PLATFORM_FEE_PERCENT]%, gia sư [TUTOR_SHARE_PERCENT]%, hoàn tiền [REFUND_WINDOW_DAYS] ngày.',
      { ...DEFAULT_POLICY_SETTINGS, platform_fee_percent: 12, refund_window_days: 5 },
    );
    expect(resolved).toBe('Phí 12%, gia sư 88%, hoàn tiền 5 ngày.');

    const sidebarHtml = renderToString(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/admin/policies'] },
        React.createElement(AdminSidebar, { onLogout: () => undefined }),
      ),
    );
    expect(sidebarHtml).toContain('/admin/policies');
    expect(sidebarHtml).toContain('Chính sách &amp; Hoàn tiền');
  });
});

