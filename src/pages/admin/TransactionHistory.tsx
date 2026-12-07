import React, { useEffect, useState } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import { adminApi } from '../../services/adminApi';
import { CreditCard, DollarSign, ArrowDownLeft, ArrowUpRight, Check, X, Eye, Search } from 'lucide-react';
import { toast } from 'react-toastify';

interface TransactionItem {
  transaction_id: string;
  booking_id: string | null;
  amount: string;
  payment_method: string;
  description?: string | null;
  status: 'pending' | 'success' | 'failed' | 'refunded';
  zalopay_order_id?: string | null;
  zalopay_trans_id?: string | null;
  paid_at?: string | null;
  created_at: string;
  user: {
    full_name: string;
    email: string;
  };
  booking?: {
    booking_id?: string;
    status?: string;
    payment_status?: string;
    course: {
      title: string;
    };
  } | null;
}

interface PayoutItem {
  payout_id: string;
  tutor_id: string;
  amount: string;
  bank_name: string | null;
  bank_account: string | null;
  account_holder_name?: string | null;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  admin_note?: string | null;
  processed_at?: string | null;
  created_at: string;
  tutor: {
    user: {
      full_name: string;
      email: string;
    };
  };
}

const TransactionHistory: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'transactions' | 'payouts'>('transactions');
  
  // Transactions states
  const [txs, setTxs] = useState<TransactionItem[]>([]);
  const [txsTotal, setTxsTotal] = useState(0);
  const [txsPage, setTxsPage] = useState(1);
  const [txSearch, setTxSearch] = useState('');
  const [txSearchQuery, setTxSearchQuery] = useState('');
  const [txsLoading, setTxsLoading] = useState(true);

  // Payouts states
  const [payouts, setPayouts] = useState<PayoutItem[]>([]);
  const [payoutsTotal, setPayoutsTotal] = useState(0);
  const [payoutsPage, setPayoutsPage] = useState(1);
  const [payoutStatusFilter, setPayoutStatusFilter] = useState('pending');
  const [payoutsLoading, setPayoutsLoading] = useState(true);
  const [processingPayoutId, setProcessingPayoutId] = useState<string | null>(null);

  // Detail modal states
  const [selectedTx, setSelectedTx] = useState<TransactionItem | null>(null);
  const [selectedPayout, setSelectedPayout] = useState<PayoutItem | null>(null);

  const fetchTransactions = async () => {
    setTxsLoading(true);
    try {
      const response = await adminApi.getTransactions({
        search: txSearchQuery || undefined,
        page: txsPage,
        limit: 10
      });
      if (response.success) {
        setTxs(response.transactions);
        setTxsTotal(response.total);
      } else {
        toast.error('Lấy lịch sử giao dịch thất bại.');
      }
    } catch (error) {
      toast.error('Lỗi kết nối lịch sử giao dịch.');
    } finally {
      setTxsLoading(false);
    }
  };

  const fetchPayouts = async () => {
    setPayoutsLoading(true);
    try {
      const response = await adminApi.getPayouts({
        status: payoutStatusFilter || undefined,
        page: payoutsPage,
        limit: 10
      });
      if (response.success) {
        setPayouts(response.payouts);
        setPayoutsTotal(response.total);
      } else {
        toast.error('Lấy danh sách yêu cầu rút tiền thất bại.');
      }
    } catch (error) {
      toast.error('Lỗi kết nối rút tiền.');
    } finally {
      setPayoutsLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'transactions') {
      fetchTransactions();
    } else {
      fetchPayouts();
    }
  }, [activeTab, txsPage, txSearchQuery, payoutsPage, payoutStatusFilter]);

  const handleTxSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setTxsPage(1);
    setTxSearchQuery(txSearch.trim());
  };

  const handleUpdatePayoutStatus = async (payoutId: string, status: 'completed' | 'failed') => {
    if (processingPayoutId) return;
    setProcessingPayoutId(payoutId);
    try {
      const response = await adminApi.updatePayoutStatus(payoutId, status);
      if (response.success) {
        toast.success(status === 'completed' ? 'Phê duyệt rút tiền thành công!' : 'Từ chối rút tiền thành công (đã hoàn lại số dư cho gia sư)!');
        fetchPayouts();
      } else {
        toast.error(response.error || 'Lỗi xử lý yêu cầu.');
      }
    } catch (error) {
      toast.error('Lỗi hệ thống.');
    } finally {
      setProcessingPayoutId(null);
    }
  };

  const isIncomingTransaction = (tx: TransactionItem): boolean => {
    const desc = (tx.description || '').toLowerCase();
    // Theo góc nhìn hệ thống (Admin): hoàn tiền / hoàn phí / rút tiền là tiền chi ra (trừ)
    if (
      tx.status === 'refunded' ||
      desc.includes('hoàn tiền') ||
      desc.includes('hoàn phí') ||
      desc.includes('rút tiền')
    ) {
      return false;
    }
    // Các khoản người dùng nạp tiền, đóng học phí, đóng phí nhận lớp là tiền vào hệ thống (cộng)
    return true;
  };

  const formatPrice = (value: string | number) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(Number(value));
  };

  const handleCopyId = async (id: string, label = 'mã giao dịch') => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(id);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = id;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      toast.success(`Đã sao chép ${label}: ${id}`);
    } catch {
      toast.error(`Không thể sao chép ${label}.`);
    }
  };

  return (
    <AdminLayout title="Đối soát & Giao dịch tài chính">
      {/* Tabs */}
      <div style={{ display: 'flex', gap: '12px', marginBottom: '24px' }}>
        <button 
          type="button"
          onClick={() => { setActiveTab('transactions'); setPayoutsPage(1); }}
          style={{
            padding: '10px 20px',
            borderRadius: '10px',
            border: activeTab === 'transactions' ? '1px solid #6366f1' : '1px solid var(--admin-border)',
            background: activeTab === 'transactions' ? 'rgba(99, 102, 241, 0.2)' : 'rgba(255, 255, 255, 0.03)',
            color: activeTab === 'transactions' ? '#818cf8' : 'var(--admin-text-muted)',
            fontWeight: activeTab === 'transactions' ? '700' : '600',
            fontSize: '14px',
            cursor: 'pointer',
            transition: 'all 0.15s ease',
          }}
        >
          Lịch sử giao dịch
        </button>
        <button 
          type="button"
          onClick={() => { setActiveTab('payouts'); setTxsPage(1); }}
          style={{
            padding: '10px 20px',
            borderRadius: '10px',
            border: activeTab === 'payouts' ? '1px solid #6366f1' : '1px solid var(--admin-border)',
            background: activeTab === 'payouts' ? 'rgba(99, 102, 241, 0.2)' : 'rgba(255, 255, 255, 0.03)',
            color: activeTab === 'payouts' ? '#818cf8' : 'var(--admin-text-muted)',
            fontWeight: activeTab === 'payouts' ? '700' : '600',
            fontSize: '14px',
            cursor: 'pointer',
            transition: 'all 0.15s ease',
          }}
        >
          Yêu cầu rút tiền
        </button>
      </div>

      {activeTab === 'transactions' ? (
        /* TRANSACTIONS TAB */
        <div className="admin-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
            <h2 style={{ fontSize: '16px', fontWeight: 600, margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <CreditCard size={18} color="var(--admin-primary)" />
              <span>Lịch sử thanh toán học phí</span>
            </h2>

            <form onSubmit={handleTxSearchSubmit} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <input
                  type="text"
                  placeholder="Tìm theo mã giao dịch..."
                  className="admin-search-input"
                  style={{ paddingRight: txSearch ? '60px' : '36px' }}
                  value={txSearch}
                  onChange={(e) => {
                    const val = e.target.value;
                    setTxSearch(val);
                    if (!val.trim() && txSearchQuery) {
                      setTxsPage(1);
                      setTxSearchQuery('');
                    }
                  }}
                />
                {txSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      setTxSearch('');
                      setTxsPage(1);
                      setTxSearchQuery('');
                    }}
                    title="Xóa tìm kiếm"
                    style={{ position: 'absolute', right: '34px', background: 'none', border: 'none', color: 'var(--admin-text-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                  >
                    <X size={15} />
                  </button>
                )}
                <button
                  type="submit"
                  title="Tìm kiếm"
                  style={{ position: 'absolute', right: '10px', background: 'none', border: 'none', color: 'var(--admin-text-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                >
                  <Search size={17} />
                </button>
              </div>
            </form>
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
                    <th>Nội dung / Khóa học</th>
                    <th>Số tiền</th>
                    <th>Phương thức</th>
                    <th>Trạng thái</th>
                    <th>Thời gian</th>
                    <th style={{ textAlign: 'right' }}>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {txs && txs.length > 0 ? (
                    txs.map((tx) => {
                      const isIncoming = isIncomingTransaction(tx);
                      const amountColor = tx.status === 'failed'
                        ? 'var(--admin-text-muted)'
                        : isIncoming
                          ? 'var(--admin-success)'
                          : 'var(--admin-danger)';
                      return (
                      <tr key={tx.transaction_id}>
                        <td
                          onDoubleClick={() => handleCopyId(tx.transaction_id, 'mã giao dịch')}
                          title="Bấm đúp chuột để sao chép mã giao dịch"
                          style={{ fontSize: '12px', color: 'var(--admin-text-muted)', fontFamily: 'monospace', cursor: 'pointer', userSelect: 'all' }}
                        >
                          {tx.transaction_id.slice(0, 8)}...
                        </td>
                        <td>
                          <span style={{ fontWeight: 600 }}>{tx.user?.full_name || tx.user?.email?.split('@')[0] || 'Người dùng'}</span>
                          <span style={{ display: 'block', fontSize: '11px', color: 'var(--admin-text-muted)' }}>{tx.user?.email}</span>
                        </td>
                        <td style={{ maxWidth: '250px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={tx.description || tx.booking?.course?.title || 'Đăng ký lớp học'}>
                          {tx.description || tx.booking?.course?.title || 'Đăng ký lớp học'}
                        </td>
                        <td style={{ color: amountColor, fontWeight: 600, whiteSpace: 'nowrap' }}>
                          {isIncoming ? (
                            <ArrowUpRight size={14} style={{ marginRight: '4px', verticalAlign: 'middle' }} />
                          ) : (
                            <ArrowDownLeft size={14} style={{ marginRight: '4px', verticalAlign: 'middle' }} />
                          )}
                          {isIncoming ? '+' : '-'}{formatPrice(tx.amount)}
                        </td>
                        <td style={{ textTransform: 'uppercase', fontSize: '12px' }}>{tx.payment_method}</td>
                        <td>
                          <span className={`admin-badge ${
                            tx.status === 'success' ? 'success' :
                            tx.status === 'refunded' ? 'primary' :
                            tx.status === 'failed' ? 'danger' : 'warning'
                          }`}>
                            {tx.status === 'success' ? 'Thành công' :
                             tx.status === 'refunded' ? 'Đã hoàn tiền' :
                             tx.status === 'failed' ? 'Thất bại' : 'Chờ xử lý'}
                          </span>
                        </td>
                        <td style={{ color: 'var(--admin-text-muted)', fontSize: '13px' }}>
                          {new Date(tx.created_at).toLocaleString('vi-VN')}
                        </td>
                        <td>
                          <div className="admin-actions-cell" style={{ justifyContent: 'flex-end' }}>
                            <button
                              type="button"
                              onClick={() => setSelectedTx(tx)}
                              className="admin-btn sm secondary"
                              title="Xem chi tiết giao dịch"
                            >
                              <Eye size={14} />
                              <span>Chi tiết</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={8} style={{ textAlign: 'center', color: 'var(--admin-text-muted)', padding: '30px' }}>
                        Chưa có giao dịch thanh toán nào được thực hiện.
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
              <option value="processing">Đang xử lý</option>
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
                          <span style={{ fontWeight: 550, display: 'block' }}>{po.bank_name || 'N/A'}</span>
                          <span style={{ fontSize: '12px', color: 'var(--admin-text-muted)', display: 'block' }}>STK: {po.bank_account || 'N/A'}</span>
                          {po.account_holder_name && (
                            <span style={{ fontSize: '11px', color: 'var(--admin-text-muted)', display: 'block' }}>Chủ TK: {po.account_holder_name}</span>
                          )}
                        </td>
                        <td style={{ color: 'var(--admin-danger)', fontWeight: 600, whiteSpace: 'nowrap' }}>
                          <ArrowDownLeft size={14} style={{ marginRight: '4px', verticalAlign: 'middle' }} />
                          -{formatPrice(po.amount)}
                        </td>
                        <td style={{ color: 'var(--admin-text-muted)', fontSize: '13px' }}>
                          {new Date(po.created_at).toLocaleDateString('vi-VN')}
                        </td>
                        <td>
                          <span className={`admin-badge ${
                            po.status === 'completed' ? 'success' :
                            po.status === 'failed' ? 'danger' :
                            po.status === 'processing' ? 'primary' : 'warning'
                          }`}>
                            {po.status === 'completed' ? 'Thành công' :
                             po.status === 'failed' ? 'Từ chối' :
                             po.status === 'processing' ? 'Đang xử lý' : 'Chờ duyệt'}
                          </span>
                        </td>
                        <td>
                          <div className="admin-actions-cell" style={{ justifyContent: 'flex-end' }}>
                            <button
                              type="button"
                              onClick={() => setSelectedPayout(po)}
                              className="admin-btn sm secondary"
                              title="Xem chi tiết yêu cầu rút tiền"
                            >
                              <Eye size={14} />
                              <span>Chi tiết</span>
                            </button>
                            {po.status === 'pending' && (
                              <>
                                <button 
                                  disabled={processingPayoutId === po.payout_id}
                                  onClick={() => handleUpdatePayoutStatus(po.payout_id, 'completed')} 
                                  className="admin-btn sm success"
                                  title="Chuyển tiền thành công"
                                >
                                  <Check size={14} />
                                  <span>Duyệt chi</span>
                                </button>
                                <button 
                                  disabled={processingPayoutId === po.payout_id}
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

      {/* TRANSACTION DETAIL MODAL */}
      {selectedTx && (() => {
        const isIncoming = isIncomingTransaction(selectedTx);
        const amountColor = selectedTx.status === 'failed'
          ? 'var(--admin-text-muted)'
          : isIncoming
            ? 'var(--admin-success)'
            : 'var(--admin-danger)';
        return (
          <div className="modal-overlay" onClick={() => setSelectedTx(null)}>
            <div
              className="modal-card"
              style={{ maxWidth: '580px', width: '92%', maxHeight: '90vh', overflowY: 'auto' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', borderBottom: '1px solid #e2e8f0', paddingBottom: '12px' }}>
                <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <CreditCard size={20} color="var(--admin-primary)" />
                  <span>Chi tiết giao dịch</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setSelectedTx(null)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}
                >
                  <X size={20} />
                </button>
              </div>

              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '16px', marginBottom: '18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                  <div style={{ fontSize: '12px', color: 'var(--admin-text-muted)', marginBottom: '4px' }}>Số tiền giao dịch</div>
                  <div style={{ fontSize: '24px', fontWeight: 800, color: amountColor, display: 'flex', alignItems: 'center', gap: '4px' }}>
                    {isIncoming ? <ArrowUpRight size={20} /> : <ArrowDownLeft size={20} />}
                    {isIncoming ? '+' : '-'}{formatPrice(selectedTx.amount)}
                  </div>
                </div>
                <span className={`admin-badge ${
                  selectedTx.status === 'success' ? 'success' :
                  selectedTx.status === 'refunded' ? 'primary' :
                  selectedTx.status === 'failed' ? 'danger' : 'warning'
                }`}>
                  {selectedTx.status === 'success' ? 'Thành công' :
                   selectedTx.status === 'refunded' ? 'Đã hoàn tiền' :
                   selectedTx.status === 'failed' ? 'Thất bại' : 'Chờ xử lý'}
                </span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', fontSize: '13px' }}>
                <div style={{ gridColumn: '1 / -1' }}>
                  <div style={{ color: 'var(--admin-text-muted)', fontSize: '12px', marginBottom: '2px' }}>Mã giao dịch (bấm đúp để sao chép)</div>
                  <div
                    onDoubleClick={() => handleCopyId(selectedTx.transaction_id, 'mã giao dịch')}
                    title="Bấm đúp chuột để sao chép mã giao dịch"
                    style={{ fontFamily: 'monospace', fontWeight: 600, wordBreak: 'break-all', cursor: 'pointer', userSelect: 'all' }}
                  >
                    {selectedTx.transaction_id}
                  </div>
                </div>

                <div>
                  <div style={{ color: 'var(--admin-text-muted)', fontSize: '12px', marginBottom: '2px' }}>Người dùng</div>
                  <div style={{ fontWeight: 600 }}>{selectedTx.user?.full_name || selectedTx.user?.email?.split('@')[0] || 'Người dùng'}</div>
                  <div style={{ fontSize: '12px', color: 'var(--admin-text-muted)' }}>{selectedTx.user?.email}</div>
                </div>

                <div>
                  <div style={{ color: 'var(--admin-text-muted)', fontSize: '12px', marginBottom: '2px' }}>Phương thức</div>
                  <div style={{ fontWeight: 600, textTransform: 'uppercase' }}>{selectedTx.payment_method}</div>
                </div>

                <div>
                  <div style={{ color: 'var(--admin-text-muted)', fontSize: '12px', marginBottom: '2px' }}>Thời gian tạo</div>
                  <div style={{ fontWeight: 500 }}>{new Date(selectedTx.created_at).toLocaleString('vi-VN')}</div>
                </div>

                <div>
                  <div style={{ color: 'var(--admin-text-muted)', fontSize: '12px', marginBottom: '2px' }}>Thời gian thanh toán</div>
                  <div style={{ fontWeight: 500 }}>
                    {selectedTx.paid_at ? new Date(selectedTx.paid_at).toLocaleString('vi-VN') : 'Chưa ghi nhận'}
                  </div>
                </div>

                {selectedTx.booking_id && (
                  <div style={{ gridColumn: '1 / -1' }}>
                    <div style={{ color: 'var(--admin-text-muted)', fontSize: '12px', marginBottom: '2px' }}>Mã Booking / Khóa học</div>
                    <div style={{ fontFamily: 'monospace', fontSize: '12px' }}>{selectedTx.booking_id}</div>
                    {selectedTx.booking?.course?.title && (
                      <div style={{ fontWeight: 600, marginTop: '2px' }}>{selectedTx.booking.course.title}</div>
                    )}
                  </div>
                )}

                {(selectedTx.zalopay_order_id || selectedTx.zalopay_trans_id) && (
                  <>
                    <div>
                      <div style={{ color: 'var(--admin-text-muted)', fontSize: '12px', marginBottom: '2px' }}>ZaloPay Order ID</div>
                      <div style={{ fontFamily: 'monospace', fontSize: '12px' }}>{selectedTx.zalopay_order_id || '—'}</div>
                    </div>
                    <div>
                      <div style={{ color: 'var(--admin-text-muted)', fontSize: '12px', marginBottom: '2px' }}>ZaloPay Trans ID</div>
                      <div style={{ fontFamily: 'monospace', fontSize: '12px' }}>{selectedTx.zalopay_trans_id || '—'}</div>
                    </div>
                  </>
                )}

                <div style={{ gridColumn: '1 / -1' }}>
                  <div style={{ color: 'var(--admin-text-muted)', fontSize: '12px', marginBottom: '4px' }}>Nội dung / Mô tả chi tiết</div>
                  <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '10px 12px', lineHeight: 1.5 }}>
                    {selectedTx.description || selectedTx.booking?.course?.title || 'Đăng ký lớp học'}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '20px', paddingTop: '14px', borderTop: '1px solid #e2e8f0' }}>
                <button type="button" onClick={() => setSelectedTx(null)} className="admin-btn secondary">
                  Đóng
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* PAYOUT DETAIL MODAL */}
      {selectedPayout && (
        <div className="modal-overlay" onClick={() => setSelectedPayout(null)}>
          <div
            className="modal-card"
            style={{ maxWidth: '580px', width: '92%', maxHeight: '90vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', borderBottom: '1px solid #e2e8f0', paddingBottom: '12px' }}>
              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <DollarSign size={20} color="var(--admin-warning)" />
                <span>Chi tiết yêu cầu rút tiền</span>
              </h3>
              <button
                type="button"
                onClick={() => setSelectedPayout(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '16px', marginBottom: '18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <div style={{ fontSize: '12px', color: 'var(--admin-text-muted)', marginBottom: '4px' }}>Số tiền rút</div>
                <div style={{ fontSize: '24px', fontWeight: 800, color: 'var(--admin-danger)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <ArrowDownLeft size={20} />
                  -{formatPrice(selectedPayout.amount)}
                </div>
              </div>
              <span className={`admin-badge ${
                selectedPayout.status === 'completed' ? 'success' :
                selectedPayout.status === 'failed' ? 'danger' :
                selectedPayout.status === 'processing' ? 'primary' : 'warning'
              }`}>
                {selectedPayout.status === 'completed' ? 'Thành công' :
                 selectedPayout.status === 'failed' ? 'Từ chối' :
                 selectedPayout.status === 'processing' ? 'Đang xử lý' : 'Chờ duyệt'}
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', fontSize: '13px' }}>
              <div style={{ gridColumn: '1 / -1' }}>
                <div style={{ color: 'var(--admin-text-muted)', fontSize: '12px', marginBottom: '2px' }}>Mã yêu cầu rút tiền (bấm đúp để sao chép)</div>
                <div
                  onDoubleClick={() => handleCopyId(selectedPayout.payout_id, 'mã yêu cầu')}
                  title="Bấm đúp chuột để sao chép mã yêu cầu"
                  style={{ fontFamily: 'monospace', fontWeight: 600, wordBreak: 'break-all', cursor: 'pointer', userSelect: 'all' }}
                >
                  {selectedPayout.payout_id}
                </div>
              </div>

              <div>
                <div style={{ color: 'var(--admin-text-muted)', fontSize: '12px', marginBottom: '2px' }}>Gia sư</div>
                <div style={{ fontWeight: 600 }}>{selectedPayout.tutor?.user?.full_name || selectedPayout.tutor?.user?.email?.split('@')[0] || 'Gia sư'}</div>
                <div style={{ fontSize: '12px', color: 'var(--admin-text-muted)' }}>{selectedPayout.tutor?.user?.email}</div>
              </div>

              <div>
                <div style={{ color: 'var(--admin-text-muted)', fontSize: '12px', marginBottom: '2px' }}>Ngân hàng</div>
                <div style={{ fontWeight: 600 }}>{selectedPayout.bank_name || 'N/A'}</div>
              </div>

              <div>
                <div style={{ color: 'var(--admin-text-muted)', fontSize: '12px', marginBottom: '2px' }}>Số tài khoản</div>
                <div style={{ fontFamily: 'monospace', fontWeight: 600 }}>{selectedPayout.bank_account || 'N/A'}</div>
              </div>

              <div>
                <div style={{ color: 'var(--admin-text-muted)', fontSize: '12px', marginBottom: '2px' }}>Chủ tài khoản</div>
                <div style={{ fontWeight: 600 }}>{selectedPayout.account_holder_name || 'Chưa cung cấp'}</div>
              </div>

              <div>
                <div style={{ color: 'var(--admin-text-muted)', fontSize: '12px', marginBottom: '2px' }}>Thời gian gửi yêu cầu</div>
                <div style={{ fontWeight: 500 }}>{new Date(selectedPayout.created_at).toLocaleString('vi-VN')}</div>
              </div>

              <div>
                <div style={{ color: 'var(--admin-text-muted)', fontSize: '12px', marginBottom: '2px' }}>Thời gian xử lý</div>
                <div style={{ fontWeight: 500 }}>
                  {selectedPayout.processed_at ? new Date(selectedPayout.processed_at).toLocaleString('vi-VN') : 'Chưa xử lý'}
                </div>
              </div>

              {selectedPayout.admin_note && (
                <div style={{ gridColumn: '1 / -1' }}>
                  <div style={{ color: 'var(--admin-text-muted)', fontSize: '12px', marginBottom: '4px' }}>Ghi chú Admin</div>
                  <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '10px 12px' }}>
                    {selectedPayout.admin_note}
                  </div>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '20px', paddingTop: '14px', borderTop: '1px solid #e2e8f0' }}>
              {selectedPayout.status === 'pending' && (
                <>
                  <button
                    type="button"
                    disabled={processingPayoutId === selectedPayout.payout_id}
                    onClick={async () => {
                      await handleUpdatePayoutStatus(selectedPayout.payout_id, 'completed');
                      setSelectedPayout(null);
                    }}
                    className="admin-btn success"
                  >
                    <Check size={14} />
                    <span>Duyệt chi</span>
                  </button>
                  <button
                    type="button"
                    disabled={processingPayoutId === selectedPayout.payout_id}
                    onClick={async () => {
                      await handleUpdatePayoutStatus(selectedPayout.payout_id, 'failed');
                      setSelectedPayout(null);
                    }}
                    className="admin-btn danger"
                  >
                    <X size={14} />
                    <span>Từ chối</span>
                  </button>
                </>
              )}
              <button type="button" onClick={() => setSelectedPayout(null)} className="admin-btn secondary">
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};

export default TransactionHistory;
