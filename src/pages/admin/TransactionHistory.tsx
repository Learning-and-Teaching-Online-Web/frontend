import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import AdminLayout from '../../components/admin/AdminLayout';
import { adminApi } from '../../services/adminApi';
import { isDuplicateRequestError } from '../../services/axiosClient';
import { useActionLock } from '../../hooks/useActionLock';
import type { TransactionCategory, TransactionDirection } from '../../types/payment.types';
import {
  formatTransactionDescription,
  resolveTransactionMeta,
} from '../../utils/transactionFormatters';
import {
  TransactionDetailModal,
  type WalletTransactionDetailItem,
} from '../../components/wallet/TransactionDetailModal';
import { CreditCard, DollarSign, Check, X, Search, Eye, Percent } from 'lucide-react';
import { toast } from 'react-toastify';

interface TransactionItem {
  transaction_id: string;
  booking_id: string | null;
  amount: string;
  payment_method: string;
  category?: TransactionCategory | null;
  direction?: TransactionDirection | null;
  zalopay_order_id?: string | null;
  zalopay_trans_id?: string | null;
  description?: string | null;
  admin_note?: string | null;
  status: 'pending' | 'success' | 'failed' | 'refunded';
  paid_at?: string | null;
  created_at: string;
  user: {
    full_name: string;
    email: string;
    role?: string;
  };
  booking?: {
    course: {
      title: string;
    };
  } | null;
}

interface CommissionLogItem {
  log_id: string;
  source_type: 'COURSE_COMMISSION' | 'OFFLINE_PLACEMENT_FEE' | 'REFUND_PENALTY';
  status: 'RECORDED' | 'REVERSED';
  booking_id: string | null;
  offline_class_id: string | null;
  refund_ticket_id: string | null;
  reference_code: string | null;
  gross_amount: number;
  commission_rate: number;
  commission_amount: number;
  description: string | null;
  reversed_at: string | null;
  reversed_reason: string | null;
  occurred_at: string;
  created_at: string;
  source_user: {
    user_id: string;
    email: string;
    role: string;
    full_name: string;
    code: string | null;
  } | null;
  course_title: string | null;
  course_type: string | null;
  class_offline_code: string | null;
}

interface CommissionSummary {
  totalRecorded: number;
  courseCommission: number;
  offlineCommission: number;
  penaltyRevenue: number;
  recordedCount: number;
  reversedCount: number;
}

function getCommissionSourceBadge(sourceType: CommissionLogItem['source_type']) {
  switch (sourceType) {
    case 'COURSE_COMMISSION':
      return { label: 'Hoa hồng khóa học', bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe' };
    case 'OFFLINE_PLACEMENT_FEE':
      return { label: 'Phí nhận lớp Offline', bg: '#ecfdf5', color: '#047857', border: '#a7f3d0' };
    case 'REFUND_PENALTY':
      return { label: 'Tiền phạt hủy lớp 7 ngày', bg: '#fffbeb', color: '#b45309', border: '#fde68a' };
  }
}

function classifyAdminTransaction(tx: TransactionItem) {
  const meta = resolveTransactionMeta({
    category: tx.category,
    direction: tx.direction,
    status: tx.status,
    payment_method: tx.payment_method,
    description: tx.description,
    booking_id: tx.booking_id,
    userRole: tx.user?.role,
  });
  return {
    label: meta.category === 'course_earning' ? 'Nhận học phí' : meta.shortLabel,
    detailLabel: meta.detailLabel,
    color: meta.color,
    bg: meta.bg,
    border: meta.border,
    modalType: meta.modalType,
    isExpense: meta.isExpense,
    category: meta.category,
    direction: meta.direction,
  };
}

function getUserRoleLabel(role?: string): string | undefined {
  if (!role) return undefined;
  if (role === 'student') return 'Học viên';
  if (role === 'tutor') return 'Gia sư';
  if (role === 'admin') return 'Quản trị viên';
  return undefined;
}

interface PayoutItem {
  payout_id: string;
  tutor_id: string;
  amount: string;
  bank_name: string | null;
  bank_account: string | null;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  created_at: string;
  tutor: {
    user: {
      full_name: string;
      email: string;
    };
  };
}

const TransactionHistory: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const activeTab: 'transactions' | 'commissions' | 'payouts' =
    rawTab === 'payouts' ? 'payouts' : rawTab === 'commissions' ? 'commissions' : 'transactions';

  const switchTab = (tab: 'transactions' | 'commissions' | 'payouts') => {
    if (tab === 'transactions') {
      setSearchParams({});
    } else {
      setSearchParams({ tab });
    }
  };
  
  // Transactions states
  const [txs, setTxs] = useState<TransactionItem[]>([]);
  const [txsTotal, setTxsTotal] = useState(0);
  const [txsPage, setTxsPage] = useState(1);
  const [txsLoading, setTxsLoading] = useState(true);
  const [txSearchInput, setTxSearchInput] = useState('');
  const [txSearch, setTxSearch] = useState('');
  const [txMethodFilter, setTxMethodFilter] = useState('');
  const [txStatusFilter, setTxStatusFilter] = useState('');
  const [selectedTx, setSelectedTx] = useState<TransactionItem | null>(null);

  // Commission logs states
  const [commissionLogs, setCommissionLogs] = useState<CommissionLogItem[]>([]);
  const [commissionTotal, setCommissionTotal] = useState(0);
  const [commissionPage, setCommissionPage] = useState(1);
  const [commissionLoading, setCommissionLoading] = useState(false);
  const [commissionSearchInput, setCommissionSearchInput] = useState('');
  const [commissionSearch, setCommissionSearch] = useState('');
  const [commissionSourceFilter, setCommissionSourceFilter] = useState('');
  const [commissionStatusFilter, setCommissionStatusFilter] = useState('');
  const [commissionSummary, setCommissionSummary] = useState<CommissionSummary>({
    totalRecorded: 0,
    courseCommission: 0,
    offlineCommission: 0,
    penaltyRevenue: 0,
    recordedCount: 0,
    reversedCount: 0,
  });

  // Payouts states
  const [payouts, setPayouts] = useState<PayoutItem[]>([]);
  const [payoutsTotal, setPayoutsTotal] = useState(0);
  const [pendingPayoutsCount, setPendingPayoutsCount] = useState(0);
  const [payoutsPage, setPayoutsPage] = useState(1);
  const [payoutStatusFilter, setPayoutStatusFilter] = useState('pending');
  const [payoutsLoading, setPayoutsLoading] = useState(true);
  const { isLocked, runWithLock } = useActionLock();

  const refreshPendingPayoutsCount = useCallback(async () => {
    try {
      const response = await adminApi.getPayouts({
        status: 'pending',
        page: 1,
        limit: 1,
      });
      if (response.success) {
        setPendingPayoutsCount(response.total ?? 0);
      }
    } catch {
      // Ignore badge count errors so main table UX is unaffected
    }
  }, []);

  useEffect(() => {
    void refreshPendingPayoutsCount();
  }, [refreshPendingPayoutsCount]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setTxSearch(txSearchInput.trim());
      setTxsPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [txSearchInput]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setCommissionSearch(commissionSearchInput.trim());
      setCommissionPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [commissionSearchInput]);

  const reloadPayouts = useCallback(async () => {
    setPayoutsLoading(true);
    try {
      const response = await adminApi.getPayouts({
        status: payoutStatusFilter || undefined,
        page: payoutsPage,
        limit: 10,
      });
      if (response.success) {
        setPayouts(response.payouts);
        setPayoutsTotal(response.total);
        if (payoutStatusFilter === 'pending') {
          setPendingPayoutsCount(response.total);
        }
      } else {
        toast.error('Lấy danh sách yêu cầu rút tiền thất bại.');
      }
    } catch {
      toast.error('Lỗi kết nối rút tiền.');
    } finally {
      setPayoutsLoading(false);
    }
  }, [payoutStatusFilter, payoutsPage]);

  useEffect(() => {
    let active = true;
    if (activeTab === 'transactions') {
      const run = async () => {
        setTxsLoading(true);
        try {
          const response = await adminApi.getTransactions({
            page: txsPage,
            limit: 10,
            search: txSearch || undefined,
            paymentMethod: txMethodFilter || undefined,
            status: txStatusFilter || undefined,
          });
          if (!active) return;
          if (response.success) {
            setTxs(response.transactions);
            setTxsTotal(response.total);
          } else {
            toast.error('Lấy lịch sử giao dịch thất bại.');
          }
        } catch {
          if (active) {
            toast.error('Lỗi kết nối lịch sử giao dịch.');
          }
        } finally {
          if (active) {
            setTxsLoading(false);
          }
        }
      };
      void run();
    } else if (activeTab === 'commissions') {
      const run = async () => {
        setCommissionLoading(true);
        try {
          const response = await adminApi.getCommissionLogs({
            page: commissionPage,
            limit: 10,
            search: commissionSearch || undefined,
            sourceType: commissionSourceFilter || undefined,
            status: commissionStatusFilter || undefined,
          });
          if (!active) return;
          if (response.success) {
            setCommissionLogs(response.logs || []);
            setCommissionTotal(response.total || 0);
            if (response.summary) {
              setCommissionSummary(response.summary);
            }
          } else {
            toast.error('Lấy log giao dịch hoa hồng thất bại.');
          }
        } catch {
          if (active) {
            toast.error('Lỗi kết nối log hoa hồng.');
          }
        } finally {
          if (active) {
            setCommissionLoading(false);
          }
        }
      };
      void run();
    } else {
      const run = async () => {
        setPayoutsLoading(true);
        try {
          const response = await adminApi.getPayouts({
            status: payoutStatusFilter || undefined,
            page: payoutsPage,
            limit: 10,
          });
          if (!active) return;
          if (response.success) {
            setPayouts(response.payouts);
            setPayoutsTotal(response.total);
            if (payoutStatusFilter === 'pending') {
              setPendingPayoutsCount(response.total);
            }
          } else {
            toast.error('Lấy danh sách yêu cầu rút tiền thất bại.');
          }
        } catch {
          if (active) {
            toast.error('Lỗi kết nối rút tiền.');
          }
        } finally {
          if (active) {
            setPayoutsLoading(false);
          }
        }
      };
      void run();
    }
    return () => {
      active = false;
    };
  }, [
    activeTab,
    txsPage,
    txSearch,
    txMethodFilter,
    txStatusFilter,
    commissionPage,
    commissionSearch,
    commissionSourceFilter,
    commissionStatusFilter,
    payoutsPage,
    payoutStatusFilter,
  ]);

  const handleUpdatePayoutStatus = async (payoutId: string, status: 'completed' | 'failed') => {
    let adminNote: string | undefined;
    if (status === 'failed') {
      const noteInput = window.prompt('Nhập ghi chú / lý do từ chối yêu cầu rút tiền (Gia sư sẽ thấy nội dung này):', '');
      if (noteInput === null) return;
      adminNote = noteInput.trim() || undefined;
    }

    await runWithLock(`payout-${payoutId}`, async () => {
      try {
        const response = await adminApi.updatePayoutStatus(payoutId, status, adminNote);
        if (response.success) {
          toast.success(status === 'completed' ? 'Phê duyệt rút tiền thành công!' : 'Từ chối rút tiền thành công (đã hoàn lại số dư cho gia sư)!');
          await Promise.all([reloadPayouts(), refreshPendingPayoutsCount()]);
        } else {
          toast.error(response.error || 'Lỗi xử lý yêu cầu.');
        }
      } catch (err: any) {
        if (isDuplicateRequestError(err)) return;
        toast.error(err?.response?.data?.error || 'Lỗi hệ thống.');
      }
    });
  };

  const formatPrice = (value: string | number) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(Number(value));
  };

  return (
    <AdminLayout title="Quản lý giao dịch & Rút tiền">
      {/* Tabs */}
      <div style={{ display: 'flex', gap: '10px', marginBottom: '20px', flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={() => { switchTab('transactions'); setPayoutsPage(1); }}
          className={`admin-btn ${activeTab === 'transactions' ? 'primary' : 'secondary'}`}
          style={{ gap: '8px' }}
        >
          <CreditCard size={16} />
          <span>Lịch sử giao dịch{txsTotal > 0 ? ` (${txsTotal})` : ''}</span>
        </button>
        <button
          type="button"
          onClick={() => { switchTab('commissions'); setCommissionPage(1); }}
          className={`admin-btn ${activeTab === 'commissions' ? 'primary' : 'secondary'}`}
          style={{ gap: '8px' }}
        >
          <Percent size={16} />
          <span>Hoa hồng nền tảng</span>
        </button>
        <button
          type="button"
          onClick={() => { switchTab('payouts'); setTxsPage(1); }}
          className={`admin-btn ${activeTab === 'payouts' ? 'primary' : 'secondary'}`}
          style={{ gap: '8px' }}
        >
          <DollarSign size={16} />
          <span>Yêu cầu rút tiền</span>
          {pendingPayoutsCount > 0 && (
            <span
              style={{
                background: activeTab === 'payouts' ? '#fff' : '#f59e0b',
                color: activeTab === 'payouts' ? '#4f46e5' : '#fff',
                fontSize: '11px',
                fontWeight: 700,
                padding: '1px 7px',
                borderRadius: '999px',
              }}
            >
              {pendingPayoutsCount} chờ duyệt
            </span>
          )}
        </button>
      </div>

      {activeTab === 'transactions' ? (
        /* TRANSACTIONS TAB */
        <div className="admin-card">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '12px',
              marginBottom: '18px',
            }}
          >
            <div>
              <h2 style={{ fontSize: '16px', fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <CreditCard size={18} color="var(--admin-primary)" />
                <span>Lịch sử giao dịch hệ thống</span>
              </h2>
              <div style={{ fontSize: '12.5px', color: 'var(--admin-text-muted)', marginTop: '3px' }}>
                Tổng cộng: <strong>{txsTotal}</strong> giao dịch
              </div>
            </div>

            {/* Search & Filter Controls */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <div style={{ position: 'relative', minWidth: '250px' }}>
                <Search
                  size={15}
                  color="#64748b"
                  style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)' }}
                />
                <input
                  type="text"
                  placeholder="Tìm tên, email, mã ZaloPay, nội dung..."
                  value={txSearchInput}
                  onChange={(e) => setTxSearchInput(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 30px 8px 34px',
                    borderRadius: '8px',
                    border: '1px solid var(--admin-border)',
                    fontSize: '13px',
                    outline: 'none',
                    boxSizing: 'border-box',
                    background: '#ffffff',
                  }}
                />
                {txSearchInput && (
                  <button
                    type="button"
                    aria-label="Xóa từ khóa"
                    onClick={() => setTxSearchInput('')}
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
                      display: 'inline-flex',
                      alignItems: 'center',
                    }}
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              <select
                aria-label="Lọc theo phương thức thanh toán"
                className="admin-select-filter"
                value={txMethodFilter}
                onChange={(e) => {
                  setTxMethodFilter(e.target.value);
                  setTxsPage(1);
                }}
              >
                <option value="">Tất cả phương thức</option>
                <option value="zalopay">ZaloPay</option>
                <option value="wallet">Ví nội bộ</option>
              </select>

              <select
                aria-label="Lọc theo trạng thái giao dịch"
                className="admin-select-filter"
                value={txStatusFilter}
                onChange={(e) => {
                  setTxStatusFilter(e.target.value);
                  setTxsPage(1);
                }}
              >
                <option value="">Tất cả trạng thái</option>
                <option value="success">Thành công</option>
                <option value="pending">Chờ xử lý</option>
                <option value="failed">Thất bại</option>
                <option value="refunded">Đã hoàn tiền</option>
              </select>
            </div>
          </div>

          {txsLoading ? (
            <div style={{ color: 'var(--admin-text-muted)' }}>Đang tải lịch sử giao dịch...</div>
          ) : (
            <div className="admin-table-container">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Mã giao dịch</th>
                    <th>Người dùng</th>
                    <th>Loại</th>
                    <th>Nội dung giao dịch</th>
                    <th>Số tiền</th>
                    <th>Phương thức</th>
                    <th>Trạng thái</th>
                    <th>Thời gian</th>
                    <th style={{ textAlign: 'center' }}>Chi tiết</th>
                  </tr>
                </thead>
                <tbody>
                  {txs && txs.length > 0 ? (
                    txs.map((tx) => {
                      const typeMeta = classifyAdminTransaction(tx);
                      const isFailed = tx.status === 'failed';
                      const displayDescription =
                        formatTransactionDescription(tx.description) || tx.booking?.course?.title || 'Đăng ký lớp học';
                      return (
                        <tr key={tx.transaction_id}>
                          <td style={{ fontSize: '12px', color: 'var(--admin-text-muted)', fontFamily: 'monospace', whiteSpace: 'nowrap' }}>
                            <div>{tx.transaction_id.slice(0, 8)}...</div>
                            {tx.zalopay_order_id && (
                              <div style={{ fontSize: '11px', color: '#0068ff', marginTop: '2px' }}>
                                {tx.zalopay_order_id}
                              </div>
                            )}
                          </td>
                          <td>
                            <span style={{ fontWeight: 600 }}>{tx.user?.full_name || tx.user?.email?.split('@')[0] || 'Người dùng'}</span>
                            <span style={{ display: 'block', fontSize: '11px', color: 'var(--admin-text-muted)' }}>{tx.user?.email}</span>
                          </td>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            <span
                              style={{
                                display: 'inline-block',
                                padding: '3px 9px',
                                borderRadius: '999px',
                                fontSize: '11.5px',
                                fontWeight: 600,
                                whiteSpace: 'nowrap',
                                color: isFailed ? '#94a3b8' : typeMeta.color,
                                background: isFailed ? '#f1f5f9' : typeMeta.bg,
                                border: `1px solid ${isFailed ? '#e2e8f0' : typeMeta.border}`,
                              }}
                            >
                              {typeMeta.label}
                            </span>
                          </td>
                          <td
                            style={{ maxWidth: '240px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                            title={displayDescription}
                          >
                            {displayDescription}
                          </td>
                          <td
                            style={{
                              color: isFailed ? '#94a3b8' : typeMeta.isExpense ? '#dc2626' : '#059669',
                              fontWeight: 700,
                              textDecoration: isFailed ? 'line-through' : 'none',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {typeMeta.isExpense ? '-' : '+'}
                            {formatPrice(tx.amount)}
                          </td>
                          <td>
                            <span
                              style={{
                                display: 'inline-block',
                                padding: '3px 9px',
                                borderRadius: '999px',
                                fontSize: '11.5px',
                                fontWeight: 700,
                                whiteSpace: 'nowrap',
                                background:
                                  tx.payment_method === 'zalopay'
                                    ? 'rgba(0, 104, 255, 0.16)'
                                    : 'rgba(99, 102, 241, 0.16)',
                                color:
                                  tx.payment_method === 'zalopay'
                                    ? '#0068ff'
                                    : '#4f46e5',
                              }}
                            >
                              {tx.payment_method === 'zalopay' ? 'ZaloPay' : 'Ví nội bộ'}
                            </span>
                          </td>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            {tx.status === 'refunded' ? (
                              <span
                                className="admin-badge"
                                style={{
                                  whiteSpace: 'nowrap',
                                  background: '#eff6ff',
                                  color: '#1d4ed8',
                                  border: '1px solid #bfdbfe',
                                }}
                              >
                                Đã hoàn tiền
                              </span>
                            ) : (
                              <span
                                className={`admin-badge ${tx.status === 'success' ? 'success' : tx.status === 'failed' ? 'danger' : 'warning'}`}
                                style={{ whiteSpace: 'nowrap' }}
                              >
                                {tx.status === 'success' ? 'Thành công' : tx.status === 'failed' ? 'Thất bại' : 'Chờ xử lý'}
                              </span>
                            )}
                          </td>
                          <td style={{ color: 'var(--admin-text-muted)', fontSize: '13px', whiteSpace: 'nowrap' }}>
                            {new Date(tx.created_at).toLocaleString('vi-VN')}
                          </td>
                          <td style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                            <button
                              type="button"
                              onClick={() => setSelectedTx(tx)}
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
                      <td colSpan={9} style={{ textAlign: 'center', color: 'var(--admin-text-muted)', padding: '30px' }}>
                        {txSearch || txMethodFilter || txStatusFilter
                          ? 'Không tìm thấy giao dịch nào phù hợp với bộ lọc.'
                          : 'Chưa có giao dịch thanh toán nào được thực hiện.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {Math.ceil(txsTotal / 10) > 1 && (
            <div className="admin-pagination">
              <button disabled={txsPage === 1} onClick={() => setTxsPage(p => Math.max(p - 1, 1))} className="admin-page-btn">
                Trang trước
              </button>
              <span className="admin-page-info">Trang {txsPage} / {Math.ceil(txsTotal / 10)}</span>
              <button disabled={txsPage === Math.ceil(txsTotal / 10)} onClick={() => setTxsPage(p => Math.min(p + 1, Math.ceil(txsTotal / 10)))} className="admin-page-btn">
                Trang sau
              </button>
            </div>
          )}
        </div>
      ) : activeTab === 'commissions' ? (
        /* PLATFORM COMMISSION LOGS TAB */
        <div className="admin-card">
          {/* Summary KPI strip */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: '12px',
              marginBottom: '20px',
            }}
          >
            <div style={{ padding: '14px 16px', borderRadius: '12px', background: '#ecfdf5', border: '1px solid #a7f3d0' }}>
              <div style={{ fontSize: '12px', color: '#047857', fontWeight: 600 }}>Tổng hoa hồng ghi nhận</div>
              <div style={{ fontSize: '20px', fontWeight: 800, color: '#065f46', marginTop: '4px' }}>
                {formatPrice(commissionSummary.totalRecorded)}
              </div>
              <div style={{ fontSize: '11.5px', color: '#047857', marginTop: '2px' }}>
                {commissionSummary.recordedCount} bản ghi hiệu lực • {commissionSummary.reversedCount} đã hoàn trả
              </div>
            </div>
            <div style={{ padding: '14px 16px', borderRadius: '12px', background: '#eff6ff', border: '1px solid #bfdbfe' }}>
              <div style={{ fontSize: '12px', color: '#1d4ed8', fontWeight: 600 }}>Hoa hồng Khóa học Online/Video</div>
              <div style={{ fontSize: '18px', fontWeight: 800, color: '#1e3a8a', marginTop: '4px' }}>
                {formatPrice(commissionSummary.courseCommission)}
              </div>
            </div>
            <div style={{ padding: '14px 16px', borderRadius: '12px', background: '#f0fdf4', border: '1px solid #bbf7d0' }}>
              <div style={{ fontSize: '12px', color: '#15803d', fontWeight: 600 }}>Phí nhận lớp Offline (Gia sư)</div>
              <div style={{ fontSize: '18px', fontWeight: 800, color: '#14532d', marginTop: '4px' }}>
                {formatPrice(commissionSummary.offlineCommission)}
              </div>
            </div>
            <div style={{ padding: '14px 16px', borderRadius: '12px', background: '#fffbeb', border: '1px solid #fde68a' }}>
              <div style={{ fontSize: '12px', color: '#b45309', fontWeight: 600 }}>Tiền phạt giữ lại (Hủy lớp 7 ngày)</div>
              <div style={{ fontSize: '18px', fontWeight: 800, color: '#78350f', marginTop: '4px' }}>
                {formatPrice(commissionSummary.penaltyRevenue)}
              </div>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '12px',
              marginBottom: '18px',
            }}
          >
            <div>
              <h2 style={{ fontSize: '16px', fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Percent size={18} color="#059669" />
                <span>Log giao dịch hoa hồng & phí nền tảng</span>
              </h2>
              <div style={{ fontSize: '12.5px', color: 'var(--admin-text-muted)', marginTop: '3px' }}>
                Tổng cộng: <strong>{commissionTotal}</strong> bản ghi
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <div style={{ position: 'relative', minWidth: '250px' }}>
                <Search
                  size={15}
                  color="#64748b"
                  style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)' }}
                />
                <input
                  type="text"
                  placeholder="Tìm mã lớp, khóa học, tên/email..."
                  value={commissionSearchInput}
                  onChange={(e) => setCommissionSearchInput(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 30px 8px 34px',
                    borderRadius: '8px',
                    border: '1px solid var(--admin-border)',
                    fontSize: '13px',
                    outline: 'none',
                    boxSizing: 'border-box',
                    background: '#ffffff',
                  }}
                />
                {commissionSearchInput && (
                  <button
                    type="button"
                    aria-label="Xóa từ khóa tìm kiếm hoa hồng"
                    onClick={() => setCommissionSearchInput('')}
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
                      display: 'inline-flex',
                      alignItems: 'center',
                    }}
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              <select
                aria-label="Lọc theo nguồn hoa hồng"
                className="admin-select-filter"
                value={commissionSourceFilter}
                onChange={(e) => {
                  setCommissionSourceFilter(e.target.value);
                  setCommissionPage(1);
                }}
              >
                <option value="">Tất cả nguồn thu</option>
                <option value="COURSE_COMMISSION">Hoa hồng khóa học</option>
                <option value="OFFLINE_PLACEMENT_FEE">Phí nhận lớp Offline</option>
                <option value="REFUND_PENALTY">Tiền phạt hủy lớp 7 ngày</option>
              </select>

              <select
                aria-label="Lọc theo trạng thái hoa hồng"
                className="admin-select-filter"
                value={commissionStatusFilter}
                onChange={(e) => {
                  setCommissionStatusFilter(e.target.value);
                  setCommissionPage(1);
                }}
              >
                <option value="">Tất cả trạng thái</option>
                <option value="RECORDED">Đã ghi nhận</option>
                <option value="REVERSED">Đã hoàn trả / Thu hồi</option>
              </select>
            </div>
          </div>

          {commissionLoading ? (
            <div style={{ color: 'var(--admin-text-muted)' }}>Đang tải log hoa hồng nền tảng...</div>
          ) : (
            <div className="admin-table-container">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Thời gian</th>
                    <th>Nguồn thu</th>
                    <th>Mã lớp / Khóa học</th>
                    <th>Người phát sinh</th>
                    <th>Giá trị gốc</th>
                    <th>Tỷ lệ</th>
                    <th>Hoa hồng nhận</th>
                    <th>Trạng thái</th>
                    <th>Ghi chú</th>
                  </tr>
                </thead>
                <tbody>
                  {commissionLogs.length > 0 ? (
                    commissionLogs.map((log) => {
                      const badge = getCommissionSourceBadge(log.source_type);
                      const isReversed = log.status === 'REVERSED';
                      return (
                        <tr key={log.log_id}>
                          <td style={{ color: 'var(--admin-text-muted)', fontSize: '12.5px', whiteSpace: 'nowrap' }}>
                            {new Date(log.occurred_at || log.created_at).toLocaleString('vi-VN')}
                          </td>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            <span
                              style={{
                                display: 'inline-block',
                                padding: '3px 9px',
                                borderRadius: '999px',
                                fontSize: '11.5px',
                                fontWeight: 600,
                                background: badge.bg,
                                color: badge.color,
                                border: `1px solid ${badge.border}`,
                              }}
                            >
                              {badge.label}
                            </span>
                          </td>
                          <td style={{ fontWeight: 600, maxWidth: '200px' }}>
                            {log.class_offline_code ? (
                              <span style={{ color: '#ea580c' }}>
                                MS: {log.class_offline_code.replace(/^MS:\s*/i, '')}
                              </span>
                            ) : (
                              <span>{log.reference_code || log.course_title || '—'}</span>
                            )}
                          </td>
                          <td>
                            {log.source_user ? (
                              <>
                                <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
                                  <span>{log.source_user.full_name || log.source_user.email.split('@')[0]}</span>
                                  {getUserRoleLabel(log.source_user.role) && (
                                    <span
                                      style={{
                                        fontSize: '10.5px',
                                        padding: '1px 6px',
                                        borderRadius: '999px',
                                        background: log.source_user.role === 'tutor' ? '#dbeafe' : '#fef3c7',
                                        color: log.source_user.role === 'tutor' ? '#1d4ed8' : '#b45309',
                                        fontWeight: 700,
                                      }}
                                    >
                                      {getUserRoleLabel(log.source_user.role)}
                                    </span>
                                  )}
                                </div>
                                <div style={{ fontSize: '11px', color: 'var(--admin-text-muted)' }}>
                                  {log.source_user.email}
                                </div>
                              </>
                            ) : (
                              <span style={{ color: 'var(--admin-text-muted)' }}>Hệ thống</span>
                            )}
                          </td>
                          <td style={{ whiteSpace: 'nowrap', color: '#475569', fontWeight: 500 }}>
                            {formatPrice(log.gross_amount)}
                          </td>
                          <td style={{ whiteSpace: 'nowrap', fontWeight: 700, color: '#334155' }}>
                            {log.commission_rate}%
                          </td>
                          <td
                            style={{
                              whiteSpace: 'nowrap',
                              fontWeight: 800,
                              color: isReversed ? '#94a3b8' : '#059669',
                              textDecoration: isReversed ? 'line-through' : 'none',
                            }}
                          >
                            +{formatPrice(log.commission_amount)}
                          </td>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            {isReversed ? (
                              <span
                                className="admin-badge"
                                style={{
                                  background: '#f1f5f9',
                                  color: '#64748b',
                                  border: '1px solid #cbd5e1',
                                }}
                                title={log.reversed_reason || undefined}
                              >
                                Đã hoàn trả
                              </span>
                            ) : (
                              <span className="admin-badge success">Đã ghi nhận</span>
                            )}
                          </td>
                          <td style={{ maxWidth: '240px', fontSize: '12.5px', color: '#475569' }}>
                            <div>{log.description || '—'}</div>
                            {isReversed && log.reversed_reason && (
                              <div style={{ fontSize: '11.5px', color: '#b45309', marginTop: '2px' }}>
                                Hoàn trả: {log.reversed_reason}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={9} style={{ textAlign: 'center', color: 'var(--admin-text-muted)', padding: '30px' }}>
                        {commissionSearch || commissionSourceFilter || commissionStatusFilter
                          ? 'Không tìm thấy bản ghi hoa hồng phù hợp với bộ lọc.'
                          : 'Chưa có bản ghi hoa hồng nền tảng nào.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {Math.ceil(commissionTotal / 10) > 1 && (
            <div className="admin-pagination">
              <button
                disabled={commissionPage === 1}
                onClick={() => setCommissionPage((p) => Math.max(p - 1, 1))}
                className="admin-page-btn"
              >
                Trang trước
              </button>
              <span className="admin-page-info">
                Trang {commissionPage} / {Math.ceil(commissionTotal / 10)}
              </span>
              <button
                disabled={commissionPage === Math.ceil(commissionTotal / 10)}
                onClick={() => setCommissionPage((p) => Math.min(p + 1, Math.ceil(commissionTotal / 10)))}
                className="admin-page-btn"
              >
                Trang sau
              </button>
            </div>
          )}
        </div>
      ) : (
        /* PAYOUTS TAB */
        <div className="admin-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
            <h2 style={{ fontSize: '16px', fontWeight: 600, margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <DollarSign size={18} color="var(--admin-warning)" />
              <span>Yêu cầu rút tiền của Gia sư</span>
            </h2>

            <select
              className="admin-select-filter"
              value={payoutStatusFilter}
              onChange={(e) => { setPayoutStatusFilter(e.target.value); setPayoutsPage(1); }}
            >
              <option value="pending">Chờ phê duyệt</option>
              <option value="completed">Đã hoàn thành</option>
              <option value="failed">Bị từ chối</option>
              <option value="">Tất cả trạng thái</option>
            </select>
          </div>

          {payoutsLoading ? (
            <div style={{ color: 'var(--admin-text-muted)' }}>Đang tải danh sách yêu cầu...</div>
          ) : (
            <div className="admin-table-container">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Gia sư</th>
                    <th>Thông tin ngân hàng</th>
                    <th>Số tiền rút</th>
                    <th>Ngày yêu cầu</th>
                    <th>Trạng thái</th>
                    <th style={{ textAlign: 'right' }}>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {payouts && payouts.length > 0 ? (
                    payouts.map((po) => (
                      <tr key={po.payout_id}>
                        <td>
                          <span style={{ fontWeight: 600 }}>{po.tutor?.user?.full_name || po.tutor?.user?.email?.split('@')[0] || 'Gia sư'}</span>
                          <span style={{ display: 'block', fontSize: '11px', color: 'var(--admin-text-muted)' }}>{po.tutor?.user?.email}</span>
                        </td>
                        <td>
                          <span style={{ fontWeight: 550, display: 'block' }}>{po.bank_name || 'Chưa cập nhật'}</span>
                          <span style={{ fontSize: '12px', color: 'var(--admin-text-muted)' }}>STK: {po.bank_account || 'Chưa cập nhật'}</span>
                        </td>
                        <td style={{ color: '#dc2626', fontWeight: 700, whiteSpace: 'nowrap' }}>
                          -{formatPrice(po.amount)}
                        </td>
                        <td style={{ color: 'var(--admin-text-muted)', fontSize: '13px', whiteSpace: 'nowrap' }}>
                          {new Date(po.created_at).toLocaleDateString('vi-VN')}
                        </td>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          <span
                            className={`admin-badge ${po.status === 'completed' ? 'success' : po.status === 'failed' ? 'danger' : 'warning'}`}
                            style={{ whiteSpace: 'nowrap' }}
                          >
                            {po.status === 'completed' ? 'Thành công' : po.status === 'failed' ? 'Từ chối' : 'Chờ duyệt'}
                          </span>
                        </td>
                        <td>
                          <div className="admin-actions-cell" style={{ justifyContent: 'flex-end' }}>
                            {po.status === 'pending' && (
                              <>
                                <button 
                                  type="button"
                                  disabled={isLocked(`payout-${po.payout_id}`)}
                                  onClick={() => handleUpdatePayoutStatus(po.payout_id, 'completed')} 
                                  className="admin-btn sm success"
                                  title="Xác nhận đã chuyển tiền thành công"
                                >
                                  <Check size={14} />
                                  <span>{isLocked(`payout-${po.payout_id}`) ? 'Đang xử lý...' : 'Duyệt rút'}</span>
                                </button>
                                <button 
                                  type="button"
                                  disabled={isLocked(`payout-${po.payout_id}`)}
                                  onClick={() => handleUpdatePayoutStatus(po.payout_id, 'failed')} 
                                  className="admin-btn sm danger"
                                  title="Từ chối yêu cầu và hoàn tiền"
                                >
                                  <X size={14} />
                                  <span>Từ chối</span>
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', color: 'var(--admin-text-muted)', padding: '30px' }}>
                        Không có yêu cầu rút tiền nào.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {Math.ceil(payoutsTotal / 10) > 1 && (
            <div className="admin-pagination">
              <button disabled={payoutsPage === 1} onClick={() => setPayoutsPage(p => Math.max(p - 1, 1))} className="admin-page-btn">
                Trang trước
              </button>
              <span className="admin-page-info">Trang {payoutsPage} / {Math.ceil(payoutsTotal / 10)}</span>
              <button disabled={payoutsPage === Math.ceil(payoutsTotal / 10)} onClick={() => setPayoutsPage(p => Math.min(p + 1, Math.ceil(payoutsTotal / 10)))} className="admin-page-btn">
                Trang sau
              </button>
            </div>
          )}
        </div>
      )}
      {/* Transaction Detail Modal */}
      {(() => {
        if (!selectedTx) return null;
        const typeMeta = classifyAdminTransaction(selectedTx);
        const detailItem: WalletTransactionDetailItem = {
          transaction_id: selectedTx.transaction_id,
          type: typeMeta.modalType,
          category: typeMeta.category,
          direction: typeMeta.direction,
          amount: Number(selectedTx.amount),
          payment_method: selectedTx.payment_method,
          zalopay_order_id: selectedTx.zalopay_order_id,
          zalopay_trans_id: selectedTx.zalopay_trans_id,
          status: selectedTx.status,
          description:
            formatTransactionDescription(selectedTx.description) ||
            selectedTx.booking?.course?.title ||
            'Đăng ký lớp học',
          admin_note: selectedTx.admin_note || null,
          paid_at: selectedTx.paid_at,
          created_at: selectedTx.created_at,
        };
        return (
          <TransactionDetailModal
            transaction={detailItem}
            isExpense={typeMeta.isExpense}
            onClose={() => setSelectedTx(null)}
            allowZaloPayRecheck={false}
            customTypeLabel={typeMeta.detailLabel}
            userInfo={{
              name: selectedTx.user?.full_name || selectedTx.user?.email?.split('@')[0] || 'Người dùng',
              email: selectedTx.user?.email,
              roleLabel: getUserRoleLabel(selectedTx.user?.role),
            }}
          />
        );
      })()}
    </AdminLayout>
  );
};

export default TransactionHistory;
