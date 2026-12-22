import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { Lock, Unlock, RotateCcw, AlertTriangle, X } from 'lucide-react';
import { adminApi } from '../../services/adminApi';
import { isDuplicateRequestError } from '../../services/axiosClient';
import { useActionLock } from '../../hooks/useActionLock';
import { formatInputNumber, formatVND, parseInputNumber } from '../../utils/formatters';
import type { AffectedBooking, TutorAffectedBookingsData } from '../../types/tutorRefund.types';

interface Props {
  tutorId: string;
}

function extractApiError(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null && 'response' in err) {
    const apiError = (err as { response?: { data?: { error?: string } } }).response?.data?.error;
    if (apiError) return apiError;
  }
  return fallback;
}

/** Ước tính tiền thu hồi từ gia sư, cùng công thức với backend (computeClawback). */
export function estimateClawback(amount: number, totalAmount: number, tutorReceived: number): number {
  if (totalAmount <= 0 || tutorReceived <= 0 || amount <= 0) return 0;
  return Math.min(Math.round((amount * tutorReceived) / totalAmount), Math.round(tutorReceived));
}

const sectionTitle: React.CSSProperties = {
  fontSize: '15px',
  fontWeight: 600,
  borderTop: '1px solid var(--admin-border)',
  paddingTop: '16px',
  marginBottom: '12px'
};

const TutorRefundPanel: React.FC<Props> = ({ tutorId }) => {
  const [data, setData] = useState<TutorAffectedBookingsData | null>(null);
  const [loading, setLoading] = useState(false);
  const [statusSaving, setStatusSaving] = useState(false);

  const [target, setTarget] = useState<AffectedBooking | null>(null);
  const [amountText, setAmountText] = useState('');
  const [clawback, setClawback] = useState(true);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { runWithLock } = useActionLock();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getTutorAffectedBookings(tutorId);
      if (res.success) setData(res.data);
      else toast.error(res.error || 'Không tải được danh sách đơn học viên.');
    } catch (err: unknown) {
      toast.error(extractApiError(err, 'Lỗi khi tải danh sách đơn học viên.'));
    } finally {
      setLoading(false);
    }
  }, [tutorId]);

  useEffect(() => {
    setData(null);
    load();
  }, [load]);

  const tutor = data?.tutor;
  const isSuspended = tutor?.account_status === 'suspended';
  const openBookings = data?.bookings.filter((b) => b.can_refund) ?? [];

  const handleToggleStatus = async () => {
    if (!tutor) return;
    const next = isSuspended ? 'active' : 'suspended';
    const question = next === 'suspended'
      ? 'Khóa tài khoản gia sư này?\n\n- Gia sư bị đăng xuất, không đăng nhập và không rút tiền được.\n- Các buổi học online chưa diễn ra sẽ bị hủy.\n- Tiền KHÔNG tự hoàn: bạn hoàn từng đơn ở danh sách bên dưới.'
      : 'Mở khóa tài khoản gia sư này?\n\nCác buổi đã hủy và các khoản đã hoàn sẽ KHÔNG được khôi phục.';
    if (!window.confirm(question)) return;

    await runWithLock(`tutor-status-${tutor.user_id}`, async () => {
      setStatusSaving(true);
      try {
        const res = await adminApi.updateUserStatus(tutor.user_id, next);
        if (res.success) {
          const cancelled = res.data?.suspension?.cancelledSessions;
          toast.success(next === 'suspended'
            ? `Đã khóa tài khoản${typeof cancelled === 'number' ? `, hủy ${cancelled} buổi sắp tới` : ''}.`
            : 'Đã mở khóa tài khoản.');
          await load();
        } else {
          toast.error(res.error || 'Không cập nhật được trạng thái tài khoản.');
        }
      } catch (err: unknown) {
        if (isDuplicateRequestError(err)) return;
        toast.error(extractApiError(err, 'Lỗi khi cập nhật trạng thái tài khoản.'));
      } finally {
        setStatusSaving(false);
      }
    });
  };

  const openRefund = (booking: AffectedBooking) => {
    setTarget(booking);
    setAmountText(formatInputNumber(booking.suggested_refund));
    setClawback(true);
    setNote('Hoàn tiền do gia sư bị khóa tài khoản');
  };

  const amount = parseInputNumber(amountText);
  const clawbackPreview = target && clawback ? estimateClawback(amount, target.total_amount, target.tutor_received) : 0;
  const amountError = !target
    ? ''
    : amount <= 0
      ? 'Số tiền hoàn phải lớn hơn 0.'
      : amount > target.total_amount
        ? `Không được vượt quá ${formatVND(target.total_amount)}.`
        : '';

  const submitRefund = async () => {
    if (!target || amountError) return;
    await runWithLock(`refund-booking-${target.booking_id}`, async () => {
      setSubmitting(true);
      try {
        const res = await adminApi.refundBooking(target.booking_id, { amount, clawbackFromTutor: clawback, note: note.trim() || undefined });
        if (res.success && res.data) {
          toast.success(`Đã hoàn ${formatVND(res.data.refund_amount)} vào ví học viên${res.data.clawback_amount ? `, thu hồi ${formatVND(res.data.clawback_amount)} từ ví gia sư` : ''}.`);
          setTarget(null);
          await load();
        } else {
          toast.error(res.error || 'Hoàn tiền thất bại.');
        }
      } catch (err: unknown) {
        if (isDuplicateRequestError(err)) return;
        toast.error(extractApiError(err, 'Hoàn tiền thất bại.'));
        await load();
      } finally {
        setSubmitting(false);
      }
    });
  };

  return (
    <div>
      <h4 style={sectionTitle}>Tài khoản & hoàn tiền học viên</h4>

      {loading && !data ? (
        <div style={{ color: 'var(--admin-text-muted)', fontSize: '13px' }}>Đang tải...</div>
      ) : !tutor ? null : (
        <>
          {/* Trạng thái tài khoản + ví */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '13px' }}>
              <div>
                Tài khoản:{' '}
                <span className={`admin-badge ${isSuspended ? 'danger' : 'success'}`}>{isSuspended ? 'Đã khóa' : 'Đang hoạt động'}</span>
              </div>
              <div>
                Số dư ví gia sư:{' '}
                <strong style={{ color: tutor.wallet_balance < 0 ? 'var(--admin-danger)' : 'inherit' }}>{formatVND(tutor.wallet_balance)}</strong>
                {tutor.frozen_balance > 0 && <span style={{ color: 'var(--admin-text-muted)' }}> (đang chờ rút: {formatVND(tutor.frozen_balance)})</span>}
              </div>
            </div>
            <button
              type="button"
              onClick={handleToggleStatus}
              disabled={statusSaving}
              className={`admin-btn sm ${isSuspended ? 'success' : 'danger'}`}
              style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              {isSuspended ? <Unlock size={14} /> : <Lock size={14} />}
              <span>{isSuspended ? 'Mở khóa tài khoản' : 'Khóa tài khoản'}</span>
            </button>
          </div>

          {data!.pending_payouts.length > 0 && (
            <div style={{ display: 'flex', gap: '8px', fontSize: '12px', padding: '8px 12px', borderRadius: '8px', background: '#fef3c7', color: '#92400e', marginBottom: '12px' }}>
              <AlertTriangle size={16} style={{ flexShrink: 0 }} />
              <span>
                Gia sư còn {data!.pending_payouts.length} lệnh rút tiền chưa xử lý (tổng {formatVND(data!.pending_payouts.reduce((s, p) => s + p.amount, 0))}).
                Nên chuyển lệnh "Chờ xử lý" sang "Thất bại" ở trang Giao dịch để tiền về lại ví trước khi thu hồi. Lệnh "Đang chuyển khoản" cần kiểm tra với ngân hàng.
              </span>
            </div>
          )}

          {/* Danh sách đơn */}
          <div style={{ fontSize: '13px', color: 'var(--admin-text-muted)', marginBottom: '8px' }}>
            {openBookings.length > 0
              ? `${openBookings.length} đơn đang học có thể hoàn tiền.`
              : 'Không có đơn nào đang học cần hoàn tiền.'}
          </div>

          {data!.bookings.length > 0 && (
            <div style={{ overflowX: 'auto' }}>
              <table className="admin-table" style={{ width: '100%', fontSize: '12px' }}>
                <thead>
                  <tr>
                    <th>Học viên</th>
                    <th>Khóa học</th>
                    <th>Đã trả</th>
                    <th>Tiến độ</th>
                    <th>Gợi ý hoàn</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {data!.bookings.map((b) => (
                    <tr key={b.booking_id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{b.student.full_name || b.student.email || 'Học viên'}</div>
                        {b.student.student_code && <div style={{ color: 'var(--admin-text-muted)' }}>{b.student.student_code}</div>}
                      </td>
                      <td>
                        <div>{b.course.title}</div>
                        <div style={{ color: 'var(--admin-text-muted)' }}>{b.course.type === 'video' ? 'Video' : 'Trực tuyến'}</div>
                      </td>
                      <td>{b.total_amount > 0 ? formatVND(b.total_amount) : 'Miễn phí'}</td>
                      <td>{b.done_units}/{b.total_units} {b.unit_label}</td>
                      <td>{b.can_refund ? formatVND(b.suggested_refund) : '—'}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        {b.status === 'refunded' ? (
                          <span className="admin-badge success">Đã hoàn {b.refunded_amount > 0 ? formatVND(b.refunded_amount) : ''}</span>
                        ) : b.can_refund ? (
                          <button type="button" className="admin-btn sm secondary" onClick={() => openRefund(b)} style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <RotateCcw size={12} /> Hoàn tiền
                          </button>
                        ) : (
                          <span style={{ color: 'var(--admin-text-muted)' }}>Không cần hoàn</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* Hộp thoại hoàn tiền */}
      {target && (
        <div
          role="dialog"
          aria-modal="true"
          style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.55)', zIndex: 99999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}
          onClick={() => !submitting && setTarget(null)}
        >
          <div
            className="admin-card"
            style={{ width: '100%', maxWidth: '480px', display: 'flex', flexDirection: 'column', gap: '14px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '17px' }}>Hoàn tiền cho học viên</h3>
              <button type="button" onClick={() => setTarget(null)} disabled={submitting} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--admin-text-muted)' }} aria-label="Đóng">
                <X size={18} />
              </button>
            </div>

            <div style={{ fontSize: '13px', display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '4px 12px' }}>
              <span style={{ color: 'var(--admin-text-muted)' }}>Học viên</span>
              <span>{target.student.full_name || target.student.email}</span>
              <span style={{ color: 'var(--admin-text-muted)' }}>Khóa học</span>
              <span>{target.course.title}</span>
              <span style={{ color: 'var(--admin-text-muted)' }}>Học viên đã trả</span>
              <span>{formatVND(target.total_amount)}</span>
              <span style={{ color: 'var(--admin-text-muted)' }}>Gia sư đã nhận</span>
              <span>{formatVND(target.tutor_received)}</span>
              <span style={{ color: 'var(--admin-text-muted)' }}>Tiến độ</span>
              <span>{target.done_units}/{target.total_units} {target.unit_label} · gợi ý hoàn {formatVND(target.suggested_refund)}</span>
            </div>

            <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px', fontWeight: 600 }}>
              Số tiền hoàn vào ví học viên (VNĐ)
              <input
                className="admin-search-input"
                style={{ minWidth: '100%' }}
                inputMode="numeric"
                value={amountText}
                onChange={(e) => setAmountText(formatInputNumber(e.target.value))}
              />
              {amountError && <span style={{ color: 'var(--admin-danger)', fontWeight: 400 }}>{amountError}</span>}
            </label>

            <label style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', fontSize: '13px' }}>
              <input type="checkbox" checked={clawback} onChange={(e) => setClawback(e.target.checked)} style={{ marginTop: '3px' }} />
              <span>
                Trừ vào ví gia sư <strong>{formatVND(clawbackPreview)}</strong>
                <span style={{ display: 'block', color: 'var(--admin-text-muted)' }}>
                  Theo tỉ lệ gia sư đã nhận. Ví có thể bị âm. Bỏ chọn nếu nền tảng chịu toàn bộ.
                </span>
              </span>
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px', fontWeight: 600 }}>
              Ghi chú
              <input className="admin-search-input" style={{ minWidth: '100%' }} value={note} onChange={(e) => setNote(e.target.value)} />
            </label>

            <div style={{ fontSize: '12px', color: 'var(--admin-text-muted)' }}>
              Nền tảng chịu: {formatVND(Math.max(0, amount - clawbackPreview))}. Thao tác không thể hoàn tác.
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button type="button" className="admin-btn sm secondary" onClick={() => setTarget(null)} disabled={submitting}>Hủy</button>
              <button type="button" className="admin-btn sm danger" onClick={submitRefund} disabled={submitting || !!amountError}>
                {submitting ? 'Đang hoàn...' : `Xác nhận hoàn ${formatVND(amount)}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TutorRefundPanel;
