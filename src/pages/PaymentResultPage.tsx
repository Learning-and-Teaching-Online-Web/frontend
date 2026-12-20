import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  Wallet,
  BookOpen,
  ArrowLeft,
  ShieldCheck,
} from 'lucide-react';
import { paymentApi } from '../services/paymentApi';
import authStorage from '../utils/authStorage';
import type { VerifyZaloPayOrderData } from '../types/payment.types';

type ViewPhase = 'verifying' | 'success' | 'pending' | 'failed' | 'error';

function extractErrorMessage(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null) {
    const candidate = err as { response?: { data?: { error?: string; message?: string } }; message?: string };
    if (candidate.response?.data?.error) return candidate.response.data.error;
    if (candidate.response?.data?.message) return candidate.response.data.message;
    if (candidate.message) return candidate.message;
  }
  return fallback;
}

const formatVnd = (amount: number): string =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);

const PaymentResultPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const appTransId = searchParams.get('apptransid') || searchParams.get('app_trans_id') || '';
  const redirectStatus = searchParams.get('status');
  const userRole = authStorage.getUserRole();

  const [phase, setPhase] = useState<ViewPhase>('verifying');
  const [result, setResult] = useState<VerifyZaloPayOrderData | null>(null);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [isRetrying, setIsRetrying] = useState<boolean>(false);

  const verifyOrder = useCallback(async (isManualRetry = false) => {
    if (!appTransId) {
      setPhase('error');
      setErrorMessage('Không tìm thấy mã giao dịch ZaloPay (apptransid) trong đường dẫn trả về.');
      return;
    }

    if (isManualRetry) {
      setIsRetrying(true);
    } else {
      setPhase('verifying');
    }

    try {
      const response = await paymentApi.verifyZaloPayOrder(appTransId);
      if (response.success && response.data) {
        setResult(response.data);
        setPhase(response.data.status);
        setErrorMessage('');
      } else {
        setPhase('error');
        setErrorMessage(response.error || 'Không thể xác minh trạng thái giao dịch.');
      }
    } catch (err: unknown) {
      setPhase('error');
      setErrorMessage(extractErrorMessage(err, 'Lỗi kết nối khi xác minh giao dịch ZaloPay.'));
    } finally {
      setIsRetrying(false);
    }
  }, [appTransId]);

  useEffect(() => {
    void verifyOrder(false);
  }, [verifyOrder]);

  const walletDashboardPath =
    userRole === 'tutor' ? '/teacher/dashboard?tab=wallet' : '/student/dashboard?tab=wallet';

  const handlePrimaryNavigation = () => {
    if (result?.purpose === 'course_booking' && result.courseId) {
      navigate(`/courses/${result.courseId}`);
      return;
    }
    navigate(walletDashboardPath);
  };

  return (
    <div style={{ minHeight: 'calc(100vh - 140px)', display: 'flex', flexDirection: 'column', background: '#f8fafc' }}>
      <main
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '48px 16px',
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: '540px',
            background: '#ffffff',
            borderRadius: '20px',
            border: '1px solid #e2e8f0',
            boxShadow: '0 20px 40px -15px rgba(15, 23, 42, 0.12)',
            padding: '36px 32px',
            textAlign: 'center',
          }}
        >
          {/* Icon Header */}
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '20px' }}>
            {phase === 'verifying' && (
              <div
                style={{
                  width: '76px',
                  height: '76px',
                  borderRadius: '50%',
                  background: '#eff6ff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <RefreshCw size={38} color="#2563eb" className="animate-spin" />
              </div>
            )}
            {phase === 'success' && (
              <div
                style={{
                  width: '76px',
                  height: '76px',
                  borderRadius: '50%',
                  background: '#ecfdf5',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <CheckCircle2 size={44} color="#10b981" />
              </div>
            )}
            {phase === 'pending' && (
              <div
                style={{
                  width: '76px',
                  height: '76px',
                  borderRadius: '50%',
                  background: '#fffbeb',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Clock size={42} color="#f59e0b" />
              </div>
            )}
            {(phase === 'failed' || phase === 'error') && (
              <div
                style={{
                  width: '76px',
                  height: '76px',
                  borderRadius: '50%',
                  background: '#fef2f2',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <XCircle size={44} color="#ef4444" />
              </div>
            )}
          </div>

          {/* Title & Description */}
          <h1 style={{ fontSize: '24px', fontWeight: 800, color: '#0f172a', margin: '0 0 10px 0' }}>
            {phase === 'verifying' && 'Đang xác minh giao dịch ZaloPay...'}
            {phase === 'success' && 'Thanh toán thành công!'}
            {phase === 'pending' && 'Giao dịch đang chờ xử lý'}
            {phase === 'failed' && 'Thanh toán chưa hoàn tất'}
            {phase === 'error' && 'Không thể xác minh giao dịch'}
          </h1>

          <p style={{ fontSize: '15px', color: '#475569', lineHeight: 1.6, margin: '0 0 24px 0' }}>
            {phase === 'verifying' &&
              'Hệ thống đang đối soát trực tiếp với cổng ZaloPay. Vui lòng không đóng trình duyệt.'}
            {phase !== 'verifying' && (result?.message || errorMessage)}
          </p>

          {/* Transaction Summary Box */}
          {(result || appTransId) && (
            <div
              style={{
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: '14px',
                padding: '18px 20px',
                textAlign: 'left',
                marginBottom: '26px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
                fontSize: '14px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                <span style={{ color: '#64748b' }}>Cổng thanh toán</span>
                <span style={{ fontWeight: 700, color: '#0068ff' }}>ZaloPay</span>
              </div>

              {appTransId && (
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                  <span style={{ color: '#64748b' }}>Mã đơn hàng</span>
                  <span style={{ fontFamily: 'monospace', fontWeight: 600, color: '#0f172a' }}>
                    {appTransId}
                  </span>
                </div>
              )}

              {result?.zpTransId && (
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                  <span style={{ color: '#64748b' }}>Mã giao dịch ZaloPay</span>
                  <span style={{ fontFamily: 'monospace', fontWeight: 600, color: '#0f172a' }}>
                    {result.zpTransId}
                  </span>
                </div>
              )}

              {result && (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                    <span style={{ color: '#64748b' }}>Mục đích</span>
                    <span style={{ fontWeight: 600, color: '#0f172a' }}>
                      {result.purpose === 'course_booking'
                        ? 'Thanh toán trực tiếp khóa học'
                        : 'Nạp tiền vào Ví nội bộ'}
                    </span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                    <span style={{ color: '#64748b' }}>Số tiền</span>
                    <span
                      style={{
                        fontWeight: 800,
                        color:
                          phase === 'success'
                            ? '#10b981'
                            : phase === 'pending'
                              ? '#d97706'
                              : '#64748b',
                        fontSize: '16px',
                      }}
                    >
                      {formatVnd(result.amount)}
                    </span>
                  </div>

                  {result.walletBalance !== null && result.purpose === 'wallet_deposit' && (
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: '12px',
                        paddingTop: '10px',
                        borderTop: '1px dashed #cbd5e1',
                      }}
                    >
                      <span style={{ color: '#64748b' }}>Số dư ví mới</span>
                      <span style={{ fontWeight: 800, color: '#4f46e5', fontSize: '16px' }}>
                        {formatVnd(result.walletBalance)}
                      </span>
                    </div>
                  )}
                </>
              )}

              {redirectStatus && phase === 'failed' && (
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                  <span style={{ color: '#64748b' }}>Mã phản hồi cổng</span>
                  <span style={{ fontFamily: 'monospace', color: '#ef4444' }}>{redirectStatus}</span>
                </div>
              )}
            </div>
          )}

          {/* Action Buttons */}
          <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
            {phase === 'pending' && (
              <button
                type="button"
                disabled={isRetrying}
                onClick={() => void verifyOrder(true)}
                style={{
                  padding: '12px 22px',
                  borderRadius: '10px',
                  border: 'none',
                  background: '#0068ff',
                  color: '#ffffff',
                  fontWeight: 700,
                  fontSize: '14px',
                  cursor: isRetrying ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <RefreshCw size={16} className={isRetrying ? 'animate-spin' : ''} />
                {isRetrying ? 'Đang kiểm tra...' : 'Kiểm tra lại trạng thái'}
              </button>
            )}

            {phase === 'success' && (
              <button
                type="button"
                onClick={handlePrimaryNavigation}
                style={{
                  padding: '12px 24px',
                  borderRadius: '10px',
                  border: 'none',
                  background: 'linear-gradient(135deg, #10b981, #059669)',
                  color: '#ffffff',
                  fontWeight: 700,
                  fontSize: '14px',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  boxShadow: '0 6px 14px -3px rgba(16, 185, 129, 0.4)',
                }}
              >
                {result?.purpose === 'course_booking' ? (
                  <>
                    <BookOpen size={17} /> Vào khóa học ngay
                  </>
                ) : (
                  <>
                    <Wallet size={17} /> Quay về Ví cá nhân
                  </>
                )}
              </button>
            )}

            {(phase === 'failed' || phase === 'error') && (
              <button
                type="button"
                onClick={() => void verifyOrder(true)}
                disabled={isRetrying || !appTransId}
                style={{
                  padding: '12px 20px',
                  borderRadius: '10px',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#0f172a',
                  fontWeight: 600,
                  fontSize: '14px',
                  cursor: !appTransId ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <RefreshCw size={16} /> Thử kiểm tra lại
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                navigate(
                  phase === 'success' && result?.purpose !== 'course_booking' ? '/' : walletDashboardPath
                )
              }
              style={{
                padding: '12px 20px',
                borderRadius: '10px',
                border: '1px solid #cbd5e1',
                background: '#f8fafc',
                color: '#334155',
                fontWeight: 600,
                fontSize: '14px',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <ArrowLeft size={16} />{' '}
              {phase === 'success' && result?.purpose !== 'course_booking'
                ? 'Về trang chủ'
                : 'Về trang quản lý Ví'}
            </button>
          </div>

          <div
            style={{
              marginTop: '24px',
              paddingTop: '16px',
              borderTop: '1px solid #f1f5f9',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              fontSize: '12px',
              color: '#94a3b8',
            }}
          >
            <ShieldCheck size={14} />
            <span>Giao dịch được bảo mật bằng chữ ký số HMAC-SHA256 chuẩn ZaloPay v2</span>
          </div>
        </div>
      </main>
    </div>
  );
};

export default PaymentResultPage;
