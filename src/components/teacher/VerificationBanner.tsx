import React from 'react';
import { Clock, AlertTriangle, ShieldCheck, ArrowRight } from 'lucide-react';

interface VerificationBannerProps {
  status?: 'pending' | 'approved' | 'rejected' | string;
  reason?: string | null;
  onGoToProfile?: () => void;
}

export const VerificationBanner: React.FC<VerificationBannerProps> = ({
  status = 'pending',
  reason,
  onGoToProfile
}) => {
  if (status === 'approved') {
    return (
      <div className="verification-banner approved">
        <div className="banner-left">
          <div className="banner-icon approved">
            <ShieldCheck size={22} />
          </div>
          <div>
            <div className="banner-title approved">
              Tài khoản Gia sư Đối tác Đã Xác Thực
              <span className="banner-tag approved">CHÍNH THỨC</span>
            </div>
            <div className="banner-desc approved">
              Hồ sơ và bằng cấp chuyên môn của bạn đã được kiểm duyệt hợp lệ.
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (status === 'rejected') {
    const trimmedReason = reason?.trim();
    return (
      <div className="verification-banner rejected">
        <div className="banner-left">
          <div className="banner-icon rejected">
            <AlertTriangle size={22} />
          </div>
          <div>
            <div className="banner-title rejected">
              Hồ sơ Xét duyệt Chưa Đạt Yêu Cầu
              <span className="banner-tag" style={{ background: '#e11d48' }}>BỊ TỪ CHỐI</span>
            </div>
            <div className="banner-desc rejected">
              Admin đã từ chối hồ sơ của bạn. Vui lòng cập nhật lại thông tin hồ sơ hoặc bổ sung giấy tờ/chứng chỉ hợp lệ để yêu cầu duyệt lại.
              {trimmedReason && (
                <div
                  style={{
                    marginTop: '8px',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    background: 'rgba(255, 255, 255, 0.78)',
                    border: '1px solid #fda4af',
                    color: '#9f1239',
                    fontWeight: 600,
                    whiteSpace: 'pre-line',
                  }}
                >
                  Lý do từ chối của Admin: {trimmedReason}
                </div>
              )}
            </div>
          </div>
        </div>
        {onGoToProfile && (
          <button onClick={onGoToProfile} className="banner-btn rejected">
            Cập nhật ngay <ArrowRight size={14} />
          </button>
        )}
      </div>
    );
  }

  // Default: pending
  return (
    <div className="verification-banner pending">
      <div className="banner-left">
        <div className="banner-icon pending">
          <Clock size={22} />
        </div>
        <div>
          <div className="banner-title pending">
            Hồ sơ Đang Chờ Admin Xét Duyệt
            <span className="banner-tag pending">PENDING</span>
          </div>
          <div className="banner-desc pending">
            Để tài khoản được kích hoạt chính thức, vui lòng bổ sung đầy đủ Tiểu sử, Kinh nghiệm và gửi Chứng chỉ / Bằng cấp chuyên môn của bạn.
          </div>
        </div>
      </div>
      {onGoToProfile && (
        <button onClick={onGoToProfile} className="banner-btn pending">
          Cập nhật Hồ sơ <ArrowRight size={14} />
        </button>
      )}
    </div>
  );
};
