import React, { useEffect, useState } from 'react';
import { X, Copy, Check, RefreshCw, CheckCircle2, Clock, XCircle, RotateCcw } from 'lucide-react';
import { toast } from 'react-toastify';
import { paymentApi } from '../../services/paymentApi';
import { isDuplicateRequestError } from '../../services/axiosClient';
import { useActionLock } from '../../hooks/useActionLock';
import type { TransactionCategory, TransactionDirection } from '../../types/payment.types';
import {
  formatTransactionDescription,
  resolveTransactionMeta,
} from '../../utils/transactionFormatters';

export interface WalletTransactionDetailItem {
  transaction_id: string;
  type: 'deposit' | 'expense' | 'earning' | 'withdrawal';
  category?: TransactionCategory | null;
  direction?: TransactionDirection | null;
  amount: number;
  payment_method?: string;
  zalopay_order_id?: string | null;
  zalopay_trans_id?: string | null;
  status: 'pending' | 'success' | 'failed' | 'refunded';
  description: string;
  admin_note?: string | null;
  paid_at?: string | null;
  created_at: string;
}

interface TransactionDetailModalProps {
  transaction: WalletTransactionDetailItem | null;
  isExpense: boolean;
  onClose: () => void;
  onVerified?: () => void | Promise<void>;
  allowZaloPayRecheck?: boolean;
  neutralAmount?: boolean;
  userInfo?: {
    name: string;
    email?: string;
    roleLabel?: string;
  } | null;
  customTypeLabel?: string;
}

const formatVnd = (amount: number): string =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);

const formatDateTime = (isoString?: string | null): string => {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
};

function getMethodLabel(method?: string): string {
  const normalized = (method || 'wallet').toLowerCase();
  if (normalized === 'zalopay') return 'Cổng thanh toán ZaloPay';
  return 'Ví nội bộ NovaLearn';
}

export const TransactionDetailModal: React.FC<TransactionDetailModalProps> = ({
  transaction,
  isExpense,
  onClose,
  onVerified,
  allowZaloPayRecheck = true,
  neutralAmount = false,
  userInfo = null,
  customTypeLabel,
}) => {
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [isCheckingStatus, setIsCheckingStatus] = useState<boolean>(false);
  const { runWithLock } = useActionLock();

  useEffect(() => {
    if (!transaction) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [transaction, onClose]);

  if (!transaction) return null;

  const resolvedMeta = resolveTransactionMeta({
    category: transaction.category,
    direction: transaction.direction,
    type: transaction.type,
    status: transaction.status,
    payment_method: transaction.payment_method,
    description: transaction.description,
  });
  const effectiveIsExpense =
    transaction.category || transaction.direction ? resolvedMeta.isExpense : isExpense;

  const handleCopy = async (field: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      toast.success('Đã sao chép vào bộ nhớ tạm!');
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      toast.error('Không thể sao chép.');
    }
  };

  const handleRecheckZaloPay = async () => {
    if (!transaction.zalopay_order_id) return;
    await runWithLock(`recheck-zalopay-${transaction.zalopay_order_id}`, async () => {
      try {
        setIsCheckingStatus(true);
        const res = await paymentApi.verifyZaloPayOrder(transaction.zalopay_order_id!);
        if (res.success && res.data) {
          if (res.data.status === 'success') {
            toast.success(res.data.message || 'Giao dịch đã hoàn tất!');
            if (onVerified) {
              await onVerified();
            }
            onClose();
          } else if (res.data.status === 'failed') {
            toast.warning(res.data.message || 'Giao dịch đã thất bại hoặc bị hủy.');
            if (onVerified) {
              await onVerified();
            }
            onClose();
          } else {
            toast.info(res.data.message || 'Giao dịch vẫn đang chờ xử lý trên ZaloPay.');
          }
        } else {
          toast.error(res.error || 'Không thể kiểm tra trạng thái giao dịch.');
        }
      } catch (err) {
        if (isDuplicateRequestError(err)) return;
        toast.error('Lỗi kết nối khi kiểm tra trạng thái ZaloPay.');
      } finally {
        setIsCheckingStatus(false);
      }
    });
  };

  const statusConfig = {
    success: {
      label: 'Thành công',
      bg: '#ecfdf5',
      color: '#059669',
      border: '#a7f3d0',
      icon: <CheckCircle2 size={18} />,
    },
    refunded: {
      label: 'Đã hoàn tiền',
      bg: '#eff6ff',
      color: '#2563eb',
      border: '#bfdbfe',
      icon: <RotateCcw size={18} />,
    },
    pending: {
      label: 'Chờ xử lý',
      bg: '#fffbeb',
      color: '#d97706',
      border: '#fde68a',
      icon: <Clock size={18} />,
    },
    failed: {
      label: 'Thất bại',
      bg: '#fef2f2',
      color: '#dc2626',
      border: '#fecaca',
      icon: <XCircle size={18} />,
    },
  }[transaction.status];

  const canRecheckZaloPay =
    allowZaloPayRecheck &&
    (transaction.payment_method || '').toLowerCase() === 'zalopay' &&
    transaction.status === 'pending' &&
    Boolean(transaction.zalopay_order_id);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Chi tiết giao dịch"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.55)',
        backdropFilter: 'blur(3px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        zIndex: 1200,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '520px',
          background: '#ffffff',
          borderRadius: '18px',
          boxShadow: '0 24px 48px -12px rgba(15, 23, 42, 0.25)',
          overflow: 'hidden',
          border: '1px solid #e2e8f0',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '18px 22px',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 700, color: '#0f172a' }}>
            Chi tiết giao dịch
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '8px',
              border: 'none',
              background: '#f1f5f9',
              color: '#475569',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div style={{ padding: '22px' }}>
          {/* Amount & Status Highlight */}
          <div
            style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '14px',
              padding: '18px',
              textAlign: 'center',
              marginBottom: '20px',
            }}
          >
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '5px 12px',
                borderRadius: '999px',
                fontSize: '13px',
                fontWeight: 700,
                background: statusConfig.bg,
                color: statusConfig.color,
                border: `1px solid ${statusConfig.border}`,
                marginBottom: '10px',
              }}
            >
              {statusConfig.icon}
              <span>{statusConfig.label}</span>
            </div>
            <div
              style={{
                fontSize: '28px',
                fontWeight: 800,
                color:
                  transaction.status === 'failed'
                    ? '#94a3b8'
                    : neutralAmount
                      ? '#0f172a'
                      : effectiveIsExpense
                        ? '#dc2626'
                        : '#10b981',
                textDecoration: transaction.status === 'failed' ? 'line-through' : 'none',
                letterSpacing: '-0.5px',
              }}
            >
              {!neutralAmount ? (effectiveIsExpense ? '-' : '+') : ''}
              {formatVnd(Number(transaction.amount))}
            </div>
          </div>

          {/* Detail Rows */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
              <span style={{ color: '#64748b', flexShrink: 0 }}>Mã giao dịch</span>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                <span
                  style={{
                    fontFamily: 'monospace',
                    fontSize: '12.5px',
                    color: '#0f172a',
                    fontWeight: 600,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    maxWidth: '250px',
                  }}
                  title={transaction.transaction_id}
                >
                  {transaction.transaction_id}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopy('tx_id', transaction.transaction_id)}
                  title="Sao chép mã giao dịch"
                  style={{
                    border: '1px solid #e2e8f0',
                    background: '#ffffff',
                    borderRadius: '6px',
                    padding: '4px 6px',
                    cursor: 'pointer',
                    color: '#475569',
                    display: 'inline-flex',
                    alignItems: 'center',
                  }}
                >
                  {copiedField === 'tx_id' ? <Check size={13} color="#10b981" /> : <Copy size={13} />}
                </button>
              </div>
            </div>

            {transaction.zalopay_order_id && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                <span style={{ color: '#64748b', flexShrink: 0 }}>Mã đơn ZaloPay</span>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ fontFamily: 'monospace', fontSize: '13px', color: '#0068ff', fontWeight: 700 }}>
                    {transaction.zalopay_order_id}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopy('zp_order', transaction.zalopay_order_id!)}
                    title="Sao chép mã đơn ZaloPay"
                    style={{
                      border: '1px solid #e2e8f0',
                      background: '#ffffff',
                      borderRadius: '6px',
                      padding: '4px 6px',
                      cursor: 'pointer',
                      color: '#475569',
                      display: 'inline-flex',
                      alignItems: 'center',
                    }}
                  >
                    {copiedField === 'zp_order' ? <Check size={13} color="#10b981" /> : <Copy size={13} />}
                  </button>
                </div>
              </div>
            )}

            {transaction.zalopay_trans_id && (
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                <span style={{ color: '#64748b' }}>Mã đối soát ZaloPay</span>
                <span style={{ fontFamily: 'monospace', fontSize: '13px', color: '#0f172a', fontWeight: 600 }}>
                  {transaction.zalopay_trans_id}
                </span>
              </div>
            )}

            {userInfo && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                <span style={{ color: '#64748b', flexShrink: 0 }}>Người dùng</span>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontWeight: 700, color: '#0f172a' }}>
                    {userInfo.name}
                    {userInfo.roleLabel ? (
                      <span style={{ fontSize: '12px', fontWeight: 600, color: '#64748b', marginLeft: '6px' }}>
                        ({userInfo.roleLabel})
                      </span>
                    ) : null}
                  </div>
                  {userInfo.email && (
                    <div style={{ fontSize: '12px', color: '#64748b' }}>{userInfo.email}</div>
                  )}
                </div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
              <span style={{ color: '#64748b' }}>Phương thức</span>
              <span style={{ fontWeight: 600, color: '#0f172a' }}>{getMethodLabel(transaction.payment_method)}</span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
              <span style={{ color: '#64748b' }}>Loại giao dịch</span>
              <span style={{ fontWeight: 600, color: '#0f172a' }}>
                {customTypeLabel || resolvedMeta.detailLabel}
              </span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
              <span style={{ color: '#64748b' }}>Thời gian tạo</span>
              <span style={{ color: '#0f172a', fontWeight: 500 }}>{formatDateTime(transaction.created_at)}</span>
            </div>

            {transaction.paid_at && (
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                <span style={{ color: '#64748b' }}>Thời gian hoàn tất</span>
                <span style={{ color: '#0f172a', fontWeight: 500 }}>{formatDateTime(transaction.paid_at)}</span>
              </div>
            )}

            <div
              style={{
                paddingTop: '12px',
                borderTop: '1px dashed #cbd5e1',
                display: 'flex',
                flexDirection: 'column',
                gap: '4px',
              }}
            >
              <span style={{ color: '#64748b', fontSize: '13px' }}>Nội dung giao dịch</span>
              <span style={{ color: '#0f172a', fontWeight: 600, lineHeight: 1.5 }}>
                {formatTransactionDescription(transaction.description)}
              </span>
            </div>

            {transaction.admin_note && transaction.admin_note.trim() && (
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: '10px',
                  background: '#fffbeb',
                  border: '1px solid #fde68a',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px',
                }}
              >
                <span style={{ color: '#b45309', fontSize: '12.5px', fontWeight: 700 }}>
                  Ghi chú kết luận từ Admin
                </span>
                <span style={{ color: '#78350f', fontSize: '13.5px', lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
                  {transaction.admin_note.trim()}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '14px 22px',
            background: '#f8fafc',
            borderTop: '1px solid #e2e8f0',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '10px',
            flexWrap: 'wrap',
          }}
        >
          {canRecheckZaloPay && (
            <button
              type="button"
              disabled={isCheckingStatus}
              onClick={() => void handleRecheckZaloPay()}
              style={{
                padding: '9px 16px',
                borderRadius: '8px',
                border: 'none',
                background: '#0068ff',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '13px',
                cursor: isCheckingStatus ? 'not-allowed' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <RefreshCw size={14} className={isCheckingStatus ? 'animate-spin' : ''} />
              {isCheckingStatus ? 'Đang kiểm tra...' : 'Kiểm tra trạng thái ZaloPay'}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: '9px 18px',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              color: '#334155',
              fontWeight: 600,
              fontSize: '13px',
              cursor: 'pointer',
            }}
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
