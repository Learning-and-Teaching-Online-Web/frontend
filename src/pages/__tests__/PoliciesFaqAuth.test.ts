import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import Footer from '../../layouts/Footer';
import { validateRegisterAgreement } from '../../services/policyApi';
import type { PublicPoliciesData } from '../../types/policy.types';
import AuthPage from '../AuthPage';
import FaqPage from '../FaqPage';
import PoliciesPage from '../PoliciesPage';

const MOCK_POLICIES: PublicPoliciesData = {
  version: '20261210',
  updated_at: '2026-12-10T10:00:00.000Z',
  constants: {
    platform_fee_percent: 12,
    commission_rate_percent: 30,
    student_commission_percent: 12,
    escrow_payment_deadline_hours: 36,
    refund_window_days: 10,
    student_fault_penalty_percent: 15,
    tutor_fault_penalty_percent: 25,
    attendance_late_grace_minutes: 10,
    allow_online_video_refund: true,
    tutor_share_percent: 88,
  },
  sections: [
    {
      id: 'buy_online_video',
      title: 'Cách mua khóa học Online và Video',
      content: 'Gia sư nhận 88% học phí và nền tảng thu 12% phí dịch vụ.',
    },
    {
      id: 'refund_7_days',
      title: 'Hủy lớp và hoàn tiền Offline trong 10 ngày',
      content: 'Học viên hoặc gia sư có 10 ngày gửi yêu cầu hoàn tiền.',
    },
    {
      id: 'role_restrictions',
      title: 'Ai được mua khóa học',
      content: 'Chỉ tài khoản học viên mới có thể mua khóa học trên hệ thống.',
    },
    {
      id: 'ai_privacy',
      title: 'Bảo mật và nguyên tắc hoạt động của Chatbox AI Gemini',
      content: 'Chatbox AI dùng grounding guard, không thu thập mật khẩu hay thẻ ngân hàng.',
    },
  ],
  faqs: [
    {
      id: 'faq-1',
      question: 'Nền tảng thu phí bao nhiêu cho khóa học Online và Video?',
      answer: 'Gia sư nhận 88% học phí và nền tảng thu 12% phí dịch vụ.',
    },
    {
      id: 'faq-2',
      question: 'Thời hạn yêu cầu hoàn tiền lớp Offline là bao lâu?',
      answer: 'Trong vòng 10 ngày kể từ khi giao lớp.',
    },
  ],
};

describe('PoliciesPage, FaqPage, Footer & AuthPage Agreement [FE-POL-02]', () => {
  it('Test Case 1: Render PoliciesPage (3 tab /policies, /terms, /privacy) hiển thị thông số động và không có Lorem ipsum', () => {
    const policiesHtml = renderToString(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/policies'] },
        React.createElement(PoliciesPage, {
          activeCategory: 'policies',
          initialData: MOCK_POLICIES,
        }),
      ),
    );
    expect(policiesHtml).toContain('Chính sách thanh toán, ký quỹ &amp; hoàn tiền');
    expect(policiesHtml).toContain('88% / 12%');
    expect(policiesHtml).toContain('36 giờ');
    expect(policiesHtml).toContain('10 ngày');
    expect(policiesHtml).toContain('Cách mua khóa học Online và Video');
    expect(policiesHtml.toLowerCase()).not.toContain('lorem ipsum');
    expect(policiesHtml).not.toContain('Royalty Free');

    const termsHtml = renderToString(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/terms'] },
        React.createElement(PoliciesPage, {
          activeCategory: 'terms',
          initialData: MOCK_POLICIES,
        }),
      ),
    );
    expect(termsHtml).toContain('Điều khoản sử dụng nền tảng NovaLearn');
    expect(termsHtml).toContain('Ai được mua khóa học');

    const privacyHtml = renderToString(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/privacy'] },
        React.createElement(PoliciesPage, {
          activeCategory: 'privacy',
          initialData: MOCK_POLICIES,
        }),
      ),
    );
    expect(privacyHtml).toContain('Chính sách bảo mật dữ liệu &amp; Trợ lý AI Gemini');
    expect(privacyHtml).toContain('grounding guard');
  });

  it('Test Case 1b: Render FaqPage với API mock & fallback không còn text Lorem ipsum / Royalty Free', () => {
    const apiFaqHtml = renderToString(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/faq'] },
        React.createElement(FaqPage, { initialFaqs: MOCK_POLICIES.faqs }),
      ),
    );
    expect(apiFaqHtml).toContain('Nền tảng thu phí bao nhiêu cho khóa học Online và Video?');
    expect(apiFaqHtml).toContain('88% học phí');
    expect(apiFaqHtml.toLowerCase()).not.toContain('lorem ipsum');
    expect(apiFaqHtml).not.toContain('Royalty Free');

    const fallbackFaqHtml = renderToString(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/faq'] },
        React.createElement(FaqPage),
      ),
    );
    expect(fallbackFaqHtml).toContain('Câu hỏi thường gặp');
    expect(fallbackFaqHtml.toLowerCase()).not.toContain('lorem ipsum');
    expect(fallbackFaqHtml).not.toContain('Royalty Free');
  });

  it('Test Case 2: validateRegisterAgreement chặn khi chưa tick checkbox và hợp lệ khi đã tick', () => {
    expect(validateRegisterAgreement(false)).toContain('Điều khoản sử dụng và Chính sách bảo mật');
    expect(validateRegisterAgreement(true)).toBeNull();
  });

  it('AuthPage (tab đăng ký) hiển thị checkbox đồng ý với link /terms và /privacy mở tab mới; Footer có đủ link', () => {
    const authHtml = renderToString(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/auth'] },
        React.createElement(AuthPage, { initialMode: 'register' }),
      ),
    );
    expect(authHtml).toContain('Tôi đã đọc và đồng ý với');
    expect(authHtml).toContain('href="/terms"');
    expect(authHtml).toContain('href="/privacy"');
    expect(authHtml).toContain('target="_blank"');

    const footerHtml = renderToString(
      React.createElement(MemoryRouter, null, React.createElement(Footer)),
    );
    expect(footerHtml).toContain('/terms');
    expect(footerHtml).toContain('/privacy');
    expect(footerHtml).toContain('/policies');
    expect(footerHtml).toContain('/faq');
  });
});

