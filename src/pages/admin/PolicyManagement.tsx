import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpenCheck,
  Calculator,
  FileText,
  HelpCircle,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { toast } from 'react-toastify';
import AdminLayout from '../../components/admin/AdminLayout';
import adminApi from '../../services/adminApi';
import { isDuplicateRequestError } from '../../services/axiosClient';
import { useActionLock } from '../../hooks/useActionLock';
import { formatInputNumber, parseInputNumber } from '../../utils/formatters';
import type {
  PolicyConstraintsMap,
  PolicyFaqItem,
  PolicySectionItem,
  PolicySettingKey,
  PolicySettingsConfig,
} from '../../types/policy.types';
import {
  DEFAULT_POLICY_CONSTRAINTS,
  DEFAULT_POLICY_SETTINGS,
  FALLBACK_POLICY_FAQS,
  FALLBACK_POLICY_SECTIONS,
  POLICY_FIELD_DESCRIPTORS,
  POLICY_GROUPS,
  POLICY_PLACEHOLDER_TOKENS,
  calculatePolicyPreviews,
  formatPolicyVnd,
  getSectionRouteGroup,
  getSectionRouteLabel,
  resolvePolicyPlaceholders,
  validatePolicyContent,
  validatePolicySettings,
  type PolicySectionRouteGroup,
  type PolicyTabKey,
} from './policyHelpers';
import '../../styles/admin/PolicyManagement.css';

export interface PolicyManagementContentProps {
  initialTab?: PolicyTabKey;
  initialSettings?: PolicySettingsConfig;
  initialDefaults?: PolicySettingsConfig;
  initialConstraints?: PolicyConstraintsMap;
  initialVersion?: string;
  initialUpdatedAt?: string | null;
  initialSections?: PolicySectionItem[];
  initialDefaultSections?: PolicySectionItem[];
  initialFaqs?: PolicyFaqItem[];
  initialDefaultFaqs?: PolicyFaqItem[];
  loading?: boolean;
  saving?: boolean;
  onSaveSettings?: (settings: PolicySettingsConfig) => Promise<void> | void;
  onSaveContent?: (payload: { sections: PolicySectionItem[]; faqs: PolicyFaqItem[] }) => Promise<void> | void;
  onReload?: () => Promise<void> | void;
}

export const PolicyManagementContent: React.FC<PolicyManagementContentProps> = ({
  initialTab = 'params',
  initialSettings = DEFAULT_POLICY_SETTINGS,
  initialDefaults = DEFAULT_POLICY_SETTINGS,
  initialConstraints = DEFAULT_POLICY_CONSTRAINTS,
  initialVersion = 'default',
  initialUpdatedAt = null,
  initialSections = FALLBACK_POLICY_SECTIONS,
  initialDefaultSections = FALLBACK_POLICY_SECTIONS,
  initialFaqs = FALLBACK_POLICY_FAQS,
  initialDefaultFaqs = FALLBACK_POLICY_FAQS,
  loading = false,
  saving = false,
  onSaveSettings,
  onSaveContent,
  onReload,
}) => {
  const [activeTab, setActiveTab] = useState<PolicyTabKey>(initialTab);
  const [formSettings, setFormSettings] = useState<PolicySettingsConfig>(initialSettings);
  const [rawInputs, setRawInputs] = useState<Record<string, string>>(() => ({
    platform_fee_percent: String(initialSettings.platform_fee_percent),
    commission_rate_percent: String(initialSettings.commission_rate_percent),
    student_commission_percent: String(initialSettings.student_commission_percent),
    escrow_payment_deadline_hours: String(initialSettings.escrow_payment_deadline_hours),
    refund_window_days: String(initialSettings.refund_window_days),
    student_fault_penalty_percent: String(initialSettings.student_fault_penalty_percent),
    tutor_fault_penalty_percent: String(initialSettings.tutor_fault_penalty_percent),
    attendance_late_grace_minutes: String(initialSettings.attendance_late_grace_minutes),
  }));
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<PolicySettingKey, string>>>({});
  const [samplePrice, setSamplePrice] = useState<number>(1_000_000);

  // Tab 2 state (editable templates persisted via POLICY_SECTIONS_JSON & POLICY_FAQS_JSON)
  const [sectionFilter, setSectionFilter] = useState<PolicySectionRouteGroup>('all');
  const [sections, setSections] = useState<PolicySectionItem[]>(initialSections);
  const [faqs, setFaqs] = useState<PolicyFaqItem[]>(initialFaqs);
  const [sectionErrors, setSectionErrors] = useState<Record<string, { title?: string; content?: string }>>({});
  const [faqErrors, setFaqErrors] = useState<Record<number, { question?: string; answer?: string }>>({});

  useEffect(() => {
    setFormSettings(initialSettings);
    setRawInputs({
      platform_fee_percent: String(initialSettings.platform_fee_percent),
      commission_rate_percent: String(initialSettings.commission_rate_percent),
      student_commission_percent: String(initialSettings.student_commission_percent),
      escrow_payment_deadline_hours: String(initialSettings.escrow_payment_deadline_hours),
      refund_window_days: String(initialSettings.refund_window_days),
      student_fault_penalty_percent: String(initialSettings.student_fault_penalty_percent),
      tutor_fault_penalty_percent: String(initialSettings.tutor_fault_penalty_percent),
      attendance_late_grace_minutes: String(initialSettings.attendance_late_grace_minutes),
    });
    setFieldErrors({});
  }, [initialSettings]);

  useEffect(() => {
    setSections(initialSections);
    setSectionErrors({});
  }, [initialSections]);

  useEffect(() => {
    setFaqs(initialFaqs);
    setFaqErrors({});
  }, [initialFaqs]);

  const previews = useMemo(
    () => calculatePolicyPreviews(formSettings, samplePrice),
    [formSettings, samplePrice],
  );

  const filteredSections = useMemo(() => {
    if (sectionFilter === 'all') return sections;
    return sections.filter((sec) => getSectionRouteGroup(sec.id) === sectionFilter);
  }, [sections, sectionFilter]);

  const isParamsDirty = useMemo(() => {
    return (Object.keys(initialSettings) as PolicySettingKey[]).some(
      (key) => formSettings[key] !== initialSettings[key],
    );
  }, [formSettings, initialSettings]);

  const isContentDirty = useMemo(() => {
    return (
      JSON.stringify(sections) !== JSON.stringify(initialSections) ||
      JSON.stringify(faqs) !== JSON.stringify(initialFaqs)
    );
  }, [sections, initialSections, faqs, initialFaqs]);

  const isDirty = isParamsDirty || isContentDirty;

  const handleNumberChange = (key: PolicySettingKey, rawValue: string) => {
    setRawInputs((prev) => ({ ...prev, [key]: rawValue }));
    const parsed = rawValue.trim() === '' ? Number.NaN : Number(rawValue);
    const updated: PolicySettingsConfig = {
      ...formSettings,
      [key]: parsed,
    };
    setFormSettings(updated);
    const validation = validatePolicySettings(updated, initialConstraints);
    setFieldErrors(validation.errors);
  };

  const handleBooleanToggle = (checked: boolean) => {
    const updated: PolicySettingsConfig = {
      ...formSettings,
      allow_online_video_refund: checked,
    };
    setFormSettings(updated);
    const validation = validatePolicySettings(updated, initialConstraints);
    setFieldErrors(validation.errors);
  };

  const handleResetDefaults = () => {
    setFormSettings(initialDefaults);
    setRawInputs({
      platform_fee_percent: String(initialDefaults.platform_fee_percent),
      commission_rate_percent: String(initialDefaults.commission_rate_percent),
      student_commission_percent: String(initialDefaults.student_commission_percent),
      escrow_payment_deadline_hours: String(initialDefaults.escrow_payment_deadline_hours),
      refund_window_days: String(initialDefaults.refund_window_days),
      student_fault_penalty_percent: String(initialDefaults.student_fault_penalty_percent),
      tutor_fault_penalty_percent: String(initialDefaults.tutor_fault_penalty_percent),
      attendance_late_grace_minutes: String(initialDefaults.attendance_late_grace_minutes),
    });
    setFieldErrors({});
    toast.info('Đã điền bộ giá trị mặc định vào biểu mẫu. Nhấn "Lưu thay đổi" để áp dụng.');
  };

  const handleSubmitParams = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validatePolicySettings(formSettings, initialConstraints);
    setFieldErrors(validation.errors);

    if (!validation.isValid) {
      toast.error(validation.errorMessages[0] || 'Vui lòng kiểm tra lại các tham số không hợp lệ.');
      return;
    }

    if (onSaveSettings) {
      await onSaveSettings(formSettings);
    }
  };

  const handleSectionChange = (id: string, field: 'title' | 'content', value: string) => {
    const nextSections = sections.map((sec) => (sec.id === id ? { ...sec, [field]: value } : sec));
    setSections(nextSections);
    const validation = validatePolicyContent(nextSections, faqs);
    setSectionErrors(validation.sectionErrors);
  };

  const handleFaqChange = (index: number, field: 'question' | 'answer', value: string) => {
    const nextFaqs = faqs.map((item, i) => (i === index ? { ...item, [field]: value } : item));
    setFaqs(nextFaqs);
    const validation = validatePolicyContent(sections, nextFaqs);
    setFaqErrors(validation.faqErrors);
  };

  const handleAddFaq = () => {
    const nextFaqs = [
      ...faqs,
      {
        id: `faq-custom-${Date.now()}`,
        question: 'Câu hỏi mới về chính sách khóa học?',
        answer:
          'Nền tảng áp dụng phí dịch vụ [PLATFORM_FEE_PERCENT]% và thời hạn hoàn tiền Offline [REFUND_WINDOW_DAYS] ngày.',
      },
    ];
    setFaqs(nextFaqs);
    const validation = validatePolicyContent(sections, nextFaqs);
    setFaqErrors(validation.faqErrors);
  };

  const handleRemoveFaq = (index: number) => {
    const nextFaqs = faqs.filter((_, i) => i !== index);
    setFaqs(nextFaqs);
    const validation = validatePolicyContent(sections, nextFaqs);
    setFaqErrors(validation.faqErrors);
  };

  const handleResetDefaultContent = () => {
    setSections(initialDefaultSections.map((item) => ({ ...item })));
    setFaqs(initialDefaultFaqs.map((item) => ({ ...item })));
    setSectionErrors({});
    setFaqErrors({});
    toast.info('Đã khôi phục nội dung & FAQ mặc định vào biểu mẫu. Nhấn "Lưu nội dung & FAQ" để lưu DB.');
  };

  const handleSubmitContent = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validatePolicyContent(sections, faqs);
    setSectionErrors(validation.sectionErrors);
    setFaqErrors(validation.faqErrors);

    if (!validation.isValid) {
      toast.error(validation.errorMessages[0] || 'Vui lòng điền đầy đủ tiêu đề và nội dung.');
      return;
    }

    if (onSaveContent) {
      await onSaveContent({ sections, faqs });
    }
  };

  const formattedUpdatedAt = initialUpdatedAt
    ? new Date(initialUpdatedAt).toLocaleString('vi-VN')
    : 'Chưa từng chỉnh sửa (đang dùng mặc định)';

  return (
    <div>
      {/* Header Status Card */}
      <div className="admin-card policy-mgmt-header-card">
        <div>
          <div className="policy-mgmt-meta">
            <span className="admin-badge primary">
              <ShieldCheck size={14} style={{ marginRight: 5 }} />
              Phiên bản: {initialVersion}
            </span>
            <span className="admin-badge secondary">
              Cập nhật lần cuối: {formattedUpdatedAt}
            </span>
            {isDirty && (
              <span className="admin-badge warning">Có thay đổi chưa lưu</span>
            )}
          </div>
          <p className="policy-mgmt-subtitle">
            Cấu hình tham số vận hành động lưu trong <code>system_configs</code>. Thay đổi áp dụng ngay cho giao dịch mới,
            trang chính sách công khai và Chatbox AI (không làm thay đổi số liệu của đơn cũ đã chốt).
          </p>
        </div>

        <button
          type="button"
          className="admin-btn secondary"
          onClick={() => onReload && void onReload()}
          disabled={loading || saving}
        >
          <RefreshCw size={15} />
          <span>Tải lại dữ liệu</span>
        </button>
      </div>

      {/* Main Tabs */}
      <div className="policy-tabs-bar" role="tablist" aria-label="Quản lý chính sách">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'params'}
          className={`policy-tab-btn ${activeTab === 'params' ? 'active' : ''}`}
          onClick={() => setActiveTab('params')}
        >
          <SlidersHorizontal size={16} />
          <span>Tham số Vận hành & Hoàn tiền</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'content'}
          className={`policy-tab-btn ${activeTab === 'content' ? 'active' : ''}`}
          onClick={() => setActiveTab('content')}
        >
          <FileText size={16} />
          <span>Nội dung Điều khoản, Chính sách & FAQ ({sections.length + faqs.length})</span>
        </button>
      </div>

      {loading ? (
        <div className="admin-card" style={{ textAlign: 'center', padding: 40, color: '#475569' }}>
          Đang tải cấu hình chính sách hệ thống...
        </div>
      ) : activeTab === 'params' ? (
        <form onSubmit={handleSubmitParams} noValidate>
          <div className="policy-params-layout">
            {/* Left column: Parameter Form */}
            <div>
              {POLICY_GROUPS.map((group) => {
                const groupFields = POLICY_FIELD_DESCRIPTORS.filter((f) => f.group === group.key);
                return (
                  <section className="policy-group-card" key={group.key}>
                    <h2 className="policy-group-title">{group.title}</h2>
                    <p className="policy-group-subtitle">{group.subtitle}</p>

                    <div className="policy-fields-grid">
                      {groupFields.map((descriptor) => {
                        const constraint =
                          initialConstraints[descriptor.key] ??
                          DEFAULT_POLICY_CONSTRAINTS[descriptor.key];
                        const errorMsg = fieldErrors[descriptor.key];

                        if (constraint.kind === 'boolean') {
                          const enabled = Boolean(formSettings.allow_online_video_refund);
                          return (
                            <div
                              key={descriptor.key}
                              className={`policy-field-box ${errorMsg ? 'has-error' : ''}`}
                            >
                              <div className="policy-field-label-row">
                                <span className="policy-field-label">{constraint.label}</span>
                                <span className="policy-field-range">
                                  {enabled ? 'Đang bật' : 'Đang tắt'}
                                </span>
                              </div>

                              <label className="policy-toggle-row">
                                <span className="policy-toggle-text">
                                  {enabled
                                    ? 'Cho phép xem xét hoàn tiền Online/Video'
                                    : 'Không hoàn tiền sau khi thanh toán'}
                                </span>
                                <input
                                  type="checkbox"
                                  checked={enabled}
                                  onChange={(e) => handleBooleanToggle(e.target.checked)}
                                />
                              </label>

                              <p className="policy-field-desc">{descriptor.description}</p>
                              {errorMsg && <p className="policy-field-error">{errorMsg}</p>}
                            </div>
                          );
                        }

                        return (
                          <div
                            key={descriptor.key}
                            className={`policy-field-box ${errorMsg ? 'has-error' : ''}`}
                          >
                            <div className="policy-field-label-row">
                              <label
                                htmlFor={`policy-${descriptor.key}`}
                                className="policy-field-label"
                              >
                                {constraint.label}
                              </label>
                              <span className="policy-field-range">
                                {constraint.min}–{constraint.max} {descriptor.unit}
                              </span>
                            </div>

                            <div className="policy-input-group">
                              <input
                                id={`policy-${descriptor.key}`}
                                type="number"
                                className="policy-number-input"
                                min={constraint.min}
                                max={constraint.max}
                                step={descriptor.integerOnly ? 1 : 0.5}
                                value={rawInputs[descriptor.key] ?? ''}
                                onChange={(e) => handleNumberChange(descriptor.key, e.target.value)}
                              />
                              <span className="policy-input-unit">{descriptor.unit}</span>
                            </div>

                            <p className="policy-field-desc">{descriptor.description}</p>
                            {errorMsg && <p className="policy-field-error">{errorMsg}</p>}
                          </div>
                        );
                      })}
                    </div>
                  </section>
                );
              })}

              {/* Action Bar */}
              <div className="policy-actions-bar">
                <button
                  type="button"
                  className="admin-btn secondary"
                  onClick={handleResetDefaults}
                  disabled={saving}
                >
                  <RotateCcw size={15} />
                  <span>Khôi phục mặc định</span>
                </button>

                <div className="policy-actions-right">
                  <button
                    type="submit"
                    className="admin-btn primary"
                    disabled={saving}
                  >
                    <Save size={15} />
                    <span>{saving ? 'Đang lưu...' : 'Lưu thay đổi'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Right column: Live Calculator Preview */}
            <aside className="policy-preview-sticky">
              <div className="policy-preview-card">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Calculator size={18} color="#4f46e5" />
                  <h3 className="policy-preview-title">Mô phỏng chia doanh thu & hoàn tiền</h3>
                </div>
                <p className="policy-group-subtitle" style={{ marginTop: 4, marginBottom: 12 }}>
                  Số liệu mẫu cập nhật tức thì theo cấu hình bạn đang nhập
                </p>

                <label
                  htmlFor="policy-sample-price"
                  className="policy-field-label"
                  style={{ display: 'block', marginBottom: 6 }}
                >
                  Học phí giả định (VNĐ)
                </label>
                <div className="policy-input-group">
                  <input
                    id="policy-sample-price"
                    type="text"
                    inputMode="numeric"
                    className="policy-number-input"
                    placeholder="Ví dụ: 2.000.000"
                    value={samplePrice ? formatInputNumber(samplePrice) : ''}
                    onChange={(e) => setSamplePrice(parseInputNumber(e.target.value))}
                  />
                  <span className="policy-input-unit">VNĐ</span>
                </div>

                <div className="policy-preview-block">
                  <h4>1. Khóa học Online / Video</h4>
                  <div className="policy-preview-row">
                    <span>Giá khóa học mẫu</span>
                    <span className="policy-preview-val">{formatPolicyVnd(previews.sampleAmount)}</span>
                  </div>
                  <div className="policy-preview-row">
                    <span>{`Gia sư nhận (${previews.tutorSharePercent}%)`}</span>
                    <span className="policy-preview-val highlight">
                      {formatPolicyVnd(previews.tutorShareAmount)}
                    </span>
                  </div>
                  <div className="policy-preview-row">
                    <span>{`Phí nền tảng (${previews.platformFeePercent}%)`}</span>
                    <span className="policy-preview-val indigo">
                      {formatPolicyVnd(previews.platformFeeAmount)}
                    </span>
                  </div>
                  <div className="policy-preview-row">
                    <span>Hoàn tiền khóa Online/Video</span>
                    <span className="policy-preview-val">
                      {previews.allowOnlineVideoRefund ? 'Cho phép xem xét' : 'Không áp dụng'}
                    </span>
                  </div>
                </div>

                <div className="policy-preview-block">
                  <h4>2. Lớp Offline & Hoàn tiền</h4>
                  <div className="policy-preview-row">
                    <span>{`Phí nhận lớp gia sư (${previews.commissionRatePercent}%)`}</span>
                    <span className="policy-preview-val indigo">
                      {formatPolicyVnd(previews.offlinePlacementFeeAmount)}
                    </span>
                  </div>
                  <div className="policy-preview-row">
                    <span>Hạn nộp tiền ký quỹ</span>
                    <span className="policy-preview-val">
                      {`${previews.escrowPaymentDeadlineHours} giờ`}
                    </span>
                  </div>
                  <div className="policy-preview-row">
                    <span>Thời hạn gửi khiếu nại</span>
                    <span className="policy-preview-val">{`${previews.refundWindowDays} ngày`}</span>
                  </div>
                  <div className="policy-preview-row">
                    <span>
                      {`Hết ${previews.refundWindowDays} ngày không khiếu nại: hoàn học viên (giữ ${previews.studentCommissionPercent}% = ${formatPolicyVnd(previews.studentCommissionAmount)})`}
                    </span>
                    <span className="policy-preview-val highlight">
                      {formatPolicyVnd(previews.studentDepositReturnAmount)}
                    </span>
                  </div>
                  <div className="policy-preview-row">
                    <span>{`Lỗi học viên: phạt ${previews.studentFaultPenaltyPercent}% / hoàn`}</span>
                    <span className="policy-preview-val highlight">
                      {formatPolicyVnd(previews.studentFaultRefundAmount)}
                    </span>
                  </div>
                  <div className="policy-preview-row">
                    <span>
                      {`Lỗi gia sư: phạt ${previews.tutorFaultPenaltyPercent}% phí nhận / hoàn gia sư`}
                    </span>
                    <span className="policy-preview-val">
                      {formatPolicyVnd(previews.tutorFaultRefundToTutorAmount)}
                    </span>
                  </div>
                </div>

                <div className="policy-preview-block">
                  <h4>3. Điểm danh lớp Online</h4>
                  <div className="policy-preview-row">
                    <span>Vào trong khoảng ân hạn</span>
                    <span className="policy-preview-val highlight">
                      {`\u2264 ${previews.attendanceLateGraceMinutes} phút (Có mặt)`}
                    </span>
                  </div>
                  <div className="policy-preview-row">
                    <span>Vào trễ sau ân hạn</span>
                    <span className="policy-preview-val">
                      {`> ${previews.attendanceLateGraceMinutes} phút (Đi trễ)`}
                    </span>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        </form>
      ) : (
        <form onSubmit={handleSubmitContent} noValidate>
          <div className="policy-info-banner">
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <strong>Chỉnh sửa &amp; Lưu đồng bộ Điều khoản, Chính sách &amp; FAQ:</strong>{' '}
                Mọi chỉnh sửa bên dưới được lưu trực tiếp vào <code>system_configs</code> (<code>POLICY_SECTIONS_JSON</code> &amp;{' '}
                <code>POLICY_FAQS_JSON</code>), tự động cập nhật ra <code>/policies</code>, <code>/terms</code>,{' '}
                <code>/privacy</code>, <code>/faq</code> và lên lịch đồng bộ lại Chatbox AI. Nên giữ các placeholder để số liệu không bị lệch khi đổi Tab 1.
              </div>
            </div>
          </div>

          <div className="policy-placeholders-row">
            <span className="policy-field-label">Placeholder tự động thay số liệu:</span>
            {POLICY_PLACEHOLDER_TOKENS.map((token) => (
              <span key={token} className="policy-token-chip">
                {token}
              </span>
            ))}
          </div>

          {/* Sections Inspector & Preview Editor */}
          <div className="admin-card">
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
                marginBottom: 16,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <BookOpenCheck size={18} color="#4f46e5" />
                <h2 className="policy-group-title" style={{ margin: 0 }}>
                  Các mục Điều khoản & Chính sách ({filteredSections.length})
                </h2>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {(['all', 'terms', 'privacy', 'policies'] as PolicySectionRouteGroup[]).map(
                  (routeGroup) => (
                    <button
                      key={routeGroup}
                      type="button"
                      className={`admin-btn sm ${
                        sectionFilter === routeGroup ? 'primary' : 'secondary'
                      }`}
                      onClick={() => setSectionFilter(routeGroup)}
                    >
                      {routeGroup === 'all' ? 'Tất cả mục' : `/${routeGroup}`}
                    </button>
                  ),
                )}
              </div>
            </div>

            <div className="policy-section-list">
              {filteredSections.map((section) => {
                const routeGroup = getSectionRouteGroup(section.id);
                const err = sectionErrors[section.id];
                return (
                  <div className="policy-content-item" key={section.id}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                        flexWrap: 'wrap',
                      }}
                    >
                      <span className="admin-badge secondary">ID: {section.id}</span>
                      <span className="admin-badge primary">{getSectionRouteLabel(routeGroup)}</span>
                    </div>

                    <div className="policy-content-grid">
                      <div>
                        <label className="policy-field-label" style={{ display: 'block', marginBottom: 6 }}>
                          Tiêu đề &amp; Nội dung (hỗ trợ placeholder)
                        </label>
                        <input
                          type="text"
                          className="policy-text-input"
                          style={{ marginBottom: 8, ...(err?.title ? { borderColor: '#dc2626' } : {}) }}
                          value={section.title}
                          onChange={(e) => handleSectionChange(section.id, 'title', e.target.value)}
                        />
                        {err?.title && <p className="policy-field-error" style={{ marginBottom: 6 }}>{err.title}</p>}
                        <textarea
                          className="policy-textarea"
                          style={err?.content ? { borderColor: '#dc2626' } : undefined}
                          value={section.content}
                          onChange={(e) =>
                            handleSectionChange(section.id, 'content', e.target.value)
                          }
                        />
                        {err?.content && <p className="policy-field-error" style={{ marginTop: 4 }}>{err.content}</p>}
                      </div>

                      <div>
                        <span className="policy-field-label" style={{ display: 'block', marginBottom: 6 }}>
                          Bản hiển thị sau khi thay tham số hiện tại
                        </span>
                        <div className="policy-live-render-box">
                          <div style={{ fontWeight: 800, marginBottom: 6, color: '#0f172a' }}>
                            {resolvePolicyPlaceholders(section.title, formSettings)}
                          </div>
                          <div>{resolvePolicyPlaceholders(section.content, formSettings)}</div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* FAQ Inspector & Preview Editor */}
          <div className="admin-card">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
                marginBottom: 16,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <HelpCircle size={18} color="#4f46e5" />
                <h2 className="policy-group-title" style={{ margin: 0 }}>
                  Câu hỏi thường gặp /faq ({faqs.length})
                </h2>
              </div>

              <button type="button" className="admin-btn primary sm" onClick={handleAddFaq}>
                <Plus size={14} />
                <span>Thêm câu hỏi FAQ</span>
              </button>
            </div>

            <div className="policy-faq-list">
              {faqs.map((faq, idx) => {
                const err = faqErrors[idx];
                return (
                <div className="policy-content-item" key={faq.id ?? `faq-${idx}`}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <span className="admin-badge secondary">FAQ #{idx + 1}</span>
                    <button
                      type="button"
                      className="admin-btn danger sm"
                      onClick={() => handleRemoveFaq(idx)}
                    >
                      <Trash2 size={13} />
                      <span>Xóa</span>
                    </button>
                  </div>

                  <div className="policy-content-grid">
                    <div>
                      <label className="policy-field-label" style={{ display: 'block', marginBottom: 6 }}>
                        Câu hỏi &amp; Trả lời mẫu
                      </label>
                      <input
                        type="text"
                        className="policy-text-input"
                        style={{ marginBottom: 8, ...(err?.question ? { borderColor: '#dc2626' } : {}) }}
                        value={faq.question}
                        onChange={(e) => handleFaqChange(idx, 'question', e.target.value)}
                      />
                      {err?.question && <p className="policy-field-error" style={{ marginBottom: 6 }}>{err.question}</p>}
                      <textarea
                        className="policy-textarea"
                        style={err?.answer ? { borderColor: '#dc2626' } : undefined}
                        value={faq.answer}
                        onChange={(e) => handleFaqChange(idx, 'answer', e.target.value)}
                      />
                      {err?.answer && <p className="policy-field-error" style={{ marginTop: 4 }}>{err.answer}</p>}
                    </div>

                    <div>
                      <span className="policy-field-label" style={{ display: 'block', marginBottom: 6 }}>
                        Bản hiển thị sau khi thay tham số hiện tại
                      </span>
                      <div className="policy-live-render-box">
                        <div style={{ fontWeight: 800, marginBottom: 6, color: '#0f172a' }}>
                          {resolvePolicyPlaceholders(faq.question, formSettings)}
                        </div>
                        <div>{resolvePolicyPlaceholders(faq.answer, formSettings)}</div>
                      </div>
                    </div>
                  </div>
                </div>
                );
              })}
            </div>
          </div>

          {/* Action Bar cho Tab 2 */}
          <div className="policy-actions-bar">
            <button
              type="button"
              className="admin-btn secondary"
              onClick={handleResetDefaultContent}
              disabled={saving}
              data-testid="btn-reset-policy-content"
            >
              <RotateCcw size={15} />
              <span>Khôi phục văn bản mặc định</span>
            </button>

            <div className="policy-actions-right">
              <button
                type="submit"
                className="admin-btn primary"
                disabled={saving}
                data-testid="btn-save-policy-content"
              >
                <Save size={15} />
                <span>{saving ? 'Đang lưu...' : 'Lưu nội dung & FAQ'}</span>
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
};

const PolicyManagement: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { runWithLock } = useActionLock();
  const [settings, setSettings] = useState<PolicySettingsConfig>(DEFAULT_POLICY_SETTINGS);
  const [defaults, setDefaults] = useState<PolicySettingsConfig>(DEFAULT_POLICY_SETTINGS);
  const [constraints, setConstraints] = useState<PolicyConstraintsMap>(DEFAULT_POLICY_CONSTRAINTS);
  const [version, setVersion] = useState<string>('default');
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [sections, setSections] = useState<PolicySectionItem[]>(FALLBACK_POLICY_SECTIONS);
  const [defaultSections, setDefaultSections] = useState<PolicySectionItem[]>(FALLBACK_POLICY_SECTIONS);
  const [faqs, setFaqs] = useState<PolicyFaqItem[]>(FALLBACK_POLICY_FAQS);
  const [defaultFaqs, setDefaultFaqs] = useState<PolicyFaqItem[]>(FALLBACK_POLICY_FAQS);

  const loadPolicies = useCallback(async () => {
    setLoading(true);
    try {
      const adminRes = await adminApi.getPoliciesConfig();
      if (adminRes?.success && adminRes.data) {
        const data = adminRes.data;
        setSettings(data.settings);
        setDefaults(data.defaults);
        setConstraints(data.constraints);
        setVersion(data.version);
        setUpdatedAt(data.updated_at);
        if (Array.isArray(data.sections) && data.sections.length > 0) {
          setSections(data.sections);
        }
        if (Array.isArray(data.default_sections) && data.default_sections.length > 0) {
          setDefaultSections(data.default_sections);
        }
        if (Array.isArray(data.faqs)) {
          setFaqs(data.faqs);
        }
        if (Array.isArray(data.default_faqs)) {
          setDefaultFaqs(data.default_faqs);
        }
      } else {
        toast.error('Không thể tải cấu hình chính sách từ máy chủ, đang hiển thị mặc định.');
      }
    } catch {
      toast.error('Lỗi kết nối máy chủ khi tải cấu hình chính sách.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPolicies();
  }, [loadPolicies]);

  const handleSaveSettings = async (nextSettings: PolicySettingsConfig) => {
    await runWithLock('policy-save-settings', async () => {
      setSaving(true);
      try {
        const res = await adminApi.updatePoliciesConfig(nextSettings);
        if (res?.success && res.data) {
          setSettings(res.data.settings);
          setVersion(res.data.version);
          setUpdatedAt(res.data.updated_at);
          toast.success(
            res.message ||
              'Cập nhật chính sách hệ thống thành công (đã lên lịch đồng bộ Chatbox AI).',
          );
        } else {
          toast.error('Cập nhật chính sách thất bại.');
        }
      } catch (error: unknown) {
        if (isDuplicateRequestError(error)) return;
        const errMessage =
          (error as { response?: { data?: { error?: string } } })?.response?.data?.error ||
          'Không thể cập nhật chính sách hệ thống.';
        toast.error(errMessage);
      } finally {
        setSaving(false);
      }
    });
  };

  const handleSaveContent = async (payload: {
    sections: PolicySectionItem[];
    faqs: PolicyFaqItem[];
  }) => {
    await runWithLock('policy-save-content', async () => {
      setSaving(true);
      try {
        const res = await adminApi.updatePoliciesConfig({
          sections: payload.sections,
          faqs: payload.faqs,
        });
        if (res?.success && res.data) {
          if (Array.isArray(res.data.sections)) {
            setSections(res.data.sections);
          } else {
            setSections(payload.sections);
          }
          if (Array.isArray(res.data.faqs)) {
            setFaqs(res.data.faqs);
          } else {
            setFaqs(payload.faqs);
          }
          setVersion(res.data.version);
          setUpdatedAt(res.data.updated_at);
          toast.success(
            res.message ||
              'Đã lưu nội dung Điều khoản, Chính sách & FAQ (tự động đồng bộ Chatbox AI).',
          );
        } else {
          toast.error('Lưu nội dung chính sách thất bại.');
        }
      } catch (error: unknown) {
        if (isDuplicateRequestError(error)) return;
        const errMessage =
          (error as { response?: { data?: { error?: string } } })?.response?.data?.error ||
          'Không thể lưu nội dung Điều khoản, Chính sách & FAQ.';
        toast.error(errMessage);
      } finally {
        setSaving(false);
      }
    });
  };

  return (
    <AdminLayout title="Chính sách & Hoàn tiền">
      <PolicyManagementContent
        initialSettings={settings}
        initialDefaults={defaults}
        initialConstraints={constraints}
        initialVersion={version}
        initialUpdatedAt={updatedAt}
        initialSections={sections}
        initialDefaultSections={defaultSections}
        initialFaqs={faqs}
        initialDefaultFaqs={defaultFaqs}
        loading={loading}
        saving={saving}
        onSaveSettings={handleSaveSettings}
        onSaveContent={handleSaveContent}
        onReload={loadPolicies}
      />
    </AdminLayout>
  );
};

export default PolicyManagement;

