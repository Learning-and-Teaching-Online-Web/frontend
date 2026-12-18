import React, { useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import axiosClient from '../../../services/axiosClient';
import { paymentApi } from '../../../services/paymentApi';
import type { PaymentGatewayConfig } from '../../../types/payment.types';
import {
  TransactionDetailModal,
  type WalletTransactionDetailItem,
} from '../../wallet/TransactionDetailModal';
import { formatTransactionDescription } from '../../../utils/transactionFormatters';
import { DollarSign, RefreshCw, ChevronLeft, ChevronRight, CreditCard, Sparkles, Eye } from 'lucide-react';

interface WalletTabProps {
  walletBalance: number;
  transactions: WalletTransactionDetailItem[];
  formatVND: (n: number) => string;
  setIsWithdrawModalOpen: (open: boolean) => void;
  loadDashboardData?: () => void | Promise<void>;
}

type DepositTabMode = 'zalopay' | 'mock';

const DEFAULT_CONFIG: PaymentGatewayConfig = {
  zalopayEnabled: true,
  mockDepositEnabled: true,
  minAmount: 1000,
  maxAmount: 100_000_000,
};

function parseDigitsToNumber(raw: string): number {
  const digits = raw.replace(/\D/g, '');
  return digits ? Number(digits) : 0;
}

function formatAmountInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').replace(/^0+/, '');
  if (!digits) return '';
  return Number(digits).toLocaleString('vi-VN');
}

function renderMethodBadge(method?: string): React.ReactNode {
  const normalized = (method || 'wallet').toLowerCase();
  if (normalized === 'zalopay') {
    return (
      <span
        style={{
          display: 'inline-block',
          padding: '2px 8px',
          borderRadius: '999px',
          fontSize: '11px',
          fontWeight: 700,
          background: '#eff6ff',
          color: '#0068ff',
          border: '1px solid #bfdbfe',
          whiteSpace: 'nowrap',
        }}
      >
        ZaloPay
      </span>
    );
  }
  if (normalized === 'mock') {
    return (
      <span
        style={{
          display: 'inline-block',
          padding: '2px 8px',
          borderRadius: '999px',
          fontSize: '11px',
          fontWeight: 600,
          background: '#f1f5f9',
          color: '#475569',
          border: '1px solid #cbd5e1',
          whiteSpace: 'nowrap',
        }}
      >
        Mock Dev
      </span>
    );
  }
  return (
    <span
      style={{
        display: 'inline-block',
        padding: '2px 8px',
        borderRadius: '999px',
        fontSize: '11px',
        fontWeight: 600,
        background: '#eef2ff',
        color: '#4f46e5',
        border: '1px solid #c7d2fe',
        whiteSpace: 'nowrap',
      }}
    >
      Ví nội bộ
    </span>
  );
}

interface ClassifiedTeacherTx {
  label: string;
  isDeposit: boolean;
  color: string;
  bg: string;
  border: string;
}

function classifyTeacherTransaction(tx: WalletTransactionDetailItem): ClassifiedTeacherTx {
  const lowerDesc = (tx.description || '').toLowerCase();
  const method = (tx.payment_method || '').toLowerCase();

  if (tx.type === 'withdrawal' || lowerDesc.includes('rút tiền')) {
    return {
      label: 'Rút tiền',
      isDeposit: false,
      color: '#b45309',
      bg: '#fffbeb',
      border: '#fde68a',
    };
  }

  if (tx.status === 'refunded' || lowerDesc.includes('hoàn tiền') || lowerDesc.includes('hoàn phí')) {
    return {
      label: 'Hoàn tiền',
      isDeposit: true,
      color: '#2563eb',
      bg: '#eff6ff',
      border: '#bfdbfe',
    };
  }

  if (lowerDesc.includes('nạp tiền') || method === 'zalopay' || method === 'mock') {
    return {
      label: 'Nạp tiền',
      isDeposit: true,
      color: '#047857',
      bg: '#ecfdf5',
      border: '#a7f3d0',
    };
  }

  if (tx.type === 'expense' || lowerDesc.includes('phí nhận lớp') || lowerDesc.includes('khấu trừ')) {
    return {
      label: 'Phí nhận lớp',
      isDeposit: false,
      color: '#dc2626',
      bg: '#fef2f2',
      border: '#fecaca',
    };
  }

  return {
    label: 'Thu nhập',
    isDeposit: true,
    color: '#059669',
    bg: '#ecfdf5',
    border: '#a7f3d0',
  };
}

export const WalletTab: React.FC<WalletTabProps> = ({
  walletBalance,
  transactions,
  formatVND,
  setIsWithdrawModalOpen,
  loadDashboardData,
}) => {
  const [depositAmountText, setDepositAmountText] = useState<string>('');
  const [isCustomAmountFocused, setIsCustomAmountFocused] = useState<boolean>(false);
  const [depositMode, setDepositMode] = useState<DepositTabMode>('zalopay');
  const [gatewayConfig, setGatewayConfig] = useState<PaymentGatewayConfig>(DEFAULT_CONFIG);
  const [isDepositing, setIsDepositing] = useState<boolean>(false);
  const [selectedTx, setSelectedTx] = useState<{
    tx: WalletTransactionDetailItem;
    isExpense: boolean;
  } | null>(null);
  const amountInputRef = useRef<HTMLInputElement | null>(null);

  const PRESET_AMOUNTS = [500000, 1000000, 2000000, 5000000];
  const depositAmount = parseDigitsToNumber(depositAmountText);
  const isCustomAmountActive =
    isCustomAmountFocused || (depositAmount > 0 && !PRESET_AMOUNTS.includes(depositAmount));

  // Pagination states (5 items per page)
  const [currentPage, setCurrentPage] = useState<number>(1);
  const ITEMS_PER_PAGE = 5;

  useEffect(() => {
    let active = true;
    paymentApi
      .getConfig()
      .then((res) => {
        if (!active || !res.success || !res.data) return;
        setGatewayConfig(res.data);
        if (!res.data.zalopayEnabled && res.data.mockDepositEnabled) {
          setDepositMode('mock');
        } else if (!res.data.mockDepositEnabled) {
          setDepositMode('zalopay');
        }
      })
      .catch(() => {
        // Fallback silently
      });
    return () => {
      active = false;
    };
  }, []);

  const totalPages = Math.ceil((transactions?.length || 0) / ITEMS_PER_PAGE);
  const paginatedTransactions = (transactions || []).slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const handleDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!depositAmount || !Number.isInteger(depositAmount) || depositAmount < gatewayConfig.minAmount) {
      toast.error(`Số tiền nạp tối thiểu là ${formatVND(gatewayConfig.minAmount)}`);
      return;
    }
    if (depositAmount > gatewayConfig.maxAmount) {
      toast.error(`Số tiền nạp tối đa là ${formatVND(gatewayConfig.maxAmount)}`);
      return;
    }

    if (depositMode === 'zalopay') {
      try {
        setIsDepositing(true);
        const res = await paymentApi.createZaloPayOrder({
          purpose: 'wallet_deposit',
          amount: depositAmount,
        });
        if (res.success && res.data?.orderUrl) {
          toast.info('Đang chuyển hướng sang cổng thanh toán ZaloPay...');
          window.location.href = res.data.orderUrl;
          return;
        }
        toast.error(res.error || 'Không thể khởi tạo giao dịch ZaloPay.');
      } catch (err: unknown) {
        const msg =
          typeof err === 'object' && err !== null && 'response' in err
            ? (err as { response?: { data?: { error?: string; message?: string } } }).response?.data?.error ||
              (err as { response?: { data?: { message?: string } } }).response?.data?.message
            : undefined;
        toast.error(msg || 'Có lỗi xảy ra khi kết nối cổng ZaloPay.');
      } finally {
        setIsDepositing(false);
      }
      return;
    }

    // Mock deposit fallback (Dev/Demo)
    try {
      setIsDepositing(true);
      const res = await axiosClient.post('/tutors/wallet/deposit', { amount: depositAmount });
      toast.success(res.data.message || 'Nạp tiền vào ví thành công!');
      setDepositAmountText('');
      if (loadDashboardData) {
        await loadDashboardData();
      }
    } catch (err: unknown) {
      console.error('Error depositing to wallet:', err);
      const msg =
        typeof err === 'object' && err !== null && 'response' in err
          ? (err as { response?: { data?: { error?: string; message?: string } } }).response?.data?.error ||
            (err as { response?: { data?: { message?: string } } }).response?.data?.message
          : undefined;
      toast.error(msg || 'Có lỗi xảy ra khi nạp tiền.');
    } finally {
      setIsDepositing(false);
    }
  };

  const setQuickAmount = (val: number) => {
    setDepositAmountText(val.toLocaleString('vi-VN'));
  };

  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px', marginBottom: '25px' }}>
        {/* WALLET CARD INFO */}
        <div className="section-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <div className="wallet-card" style={{ height: '100%', minHeight: '140px', boxSizing: 'border-box' }}>
            <div className="wallet-details">
              <span className="wallet-label">Số dư ví khả dụng (VND)</span>
              <span className="wallet-balance">{formatVND(walletBalance)}</span>
            </div>
            <button
              className="btn-primary-db"
              style={{ background: 'white', color: '#1e1b4b', boxShadow: 'none' }}
              onClick={() => setIsWithdrawModalOpen(true)}
            >
              Yêu cầu rút tiền
            </button>
          </div>
        </div>

        {/* DEPOSIT FORM (ZaloPay + Mock Dev fallback) */}
        <div id="wallet-deposit-section" className="section-card" style={{ transition: 'all 0.3s ease' }}>
          <div style={{ display: 'flex', gap: '8px', marginBottom: '14px' }}>
            <button
              type="button"
              onClick={() => setDepositMode('zalopay')}
              disabled={!gatewayConfig.zalopayEnabled}
              style={{
                flex: 1,
                padding: '9px 12px',
                borderRadius: '10px',
                fontSize: '13px',
                fontWeight: 700,
                cursor: gatewayConfig.zalopayEnabled ? 'pointer' : 'not-allowed',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                border: depositMode === 'zalopay' ? '1.5px solid #0068ff' : '1px solid #cbd5e1',
                background: depositMode === 'zalopay' ? '#eff6ff' : '#f8fafc',
                color: depositMode === 'zalopay' ? '#0068ff' : '#64748b',
              }}
            >
              <CreditCard size={15} />
              Nạp qua ZaloPay
            </button>

            {gatewayConfig.mockDepositEnabled && (
              <button
                type="button"
                onClick={() => setDepositMode('mock')}
                style={{
                  padding: '9px 12px',
                  borderRadius: '10px',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '5px',
                  border: depositMode === 'mock' ? '1.5px solid #10b981' : '1px solid #cbd5e1',
                  background: depositMode === 'mock' ? '#ecfdf5' : '#f8fafc',
                  color: depositMode === 'mock' ? '#059669' : '#64748b',
                }}
              >
                <Sparkles size={14} />
                Mock (Dev)
              </button>
            )}
          </div>

          <form onSubmit={handleDeposit}>
            <div style={{ display: 'flex', gap: '10px', marginBottom: '12px' }}>
              <div style={{ position: 'relative', flex: 1 }}>
                <DollarSign
                  size={18}
                  style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }}
                />
                <input
                  ref={amountInputRef}
                  type="text"
                  inputMode="numeric"
                  placeholder="Nhập số tiền nạp"
                  value={depositAmountText}
                  disabled={isDepositing}
                  onFocus={() => setIsCustomAmountFocused(true)}
                  onBlur={() => setIsCustomAmountFocused(false)}
                  onChange={(e) => setDepositAmountText(formatAmountInput(e.target.value))}
                  style={{
                    width: '100%',
                    padding: '10px 14px 10px 38px',
                    borderRadius: '8px',
                    border: `1.5px solid ${isCustomAmountFocused ? '#0068ff' : '#cbd5e1'}`,
                    fontSize: '14px',
                    fontWeight: 600,
                    outline: 'none',
                    boxSizing: 'border-box',
                    transition: 'border-color 0.15s ease',
                  }}
                  required
                />
              </div>
              <button
                type="submit"
                disabled={isDepositing}
                style={{
                  padding: '10px 20px',
                  background: depositMode === 'zalopay' ? '#0068ff' : '#10b981',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '8px',
                  fontWeight: 700,
                  fontSize: '14px',
                  cursor: isDepositing ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  boxShadow:
                    depositMode === 'zalopay'
                      ? '0 2px 6px rgba(0, 104, 255, 0.25)'
                      : '0 2px 6px rgba(16, 185, 129, 0.2)',
                  whiteSpace: 'nowrap',
                }}
              >
                {isDepositing ? <RefreshCw className="animate-spin" size={16} /> : null}
                {isDepositing ? 'Đang xử lý...' : depositMode === 'zalopay' ? 'Nạp ZaloPay' : 'Nạp giả lập'}
              </button>
            </div>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {PRESET_AMOUNTS.map((val) => (
                <button
                  key={val}
                  type="button"
                  disabled={isDepositing}
                  onClick={() => {
                    setQuickAmount(val);
                    setIsCustomAmountFocused(false);
                  }}
                  style={{
                    padding: '6px 12px',
                    background: depositAmount === val ? '#eff6ff' : '#f1f5f9',
                    border: depositAmount === val ? '1px solid #0068ff' : '1px solid #e2e8f0',
                    borderRadius: '6px',
                    fontSize: '12px',
                    fontWeight: 600,
                    color: depositAmount === val ? '#0068ff' : '#475569',
                    cursor: 'pointer',
                  }}
                >
                  +{val >= 1000000 ? `${val / 1000000}M` : `${val / 1000}K`}
                </button>
              ))}
              <button
                type="button"
                disabled={isDepositing}
                onClick={() => {
                  setDepositAmountText('');
                  setIsCustomAmountFocused(true);
                  amountInputRef.current?.focus();
                }}
                style={{
                  padding: '6px 12px',
                  background: isCustomAmountActive ? '#eff6ff' : '#f1f5f9',
                  border: isCustomAmountActive ? '1px solid #0068ff' : '1px solid #e2e8f0',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: 600,
                  color: isCustomAmountActive ? '#0068ff' : '#475569',
                  cursor: 'pointer',
                }}
              >
                Số tiền khác
              </button>
            </div>
          </form>
        </div>
      </div>

      <div className="section-card">
        <div className="section-header">
          <h2>Lịch sử biến động số dư tài khoản</h2>
        </div>

        <div className="table-responsive">
          <table className="db-table">
            <thead>
              <tr>
                <th>Mã giao dịch</th>
                <th>Phương thức</th>
                <th>Loại giao dịch</th>
                <th>Số tiền</th>
                <th>Nội dung chi tiết</th>
                <th>Ngày tạo</th>
                <th>Trạng thái</th>
                <th style={{ textAlign: 'center' }}>Chi tiết</th>
              </tr>
            </thead>
            <tbody>
              {paginatedTransactions.map((tx) => {
                const txMeta = classifyTeacherTransaction(tx);
                const isDeposit = txMeta.isDeposit;
                const isExpense = !isDeposit;
                const isSuccessful = tx.status === 'success' || tx.status === 'refunded';
                const isFailed = tx.status === 'failed';
                return (
                  <tr key={tx.transaction_id}>
                    <td style={{ fontFamily: 'monospace', fontWeight: 600, whiteSpace: 'nowrap' }}>
                      <div>{tx.transaction_id.slice(0, 8)}...</div>
                      {tx.zalopay_order_id && (
                        <div style={{ fontSize: '11px', color: '#0068ff', fontWeight: 500 }}>{tx.zalopay_order_id}</div>
                      )}
                    </td>
                    <td>{renderMethodBadge(tx.payment_method)}</td>
                    <td>
                      <span
                        style={{
                          display: 'inline-block',
                          padding: '3px 9px',
                          borderRadius: '999px',
                          fontSize: '12px',
                          fontWeight: 600,
                          color: isFailed ? '#94a3b8' : txMeta.color,
                          background: isFailed ? '#f1f5f9' : txMeta.bg,
                          border: `1px solid ${isFailed ? '#e2e8f0' : txMeta.border}`,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {txMeta.label}
                      </span>
                    </td>
                    <td
                      style={{
                        fontWeight: 700,
                        color: isFailed ? '#94a3b8' : isDeposit ? '#10b981' : '#dc2626',
                        textDecoration: isFailed ? 'line-through' : 'none',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {isDeposit ? '+' : '-'}
                      {formatVND(Number(tx.amount))}
                    </td>
                    <td>{formatTransactionDescription(tx.description)}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{new Date(tx.created_at).toLocaleDateString('vi-VN')}</td>
                    <td>
                      <span
                        className={`badge badge-${isSuccessful ? 'confirmed' : tx.status === 'pending' ? 'pending' : 'draft'}`}
                        style={{ whiteSpace: 'nowrap' }}
                      >
                        {isSuccessful ? 'Thành công' : tx.status === 'pending' ? 'Đang xử lý' : 'Thất bại'}
                      </span>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <button
                        type="button"
                        onClick={() => setSelectedTx({ tx, isExpense })}
                        style={{
                          padding: '5px 10px',
                          borderRadius: '7px',
                          border: '1px solid #cbd5e1',
                          background: '#ffffff',
                          color: '#334155',
                          fontSize: '12px',
                          fontWeight: 600,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        <Eye size={13} />
                        Xem
                      </button>
                    </td>
                  </tr>
                );
              })}
              {transactions.length === 0 && (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '30px', color: 'var(--text-light)' }}>
                    Chưa phát sinh giao dịch nào.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* PAGINATION CONTROLS */}
        {totalPages > 1 && (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px', marginTop: '20px', flexWrap: 'wrap' }}>
            <button
              type="button"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '4px',
                padding: '6px 12px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                background: currentPage === 1 ? '#f1f5f9' : '#ffffff',
                color: currentPage === 1 ? '#94a3b8' : '#334155',
                cursor: currentPage === 1 ? 'not-allowed' : 'pointer',
                fontWeight: 600,
                fontSize: '0.85rem',
                transition: 'all 0.15s ease',
              }}
            >
              <ChevronLeft size={16} /> Trang trước
            </button>

            {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((page) => (
              <button
                key={page}
                type="button"
                onClick={() => setCurrentPage(page)}
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '6px',
                  border: page === currentPage ? 'none' : '1px solid #cbd5e1',
                  background: page === currentPage ? '#6366f1' : '#ffffff',
                  color: page === currentPage ? '#ffffff' : '#334155',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
              >
                {page}
              </button>
            ))}

            <button
              type="button"
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '4px',
                padding: '6px 12px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                background: currentPage === totalPages ? '#f1f5f9' : '#ffffff',
                color: currentPage === totalPages ? '#94a3b8' : '#334155',
                cursor: currentPage === totalPages ? 'not-allowed' : 'pointer',
                fontWeight: 600,
                fontSize: '0.85rem',
                transition: 'all 0.15s ease',
              }}
            >
              Trang sau <ChevronRight size={16} />
            </button>
          </div>
        )}
      </div>

      {/* Transaction Detail Modal */}
      <TransactionDetailModal
        transaction={selectedTx?.tx || null}
        isExpense={selectedTx?.isExpense || false}
        onClose={() => setSelectedTx(null)}
        onVerified={loadDashboardData}
      />
    </div>
  );
};
