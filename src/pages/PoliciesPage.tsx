import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, HelpCircle, Lock, Scale, ShieldCheck } from 'lucide-react';
import { getSectionRouteGroup } from './admin/policyHelpers';
import policyApi, { FALLBACK_PUBLIC_POLICIES } from '../services/policyApi';
import type { PublicPoliciesData } from '../types/policy.types';
import '../styles/PoliciesPage.css';

export type PublicPolicyCategory = 'terms' | 'privacy' | 'policies';

interface PoliciesPageProps {
  activeCategory?: PublicPolicyCategory;
  initialData?: PublicPoliciesData;
}

const CATEGORY_META: Record<
  PublicPolicyCategory,
  {
    breadcrumb: string;
    title: string;
    subtitle: string;
    path: string;
  }
> = {
  terms: {
    breadcrumb: 'Điều khoản sử dụng',
    title: 'Điều khoản sử dụng nền tảng NovaLearn',
    subtitle:
      'Quy định về tài khoản học viên và gia sư, khóa học miễn phí, kiểm duyệt nội dung bài giảng video và quy tắc điểm danh lớp học trực tuyến.',
    path: '/terms',
  },
  privacy: {
    breadcrumb: 'Chính sách bảo mật & AI',
    title: 'Chính sách bảo mật dữ liệu & Trợ lý AI Gemini',
    subtitle:
      'Cam kết bảo vệ thông tin cá nhân, mật khẩu và nguyên tắc hoạt động minh bạch, chống bịa thông tin của Chatbox AI tư vấn trên NovaLearn.',
    path: '/privacy',
  },
  policies: {
    breadcrumb: 'Thanh toán, Ký quỹ & Hoàn tiền',
    title: 'Chính sách thanh toán, ký quỹ & hoàn tiền',
    subtitle:
      'Thông số minh bạch về chia sẻ học phí Online/Video, phí nhận lớp Offline, thời hạn ký quỹ Escrow, quy trình hoàn tiền và quyền tác giả bài giảng.',
    path: '/policies',
  },
};

const PoliciesPage: React.FC<PoliciesPageProps> = ({
  activeCategory = 'policies',
  initialData,
}) => {
  const [data, setData] = useState<PublicPoliciesData>(initialData ?? FALLBACK_PUBLIC_POLICIES);
  const [loading, setLoading] = useState<boolean>(!initialData);
  const [usedFallback, setUsedFallback] = useState<boolean>(false);

  useEffect(() => {
    if (initialData) {
      setData(initialData);
      setLoading(false);
      return;
    }

    let cancelled = false;
    const fetchPolicies = async () => {
      setLoading(true);
      try {
        const res = await policyApi.getPublicPolicies();
        if (!cancelled && res?.success && res.data) {
          setData(res.data);
          setUsedFallback(false);
        } else if (!cancelled) {
          setUsedFallback(true);
        }
      } catch {
        if (!cancelled) {
          setData(FALLBACK_PUBLIC_POLICIES);
          setUsedFallback(true);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void fetchPolicies();
    return () => {
      cancelled = true;
    };
  }, [initialData]);

  const currentMeta = CATEGORY_META[activeCategory];

  const categorySections = useMemo(() => {
    const matched = data.sections.filter(
      (section) => getSectionRouteGroup(section.id) === activeCategory,
    );
    return matched.length > 0 ? matched : data.sections;
  }, [data.sections, activeCategory]);

  const constants = data.constants;
  const tutorSharePercent =
    constants.tutor_share_percent ?? 100 - constants.platform_fee_percent;

  const updatedLabel = data.updated_at
    ? `Cập nhật: ${new Date(data.updated_at).toLocaleString('vi-VN')}`
    : 'Áp dụng theo cấu hình hệ thống hiện hành';

  return (
    <div className="policies-page-wrapper">
      {/* Breadcrumbs */}
      <div className="breadcrumbs">
        <div className="container breadcrumbs-container">
          <Link to="/">Trang chủ</Link>
          <span className="breadcrumbs-separator">/</span>
          <span className="breadcrumbs-current">{currentMeta.breadcrumb}</span>
        </div>
      </div>

      {/* Hero + Category Tabs */}
      <section className="policies-hero">
        <div className="container">
          <div className="policies-hero-badge-row">
            <span className="policies-version-badge">
              <ShieldCheck size={14} />
              <span>Phiên bản chính sách: {data.version}</span>
            </span>
            <span className="policies-updated-text">{updatedLabel}</span>
          </div>

          <h1 className="policies-hero-title">{currentMeta.title}</h1>
          <p className="policies-hero-subtitle">{currentMeta.subtitle}</p>

          <nav className="policies-nav-tabs" aria-label="Danh mục chính sách">
            <Link
              to="/policies"
              className={`policies-nav-tab ${activeCategory === 'policies' ? 'active' : ''}`}
            >
              <Scale size={16} />
              <span>Thanh toán &amp; Hoàn tiền</span>
            </Link>
            <Link
              to="/terms"
              className={`policies-nav-tab ${activeCategory === 'terms' ? 'active' : ''}`}
            >
              <FileText size={16} />
              <span>Điều khoản sử dụng</span>
            </Link>
            <Link
              to="/privacy"
              className={`policies-nav-tab ${activeCategory === 'privacy' ? 'active' : ''}`}
            >
              <Lock size={16} />
              <span>Bảo mật &amp; AI</span>
            </Link>
            <Link to="/faq" className="policies-nav-tab">
              <HelpCircle size={16} />
              <span>Hỏi đáp (FAQ)</span>
            </Link>
          </nav>
        </div>
      </section>

      {/* Main Content */}
      <section className="policies-body">
        <div className="container">
          {usedFallback && (
            <div className="policies-fallback-notice">
              Không thể kết nối máy chủ chính sách trực tiếp — đang hiển thị bản thông số chuẩn NovaLearn.
            </div>
          )}

          {/* Key Live Metrics */}
          <div className="policies-constants-grid">
            <div className="policies-constant-card">
              <div className="policies-constant-label">Chia sẻ khóa Online / Video</div>
              <div className="policies-constant-value">
                {`${tutorSharePercent}% / ${constants.platform_fee_percent}%`}
              </div>
              <div className="policies-constant-note">Gia sư nhận / Phí nền tảng</div>
            </div>

            <div className="policies-constant-card">
              <div className="policies-constant-label">Ký quỹ lớp Offline</div>
              <div className="policies-constant-value">
                {`${constants.escrow_payment_deadline_hours} giờ`}
              </div>
              <div className="policies-constant-note">
                {`Phí nhận lớp gia sư: ${constants.commission_rate_percent}% · Hoa hồng học viên: ${constants.student_commission_percent ?? 15}%`}
              </div>
            </div>

            <div className="policies-constant-card">
              <div className="policies-constant-label">Thời hạn hoàn tiền Offline</div>
              <div className="policies-constant-value">
                {`${constants.refund_window_days} ngày`}
              </div>
              <div className="policies-constant-note">
                {`Phạt lỗi HV ${constants.student_fault_penalty_percent}% / GS ${constants.tutor_fault_penalty_percent}%`}
              </div>
            </div>

            <div className="policies-constant-card">
              <div className="policies-constant-label">Điểm danh &amp; Hoàn khóa Online</div>
              <div className="policies-constant-value">
                {`${constants.attendance_late_grace_minutes} phút`}
              </div>
              <div className="policies-constant-note">
                {constants.allow_online_video_refund
                  ? 'Hoàn tiền Online/Video: Đang hỗ trợ'
                  : 'Hoàn tiền Online/Video: Không áp dụng'}
              </div>
            </div>
          </div>

          {loading ? (
            <div className="policies-section-card" style={{ textAlign: 'center', color: '#64748b' }}>
              Đang tải chi tiết quy định...
            </div>
          ) : (
            <div className="policies-sections-grid">
              {categorySections.map((section, idx) => (
                <article className="policies-section-card" key={section.id}>
                  <div className="policies-section-head">
                    <span className="policies-section-index">{idx + 1}</span>
                    <h2 className="policies-section-title">{section.title}</h2>
                  </div>
                  <p className="policies-section-content">{section.content}</p>
                </article>
              ))}
            </div>
          )}

          {/* CTA Footer */}
          <div className="policies-footer-cta">
            <div>
              <h3 style={{ margin: '0 0 4px', fontSize: 16 }}>Bạn còn thắc mắc về quy định học tập &amp; thanh toán?</h3>
              <p style={{ margin: 0, fontSize: 14, color: 'var(--text-muted)' }}>
                Xem thêm các câu hỏi thường gặp hoặc liên hệ đội ngũ hỗ trợ NovaLearn.
              </p>
            </div>
            <div className="policies-cta-links">
              <Link to="/faq" className="policies-cta-btn">
                Xem FAQ chi tiết
              </Link>
              <Link to="/contact" className="policies-cta-btn primary">
                Liên hệ hỗ trợ
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default PoliciesPage;

