import axiosClient from './axiosClient';
import {
  DEFAULT_POLICY_SETTINGS,
  FALLBACK_POLICY_FAQS,
  FALLBACK_POLICY_SECTIONS,
  resolvePolicyPlaceholders,
} from '../pages/admin/policyHelpers';
import type { PublicPoliciesData } from '../types/policy.types';

export function buildFallbackPublicPoliciesData(): PublicPoliciesData {
  const settings = { ...DEFAULT_POLICY_SETTINGS };
  return {
    version: 'fallback',
    updated_at: null,
    constants: {
      ...settings,
      tutor_share_percent: 100 - settings.platform_fee_percent,
    },
    sections: FALLBACK_POLICY_SECTIONS.map((section) => ({
      id: section.id,
      title: resolvePolicyPlaceholders(section.title, settings),
      content: resolvePolicyPlaceholders(section.content, settings),
    })),
    faqs: FALLBACK_POLICY_FAQS.map((faq) => ({
      id: faq.id,
      question: resolvePolicyPlaceholders(faq.question, settings),
      answer: resolvePolicyPlaceholders(faq.answer, settings),
    })),
  };
}

export const FALLBACK_PUBLIC_POLICIES: PublicPoliciesData = buildFallbackPublicPoliciesData();

export function validateRegisterAgreement(agreedTerms: boolean): string | null {
  if (!agreedTerms) {
    return 'Vui lòng đồng ý với Điều khoản sử dụng và Chính sách bảo mật trước khi đăng ký.';
  }
  return null;
}

export const policyApi = {
  getPublicPolicies: async (): Promise<{ success: boolean; data: PublicPoliciesData }> => {
    const response = await axiosClient.get('/policies');
    return response.data;
  },
};

export default policyApi;

