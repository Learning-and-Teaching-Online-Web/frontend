import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Wallet, CreditCard, DollarSign, RefreshCw, Sparkles, Eye, Search, X } from 'lucide-react';
import { toast } from 'react-toastify';
import { paymentApi } from '../../../services/paymentApi';
import { isDuplicateRequestError } from '../../../services/axiosClient';
import { useActionLock } from '../../../hooks/useActionLock';
import type { PaymentGatewayConfig } from '../../../types/payment.types';
import {
  TransactionDetailModal,
  type WalletTransactionDetailItem,
} from '../../wallet/TransactionDetailModal';
import {
  formatTransactionDescription,
  resolveTransactionMeta,
} from '../../../utils/transactionFormatters';

interface WalletTabProps {
  balance: number;
  transactions: WalletTransactionDetailItem[];
  onDeposit: (amount: number) => Promise<boolean>;
  onRefreshWallet?: () => void | Promise<void>;
  formatDate: (isoString: string) => string;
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
        }}
      >
        ZaloPay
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
      }}
    >
      Ví nội bộ
    </span>
  );
}

export const WalletTab: React.FC<WalletTabProps> = ({
  balance,
  transactions,
  onDeposit,
  onRefreshWallet,
  formatDate,
}) => {
  const [depositAmountText, setDepositAmountText] = useState<string>('');
  const [isCustomAmountFocused, setIsCustomAmountFocused] = useState<boolean>(false);
  const [depositMode, setDepositMode] = useState<DepositTabMode>('zalopay');
  const [gatewayConfig, setGatewayConfig] = useState<PaymentGatewayConfig>(DEFAULT_CONFIG);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const { runWithLock } = useActionLock();
  const [selectedTx, setSelectedTx] = useState<{
    tx: WalletTransactionDetailItem;
    isExpense: boolean;
  } | null>(null);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [directionFilter, setDirectionFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'success' | 'pending' | 'refunded' | 'failed'>('all');
  const amountInputRef = useRef<HTMLInputElement | null>(null);

  const filteredTransactions = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return (transactions || []).filter((tx) => {
      const txMeta = resolveTransactionMeta({
        category: tx.category,
        direction: tx.direction,
        type: tx.type,
        status: tx.status,
        payment_method: tx.payment_method,
        description: tx.description,
        userRole: 'student',
      });

      if (directionFilter === 'income' && txMeta.isExpense) return false;
      if (directionFilter === 'expense' && !txMeta.isExpense) return false;
      if (statusFilter !== 'all' && tx.status !== statusFilter) return false;

      if (query) {
        const haystacks = [
          tx.transaction_id,
          tx.zalopay_order_id || '',
          tx.description || '',
          formatTransactionDescription(tx.description),
          txMeta.shortLabel,
        ];
        return haystacks.some((item) => item.toLowerCase().includes(query));
      }

      return true;
    });
  }, [transactions, searchTerm, directionFilter, statusFilter]);

  const hasActiveFilters = searchTerm.trim() !== '' || directionFilter !== 'all' || statusFilter !== 'all';

  const PRESET_AMOUNTS = [100000, 200000, 500000, 1000000];
  const depositAmount = parseDigitsToNumber(depositAmountText);
  const isCustomAmountActive =
    isCustomAmountFocused || (depositAmount > 0 && !PRESET_AMOUNTS.includes(depositAmount));
  const isDepositMethodDisabled =
    (depositMode === 'zalopay' && !gatewayConfig.zalopayEnabled) ||
    (depositMode === 'mock' && !gatewayConfig.mockDepositEnabled);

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
        // Fallback to default config silently
      });
    return () => {
      active = false;
    };
  }, []);

  const formatPrice = (value: number): string => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value);
  };

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setDepositAmountText(formatAmountInput(e.target.value));
  };

  const handleDepositSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!Number.isInteger(depositAmount) || depositAmount < gatewayConfig.minAmount) {
      toast.error(`Số tiền nạp tối thiểu là ${formatPrice(gatewayConfig.minAmount)}.`);
      return;
    }
    if (depositAmount > gatewayConfig.maxAmount) {
      toast.error(`Số tiền nạp tối đa là ${formatPrice(gatewayConfig.maxAmount)}.`);
      return;
    }

    await runWithLock('student-wallet-deposit', async () => {
      if (depositMode === 'zalopay') {
        try {
          setIsSubmitting(true);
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
          if (isDuplicateRequestError(err)) return;
          const msg =
            typeof err === 'object' && err !== null && 'response' in err
              ? (err as { response?: { data?: { error?: string } } }).response?.data?.error
              : undefined;
          toast.error(msg || 'Không thể kết nối tới cổng ZaloPay.');
        } finally {
          setIsSubmitting(false);
        }
        return;
      }

      // Nạp trực tiếp vào ví nội bộ
      try {
        setIsSubmitting(true);
        const success = await onDeposit(depositAmount);
        if (success) {
          toast.success(`Đã nạp thành công ${formatPrice(depositAmount)} vào ví!`);
          setDepositAmountText('');
        }
      } catch (err: unknown) {
        if (isDuplicateRequestError(err)) return;
        console.error(err);
        toast.error('Nạp tiền thất bại.');
      } finally {
        setIsSubmitting(false);
      }
    });
  };

  return (
    <div>
      <div className="content-header">
        <h2>Ví cá nhân & Thanh toán</h2>
        <span style={{ fontSize: '14px', color: 'var(--text-muted)' }}>
          Quản lý số dư, nạp tiền qua ZaloPay và thực hiện thanh toán học phí
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '24px', marginBottom: '30px' }}>
        {/* Balance Card */}
        <div
          style={{
            background: 'linear-gradient(135deg, #4f46e5 0%, #312e81 100%)',
            color: 'white',
            padding: '24px',
            borderRadius: '16px',
            boxShadow: '0 10px 15px -3px rgba(79, 70, 229, 0.3)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <span style={{ fontSize: '14px', opacity: 0.85, fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Số dư ví hiện tại
            </span>
            <h3 style={{ fontSize: '32px', fontWeight: 800, margin: '8px 0 0 0', color: 'white', fontFamily: 'var(--outfit)' }}>
              {formatPrice(balance)}
            </h3>
            <span style={{ fontSize: '12px', opacity: 0.75, display: 'block', marginTop: '12px' }}>
              Đơn vị tiền tệ: VND (Việt Nam Đồng)
            </span>
          </div>
          <div
            style={{
              width: '64px',
              height: '64px',
              borderRadius: '50%',
              background: 'rgba(255, 255, 255, 0.15)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Wallet size={32} color="#ffffff" />
          </div>
        </div>

        {/* Deposit Card */}
        <div
          style={{
            background: 'white',
            padding: '24px',
            borderRadius: '16px',
            border: '1px solid var(--border)',
            boxShadow: 'var(--shadow)',
          }}
        >
          {/* Method Switcher */}
          <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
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
                border: depositMode === 'zalopay' ? '1.5px solid #0068ff' : '1px solid var(--border)',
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
                  border: depositMode === 'mock' ? '1.5px solid #6366f1' : '1px solid var(--border)',
                  background: depositMode === 'mock' ? '#eef2ff' : '#f8fafc',
                  color: depositMode === 'mock' ? '#4f46e5' : '#64748b',
                }}
              >
                <Sparkles size={14} />
                Nạp trực tiếp
              </button>
            )}
          </div>

          <form onSubmit={handleDepositSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-dark)' }}>
                Nhập số tiền nạp (VND) *
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  ref={amountInputRef}
                  type="text"
                  inputMode="numeric"
                  placeholder="Nhập số tiền nạp"
                  required
                  value={depositAmountText}
                  disabled={isSubmitting}
                  onFocus={() => setIsCustomAmountFocused(true)}
                  onBlur={() => setIsCustomAmountFocused(false)}
                  onChange={handleAmountChange}
                  style={{
                    width: '100%',
                    padding: '10px 12px 10px 36px',
                    border: `1.5px solid ${isCustomAmountFocused ? '#0068ff' : 'var(--border)'}`,
                    borderRadius: '8px',
                    outline: 'none',
                    fontSize: '15px',
                    fontWeight: 600,
                    boxSizing: 'border-box',
                    transition: 'border-color 0.15s ease',
                  }}
                />
                <DollarSign
                  size={16}
                  color="var(--text-muted)"
                  style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }}
                />
              </div>
            </div>

            {/* Quick Fill Buttons */}
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {PRESET_AMOUNTS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => {
                    setDepositAmountText(amt.toLocaleString('vi-VN'));
                    setIsCustomAmountFocused(false);
                  }}
                  style={{
                    padding: '6px 12px',
                    fontSize: '12px',
                    fontWeight: 600,
                    borderRadius: '6px',
                    background: depositAmount === amt ? 'var(--primary-light)' : 'var(--bg-light)',
                    color: depositAmount === amt ? 'var(--primary)' : 'var(--text-main)',
                    border: `1px solid ${depositAmount === amt ? 'var(--primary)' : 'var(--border)'}`,
                    cursor: 'pointer',
                  }}
                >
                  +{amt.toLocaleString('vi-VN')}
                </button>
              ))}
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  setDepositAmountText('');
                  setIsCustomAmountFocused(true);
                  amountInputRef.current?.focus();
                }}
                style={{
                  padding: '6px 12px',
                  fontSize: '12px',
                  fontWeight: 600,
                  borderRadius: '6px',
                  background: isCustomAmountActive ? '#eff6ff' : 'var(--bg-light)',
                  color: isCustomAmountActive ? '#0068ff' : 'var(--text-main)',
                  border: `1px solid ${isCustomAmountActive ? '#0068ff' : 'var(--border)'}`,
                  cursor: 'pointer',
                }}
              >
                Số tiền khác
              </button>
            </div>

            <button
              type="submit"
              disabled={isSubmitting || isDepositMethodDisabled}
              className="start-now-btn"
              style={{
                padding: '12px',
                fontSize: '14px',
                borderRadius: '8px',
                width: '100%',
                marginTop: '4px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                background:
                  depositMode === 'zalopay'
                    ? 'linear-gradient(135deg, #0068ff 0%, #004ecc 100%)'
                    : undefined,
                boxShadow:
                  depositMode === 'zalopay'
                    ? '0 6px 14px -3px rgba(0, 104, 255, 0.35)'
                    : undefined,
              }}
            >
              {isSubmitting ? <RefreshCw size={16} className="animate-spin" /> : null}
              {isSubmitting
                ? 'Đang xử lý...'
                : depositMode === 'zalopay'
                  ? depositAmount > 0
                    ? `Nạp ${formatPrice(depositAmount)} qua ZaloPay`
                    : 'Nạp tiền qua ZaloPay'
                  : depositAmount > 0
                    ? `Nạp trực tiếp ${formatPrice(depositAmount)}`
                    : 'Nạp trực tiếp vào ví'}
            </button>
          </form>
        </div>
      </div>

      {/* Transaction History Section */}
      <div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
            marginBottom: '12px',
          }}
        >
          <h3 style={{ fontSize: '18px', fontWeight: 700, margin: 0 }}>Lịch sử biến động số dư</h3>
          {hasActiveFilters && (
            <span style={{ fontSize: '13px', color: 'var(--text-muted)', fontWeight: 500 }}>
              Tìm thấy <strong>{filteredTransactions.length}</strong> / {(transactions || []).length} giao dịch
            </span>
          )}
        </div>

        {/* Search & Filter Bar */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '10px',
            marginBottom: '14px',
            alignItems: 'center',
          }}
        >
          <div style={{ position: 'relative', flex: '1 1 240px', minWidth: '200px' }}>
            <Search
              size={16}
              style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', pointerEvents: 'none' }}
            />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm mã giao dịch, mã ZaloPay, mô tả..."
              style={{
                width: '100%',
                padding: '9px 34px 9px 36px',
                borderRadius: '8px',
                border: '1px solid var(--border)',
                background: '#ffffff',
                fontSize: '13.5px',
                outline: 'none',
                boxSizing: 'border-box',
              }}
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                aria-label="Xóa từ khóa tìm kiếm"
                style={{
                  position: 'absolute',
                  right: '8px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  border: 'none',
                  background: 'transparent',
                  color: '#94a3b8',
                  cursor: 'pointer',
                  padding: '2px',
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                <X size={15} />
              </button>
            )}
          </div>

          <select
            value={directionFilter}
            onChange={(e) => setDirectionFilter(e.target.value as 'all' | 'income' | 'expense')}
            style={{
              padding: '9px 12px',
              borderRadius: '8px',
              border: '1px solid var(--border)',
              background: '#ffffff',
              fontSize: '13.5px',
              color: 'var(--text-dark)',
              outline: 'none',
              cursor: 'pointer',
            }}
          >
            <option value="all">Tất cả loại giao dịch</option>
            <option value="income">Tiền vào (Nạp tiền / Hoàn tiền)</option>
            <option value="expense">Tiền ra (Mua khóa / Đóng học phí)</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'success' | 'pending' | 'refunded' | 'failed')}
            style={{
              padding: '9px 12px',
              borderRadius: '8px',
              border: '1px solid var(--border)',
              background: '#ffffff',
              fontSize: '13.5px',
              color: 'var(--text-dark)',
              outline: 'none',
              cursor: 'pointer',
            }}
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="success">Thành công</option>
            <option value="pending">Chờ xử lý</option>
            <option value="refunded">Đã hoàn tiền</option>
            <option value="failed">Thất bại</option>
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setDirectionFilter('all');
                setStatusFilter('all');
              }}
              style={{
                padding: '9px 12px',
                borderRadius: '8px',
                border: '1px solid var(--border)',
                background: '#f8fafc',
                color: '#475569',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              Xóa bộ lọc
            </button>
          )}
        </div>

        <div style={{ overflowX: 'auto', background: 'white', border: '1px solid var(--border)', borderRadius: '12px' }}>
          <table className="quiz-list-table" style={{ margin: 0 }}>
            <thead>
              <tr>
                <th>Mã giao dịch</th>
                <th>Thời gian</th>
                <th>Phương thức</th>
                <th>Mô tả hoạt động</th>
                <th>Số tiền</th>
                <th>Trạng thái</th>
                <th style={{ textAlign: 'center' }}>Chi tiết</th>
              </tr>
            </thead>
            <tbody>
              {filteredTransactions.length > 0 ? (
                filteredTransactions.map((tx) => {
                  const txMeta = resolveTransactionMeta({
                    category: tx.category,
                    direction: tx.direction,
                    type: tx.type,
                    status: tx.status,
                    payment_method: tx.payment_method,
                    description: tx.description,
                    userRole: 'student',
                  });
                  const isExpense = txMeta.isExpense;
                  const isRefunded = tx.status === 'refunded';
                  const isFailed = tx.status === 'failed';
                  return (
                    <tr key={tx.transaction_id}>
                      <td style={{ fontSize: '12px', color: 'var(--text-light)', fontFamily: 'monospace' }}>
                        <div>{tx.transaction_id.slice(0, 8)}...</div>
                        {tx.zalopay_order_id && (
                          <div style={{ fontSize: '11px', color: '#0068ff' }}>{tx.zalopay_order_id}</div>
                        )}
                      </td>
                      <td>{formatDate(tx.created_at)}</td>
                      <td>{renderMethodBadge(tx.payment_method)}</td>
                      <td style={{ fontWeight: 550, color: 'var(--text-dark)' }}>
                        {formatTransactionDescription(tx.description)}
                      </td>
                      <td
                        style={{
                          fontWeight: 700,
                          color: isFailed ? '#94a3b8' : isExpense ? '#dc2626' : '#10b981',
                          textDecoration: isFailed ? 'line-through' : 'none',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {isExpense ? '-' : '+'}
                        {formatPrice(tx.amount)}
                      </td>
                      <td>
                        {isRefunded ? (
                          <span
                            className="badge-pass"
                            style={{
                              background: '#eff6ff',
                              color: '#2563eb',
                              border: '1px solid #bfdbfe',
                            }}
                          >
                            Đã hoàn tiền
                          </span>
                        ) : (
                          <span className={tx.status === 'success' ? 'badge-pass' : tx.status === 'failed' ? 'badge-fail' : 'badge-pending'}>
                            {tx.status === 'success' ? 'Thành công' : tx.status === 'failed' ? 'Thất bại' : 'Chờ xử lý'}
                          </span>
                        )}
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
                })
              ) : (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '24px' }}>
                    {hasActiveFilters
                      ? 'Không tìm thấy giao dịch nào phù hợp với bộ lọc.'
                      : 'Chưa có lịch sử giao dịch ví cá nhân.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Transaction Detail Modal */}
      <TransactionDetailModal
        transaction={selectedTx?.tx || null}
        isExpense={selectedTx?.isExpense || false}
        onClose={() => setSelectedTx(null)}
        onVerified={onRefreshWallet}
      />
    </div>
  );
};
