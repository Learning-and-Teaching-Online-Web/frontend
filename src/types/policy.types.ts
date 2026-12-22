export interface PolicySettingsConfig {
  platform_fee_percent: number;
  commission_rate_percent: number;
  student_commission_percent: number;
  escrow_payment_deadline_hours: number;
  refund_window_days: number;
  student_fault_penalty_percent: number;
  tutor_fault_penalty_percent: number;
  attendance_late_grace_minutes: number;
  allow_online_video_refund: boolean;
}

export type PolicySettingKey = keyof PolicySettingsConfig;
export type NumericPolicyFieldKey = Exclude<PolicySettingKey, 'allow_online_video_refund'>;

export interface PolicyConstraintMeta {
  kind: 'number' | 'boolean';
  min?: number;
  max?: number;
  label: string;
}

export type PolicyConstraintsMap = Record<PolicySettingKey, PolicyConstraintMeta>;

export interface AdminPoliciesConfigData {
  settings: PolicySettingsConfig;
  defaults: PolicySettingsConfig;
  constraints: PolicyConstraintsMap;
  sections?: PolicySectionItem[];
  default_sections?: PolicySectionItem[];
  faqs?: PolicyFaqItem[];
  default_faqs?: PolicyFaqItem[];
  version: string;
  updated_at: string | null;
}

export interface UpdatePoliciesPayload extends Partial<PolicySettingsConfig> {
  sections?: PolicySectionItem[];
  faqs?: PolicyFaqItem[];
}

export interface UpdatePoliciesResultData {
  settings: PolicySettingsConfig;
  sections?: PolicySectionItem[];
  faqs?: PolicyFaqItem[];
  version: string;
  updated_at: string;
  reindex: 'scheduled';
}

export interface PolicySectionItem {
  id: string;
  title: string;
  content: string;
}

export interface PolicyFaqItem {
  id?: string;
  question: string;
  answer: string;
}

export interface PublicPoliciesData {
  version: string;
  updated_at: string | null;
  constants: PolicySettingsConfig & {
    tutor_share_percent: number;
  };
  sections: PolicySectionItem[];
  faqs: PolicyFaqItem[];
}

