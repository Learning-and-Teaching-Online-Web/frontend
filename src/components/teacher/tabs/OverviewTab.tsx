import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  DollarSign,
  Users,
  BookOpen,
  ClipboardList,
  ChevronRight,
  Calendar,
  Clock,
  Video,
  MapPin,
  PlusCircle,
  Search,
  Award,
  Wallet,
  AlertTriangle,
} from 'lucide-react';
import type { DashboardStats, TeacherTab } from '../../../hooks/useTeacherDashboard';
import { resolveScheduleStatusBadge } from '../../../utils/scheduleStatusHelpers';
import { formatGradeLevel } from '../../../utils/formatters';

export interface OverviewBookingItem {
  booking_id: string;
  status?: string;
  total_amount?: number | string;
  created_at?: string;
  start_time?: string;
  course_title?: string;
  student_name?: string;
  student_email?: string;
  student_avatar?: string;
  course?: {
    title?: string;
  };
  schedule?: {
    start_time?: string;
  };
  student?: {
    full_name?: string;
    user?: {
      full_name?: string;
      email?: string;
      avatar_url?: string;
    };
  };
}

export interface OverviewSessionItem {
  session_id: string;
  schedule_id?: string;
  course_title?: string;
  status?: string;
  scheduled_start?: string;
  scheduled_end?: string;
  students?: string[];
  student_name?: string;
}

export interface OverviewOfflineClassItem {
  class_id?: string;
  request_id?: string;
  code?: string;
  subject_name?: string;
  grade_level?: string;
  student_name?: string;
  district?: string;
  province?: string;
  address_detail?: string;
  sessions_per_week?: number;
  fee_amount?: number | string;
  status?: string;
  is_active_offline_class?: boolean;
  is_assigned_to_me?: boolean;
  tutor_payment_status?: string;
}

interface OverviewTabProps {
  stats: DashboardStats;
  bookings: OverviewBookingItem[];
  classSessions: OverviewSessionItem[];
  offlineClasses: OverviewOfflineClassItem[];
  walletBalance: number;
  isApprovedTutor: boolean;
  formatVND: (n: number) => string;
  formatDateString: (s: string) => string;
  setActiveTab: (t: TeacherTab) => void;
  setIsWithdrawModalOpen: (open: boolean) => void;
  onGoToDeposit: () => void;
  onCreateCourse: () => void;
  handleConfirmBooking: (id: string) => void;
  handleCancelBooking: (id: string) => void;
  isActionLocked?: (key?: string) => boolean;
}

const VIETNAMESE_WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

const formatTimeOnly = (iso?: string): string => {
  if (!iso) return '--:--';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '--:--';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

const isSameDay = (d1: Date, d2: Date): boolean =>
  d1.getFullYear() === d2.getFullYear() &&
  d1.getMonth() === d2.getMonth() &&
  d1.getDate() === d2.getDate();

function getBookingStatusBadge(status?: string): { label: string; className: string } {
  switch (status) {
    case 'pending':
      return { label: 'Chờ duyệt', className: 'badge badge-pending' };
    case 'confirmed':
      return { label: 'Đã xác nhận', className: 'badge badge-confirmed' };
    case 'completed':
      return { label: 'Hoàn thành', className: 'badge badge-completed' };
    case 'cancelled':
      return { label: 'Đã hủy', className: 'badge badge-cancelled' };
    default:
      return { label: status || 'Khác', className: 'badge badge-draft' };
  }
}

export const OverviewTab: React.FC<OverviewTabProps> = ({
  stats,
  bookings,
  classSessions,
  offlineClasses,
  walletBalance,
  isApprovedTutor,
  formatVND,
  formatDateString,
  setActiveTab,
  setIsWithdrawModalOpen,
  onGoToDeposit,
  onCreateCourse,
  handleConfirmBooking,
  handleCancelBooking,
  isActionLocked,
}) => {
  // 1. Offline classes classification (accurate ACTIVE count + pending placement fee alert)
  const { activeOfflineClasses, pendingFeeOfflineClasses, highlightedOfflineClasses } = useMemo(() => {
    const list = Array.isArray(offlineClasses) ? offlineClasses : [];
    const active = list.filter(
      (c) => Boolean(c.is_active_offline_class) && c.status === 'ACTIVE'
    );
    const pendingFee = list.filter(
      (c) =>
        !c.is_active_offline_class &&
        c.status === 'WAITING_PAYMENT' &&
        Boolean(c.is_assigned_to_me) &&
        (c.tutor_payment_status || 'PENDING') === 'PENDING'
    );
    return {
      activeOfflineClasses: active,
      pendingFeeOfflineClasses: pendingFee,
      highlightedOfflineClasses: [...pendingFee, ...active].slice(0, 4),
    };
  }, [offlineClasses]);

  // 2. Upcoming & ongoing online teaching sessions
  const upcomingSessions = useMemo(() => {
    const list = Array.isArray(classSessions) ? classSessions : [];
    const now = new Date();
    return list
      .map((s) => ({
        session: s,
        badge: resolveScheduleStatusBadge({
          status: s.status,
          startTime: s.scheduled_start,
          endTime: s.scheduled_end,
          now,
          upcomingLabel: 'Sắp diễn ra',
          completedLabel: 'Đã kết thúc',
        }),
      }))
      .filter(({ badge }) => badge.group === 'ongoing' || (badge.group === 'upcoming' && !badge.isOverdue))
      .sort((a, b) => {
        if (a.badge.group === 'ongoing' && b.badge.group !== 'ongoing') return -1;
        if (b.badge.group === 'ongoing' && a.badge.group !== 'ongoing') return 1;
        return (
          new Date(a.session.scheduled_start || 0).getTime() -
          new Date(b.session.scheduled_start || 0).getTime()
        );
      })
      .slice(0, 3);
  }, [classSessions]);

  // 3. Recent bookings (pending approvals first, then newest confirmed/completed)
  const { recentBookings, pendingBookingsCount } = useMemo(() => {
    const list = Array.isArray(bookings) ? bookings : [];
    const sorted = [...list]
      .sort((a, b) => {
        const aPending = a.status === 'pending' ? 0 : 1;
        const bPending = b.status === 'pending' ? 0 : 1;
        if (aPending !== bPending) return aPending - bPending;
        const aTime = new Date(a.created_at || a.schedule?.start_time || 0).getTime();
        const bTime = new Date(b.created_at || b.schedule?.start_time || 0).getTime();
        return bTime - aTime;
      })
      .slice(0, 5);
    return {
      recentBookings: sorted,
      pendingBookingsCount: list.filter((b) => b.status === 'pending').length,
    };
  }, [bookings]);

  const today = new Date();

  const navigateIfApproved = (tab: TeacherTab) => {
    if (isApprovedTutor) {
      setActiveTab(tab);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
      {/* ROW 1: 4 CLICKABLE KPI CARDS (ONLY ON OVERVIEW TAB) */}
      <section className="stats-grid">
        <button
          type="button"
          className={`stat-card ${isApprovedTutor ? 'stat-card--clickable' : ''}`}
          onClick={() => navigateIfApproved('wallet')}
          title={isApprovedTutor ? 'Xem chi tiết Ví tiền & Doanh thu' : undefined}
        >
          <div className="stat-icon-box earnings">
            <DollarSign size={24} />
          </div>
          <div className="stat-info">
            <span className="stat-label">Tổng thu nhập</span>
            <span className="stat-value">{formatVND(stats.totalEarnings)}</span>
          </div>
        </button>

        <button
          type="button"
          className={`stat-card ${isApprovedTutor ? 'stat-card--clickable' : ''}`}
          onClick={() => navigateIfApproved('bookings')}
          title={isApprovedTutor ? 'Xem danh sách Học sinh đăng ký' : undefined}
        >
          <div className="stat-icon-box students">
            <Users size={24} />
          </div>
          <div className="stat-info">
            <span className="stat-label">Học sinh đăng ký</span>
            <span className="stat-value">{stats.totalStudents}</span>
          </div>
        </button>

        <button
          type="button"
          className={`stat-card ${isApprovedTutor ? 'stat-card--clickable' : ''}`}
          onClick={() => navigateIfApproved('courses')}
          title={isApprovedTutor ? 'Đi tới Quản lý khóa học' : undefined}
        >
          <div className="stat-icon-box courses">
            <BookOpen size={24} />
          </div>
          <div className="stat-info">
            <span className="stat-label">Khóa học của tôi</span>
            <span className="stat-value">{stats.totalCourses}</span>
          </div>
        </button>

        <button
          type="button"
          className={`stat-card ${isApprovedTutor ? 'stat-card--clickable' : ''}`}
          onClick={() => navigateIfApproved('offline_classes')}
          title={isApprovedTutor ? 'Đi tới Lớp offline cần dạy' : undefined}
        >
          <div
            className="stat-icon-box"
            style={{ background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)', color: '#ffffff' }}
          >
            <ClipboardList size={24} />
          </div>
          <div className="stat-info">
            <span className="stat-label">Lớp Offline đang dạy</span>
            <span className="stat-value">{activeOfflineClasses.length}</span>
            {pendingFeeOfflineClasses.length > 0 && (
              <span className="stat-sub">+{pendingFeeOfflineClasses.length} lớp chờ đóng phí</span>
            )}
          </div>
        </button>
      </section>

      {/* ROW 2: MAIN 2-COLUMN OVERVIEW LAYOUT */}
      <div className="overview-layout" style={{ alignItems: 'start' }}>
        {/* LEFT COLUMN */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', minWidth: 0 }}>
          {/* 1. UPCOMING ONLINE SESSIONS */}
          <div className="section-card">
            <div className="section-header">
              <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Calendar size={18} color="#4f46e5" />
                <span>Lịch dạy Online sắp tới</span>
              </h2>
              {isApprovedTutor && (
                <button
                  type="button"
                  className="btn-secondary-db"
                  style={{ padding: '7px 12px', fontSize: '13px' }}
                  onClick={() => setActiveTab('schedules')}
                >
                  Xem lịch dạy <ChevronRight size={15} />
                </button>
              )}
            </div>

            {upcomingSessions.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {upcomingSessions.map(({ session, badge }) => {
                  const startDate = new Date(session.scheduled_start || '');
                  const isValid = !Number.isNaN(startDate.getTime());
                  const isTodaySession = isValid && isSameDay(startDate, today);
                  const dayNum = isValid ? String(startDate.getDate()).padStart(2, '0') : '--';
                  const monthLabel = isValid ? `Thg ${startDate.getMonth() + 1}` : '--';
                  const weekday = isValid ? VIETNAMESE_WEEKDAYS[startDate.getDay()] : '';
                  const studentLabel =
                    Array.isArray(session.students) && session.students.length > 0
                      ? session.students.join(', ')
                      : session.student_name || 'Chưa có học viên';
                  const roomTargetId = session.schedule_id || session.session_id;

                  return (
                    <div
                      key={session.session_id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '14px',
                        padding: '14px 16px',
                        borderRadius: '14px',
                        background: isTodaySession ? '#f8faff' : '#ffffff',
                        border: isTodaySession ? '1.5px solid #bfdbfe' : '1px solid #e2e8f0',
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flex: '1 1 260px', minWidth: 0 }}>
                        <div
                          style={{
                            minWidth: '58px',
                            padding: '8px 6px',
                            borderRadius: '10px',
                            background: isTodaySession ? '#2563eb' : '#f1f5f9',
                            color: isTodaySession ? '#ffffff' : '#1e293b',
                            textAlign: 'center',
                            lineHeight: 1.2,
                            flexShrink: 0,
                          }}
                        >
                          <div style={{ fontSize: '10.5px', fontWeight: 600, opacity: 0.85 }}>
                            {isTodaySession ? 'Hôm nay' : weekday}
                          </div>
                          <div style={{ fontSize: '18px', fontWeight: 800, margin: '2px 0' }}>{dayNum}</div>
                          <div style={{ fontSize: '10.5px', opacity: 0.85 }}>{monthLabel}</div>
                        </div>

                        <div style={{ minWidth: 0 }}>
                          <div
                            style={{
                              fontWeight: 700,
                              fontSize: '14.5px',
                              color: '#0f172a',
                              marginBottom: '4px',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {session.course_title || 'Buổi học Online'}
                          </div>
                          <div
                            style={{
                              display: 'flex',
                              flexWrap: 'wrap',
                              gap: '10px',
                              fontSize: '12.5px',
                              color: '#475569',
                            }}
                          >
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 600 }}>
                              <Clock size={13} color="#64748b" />
                              {formatTimeOnly(session.scheduled_start)} - {formatTimeOnly(session.scheduled_end)}
                            </span>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <Users size={13} color="#6366f1" />
                              {studentLabel}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                        <span
                          style={{
                            padding: '4px 10px',
                            borderRadius: '999px',
                            fontSize: '11.5px',
                            fontWeight: 600,
                            background: badge.bg,
                            color: badge.color,
                            border: `1px solid ${badge.border}`,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {badge.label}
                        </span>
                        {roomTargetId && (
                          <Link
                            to={`/classroom/${roomTargetId}`}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                              padding: '7px 12px',
                              borderRadius: '9px',
                              background: badge.group === 'ongoing' ? '#059669' : '#4f46e5',
                              color: '#ffffff',
                              fontSize: '12.5px',
                              fontWeight: 600,
                              textDecoration: 'none',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            <Video size={14} />
                            Vào dạy
                          </Link>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: '22px 12px', color: 'var(--text-light)', fontSize: '13.5px' }}>
                Hiện chưa có buổi dạy Online nào sắp diễn ra.
              </div>
            )}
          </div>

          {/* 2. OFFLINE CLASSES NEEDING ATTENTION / ACTIVE */}
          <div className="section-card">
            <div className="section-header">
              <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <ClipboardList size={18} color="#d97706" />
                <span>Lớp Offline cần chú ý &amp; đang dạy</span>
              </h2>
              {isApprovedTutor && (
                <button
                  type="button"
                  className="btn-secondary-db"
                  style={{ padding: '7px 12px', fontSize: '13px' }}
                  onClick={() => setActiveTab('offline_classes')}
                >
                  Quản lý lớp <ChevronRight size={15} />
                </button>
              )}
            </div>

            {highlightedOfflineClasses.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {highlightedOfflineClasses.map((cls, idx) => {
                  const isPendingPayment = !cls.is_active_offline_class && cls.status === 'WAITING_PAYMENT';
                  const locationText = [cls.district, cls.province].filter(Boolean).join(', ') || cls.address_detail || '';
                  const key = cls.class_id || cls.request_id || cls.code || `offline-${idx}`;

                  return (
                    <div
                      key={key}
                      onClick={() => navigateIfApproved('offline_classes')}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '12px',
                        padding: '13px 16px',
                        borderRadius: '12px',
                        background: isPendingPayment ? '#fffbeb' : '#f8fafc',
                        border: isPendingPayment ? '1.5px solid #fcd34d' : '1px solid #e2e8f0',
                        cursor: isApprovedTutor ? 'pointer' : 'default',
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ minWidth: 0, flex: '1 1 240px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
                          {cls.code && (
                            <span
                              style={{
                                fontSize: '11px',
                                fontWeight: 700,
                                fontFamily: 'monospace',
                                padding: '2px 7px',
                                borderRadius: '6px',
                                background: '#eef2ff',
                                color: '#4338ca',
                              }}
                            >
                              {cls.code}
                            </span>
                          )}
                          <span style={{ fontWeight: 700, fontSize: '14px', color: '#0f172a' }}>
                            {cls.subject_name || 'Môn học'}
                            {cls.grade_level ? ` · ${formatGradeLevel(cls.grade_level)}` : ''}
                          </span>
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', fontSize: '12.5px', color: '#475569' }}>
                          {cls.student_name && (
                            <span>Học viên: <strong>{cls.student_name}</strong></span>
                          )}
                          {locationText && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <MapPin size={13} color="#64748b" />
                              {locationText}
                            </span>
                          )}
                          {cls.sessions_per_week ? <span>{cls.sessions_per_week} buổi/tuần</span> : null}
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
                        <div style={{ textAlign: 'right' }}>
                          {isPendingPayment ? (
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                padding: '4px 10px',
                                borderRadius: '999px',
                                fontSize: '11.5px',
                                fontWeight: 700,
                                background: '#fef3c7',
                                color: '#b45309',
                                border: '1px solid #f59e0b',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              <AlertTriangle size={12} />
                              Cần đóng phí ({formatVND(Number(cls.fee_amount || 0))})
                            </span>
                          ) : (
                            <span
                              style={{
                                display: 'inline-block',
                                padding: '4px 10px',
                                borderRadius: '999px',
                                fontSize: '11.5px',
                                fontWeight: 600,
                                background: '#ecfdf5',
                                color: '#047857',
                                border: '1px solid #a7f3d0',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              Đang giảng dạy
                            </span>
                          )}
                        </div>
                        <ChevronRight size={16} color="#94a3b8" />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: '20px 12px', color: 'var(--text-light)', fontSize: '13.5px' }}>
                <div>Bạn chưa có lớp Offline nào đang giảng dạy hoặc chờ đóng phí.</div>
                <Link
                  to="/lop-hoc-moi"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    marginTop: '10px',
                    color: '#4f46e5',
                    fontWeight: 600,
                    textDecoration: 'none',
                  }}
                >
                  <Search size={14} /> Tìm lớp Offline mới
                </Link>
              </div>
            )}
          </div>

          {/* 3. RECENT COURSE BOOKINGS */}
          <div className="section-card">
            <div className="section-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <h2>Đơn đăng ký khóa học gần nhất</h2>
                {pendingBookingsCount > 0 && (
                  <span className="badge badge-pending" style={{ fontSize: '11.5px', fontWeight: 700 }}>
                    {pendingBookingsCount} chờ duyệt
                  </span>
                )}
              </div>
              {isApprovedTutor && (
                <button
                  type="button"
                  className="btn-secondary-db"
                  style={{ padding: '7px 12px', fontSize: '13px' }}
                  onClick={() => setActiveTab('bookings')}
                >
                  Xem tất cả <ChevronRight size={15} />
                </button>
              )}
            </div>

            <div className="table-responsive">
              <table className="db-table">
                <thead>
                  <tr>
                    <th>Học sinh</th>
                    <th>Khóa học</th>
                    <th>Thời gian</th>
                    <th>Trạng thái</th>
                    <th>Học phí / Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {recentBookings.map((b) => {
                    const studentName =
                      b.student?.full_name ||
                      b.student?.user?.full_name ||
                      b.student?.user?.email?.split('@')[0] ||
                      b.student_name ||
                      'Học sinh';
                    const studentEmail = b.student?.user?.email || b.student_email || '';
                    const studentAvatar =
                      b.student?.user?.avatar_url ||
                      b.student_avatar ||
                      'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&auto=format&fit=crop&q=60';
                    const courseTitle = b.course?.title || b.course_title || 'Khóa học';
                    const bookingDate = b.schedule?.start_time || b.start_time || b.created_at;
                    const statusBadge = getBookingStatusBadge(b.status);

                    return (
                      <tr key={b.booking_id}>
                        <td>
                          <div className="user-cell">
                            <img src={studentAvatar} alt={studentName} />
                            <div>
                              <span className="user-name">{studentName}</span>
                              <span className="user-sub">{studentEmail}</span>
                            </div>
                          </div>
                        </td>
                        <td style={{ fontWeight: 500 }}>{courseTitle}</td>
                        <td style={{ whiteSpace: 'nowrap', fontSize: '13px', color: '#475569' }}>
                          {bookingDate ? formatDateString(bookingDate) : '—'}
                        </td>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          <span className={statusBadge.className} style={{ whiteSpace: 'nowrap' }}>
                            {statusBadge.label}
                          </span>
                        </td>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          {b.status === 'pending' ? (
                            <div className="actions-group">
                              <button
                                type="button"
                                className="btn-action-success"
                                disabled={Boolean(isActionLocked?.(`booking-${b.booking_id}`))}
                                onClick={() => handleConfirmBooking(b.booking_id)}
                              >
                                {isActionLocked?.(`booking-${b.booking_id}`) ? 'Đang xử lý...' : 'Phê duyệt'}
                              </button>
                              <button
                                type="button"
                                className="btn-action-danger"
                                disabled={Boolean(isActionLocked?.(`booking-${b.booking_id}`))}
                                onClick={() => handleCancelBooking(b.booking_id)}
                              >
                                Hủy
                              </button>
                            </div>
                          ) : (
                            <span style={{ fontWeight: 700, color: '#059669' }}>
                              {formatVND(Number(b.total_amount || 0))}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {recentBookings.length === 0 && (
                    <tr>
                      <td colSpan={5} style={{ textAlign: 'center', padding: '26px', color: 'var(--text-light)' }}>
                        Chưa có đơn đăng ký khóa học nào.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: WALLET + QUICK ACTIONS */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Wallet Card */}
          <div className="section-card">
            <div className="section-header">
              <h2>Ví gia sư</h2>
            </div>
            <div className="wallet-card" style={{ padding: '20px', borderRadius: '15px', marginBottom: '16px' }}>
              <div className="wallet-details">
                <span className="wallet-label">Số dư khả dụng</span>
                <span className="wallet-balance" style={{ fontSize: '24px' }}>
                  {formatVND(walletBalance)}
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <button
                type="button"
                className="btn-primary-db"
                style={{ width: '100%', justifyContent: 'center' }}
                disabled={!isApprovedTutor}
                onClick={() => setIsWithdrawModalOpen(true)}
              >
                <DollarSign size={16} /> Rút tiền về ngân hàng
              </button>

              {isApprovedTutor && (
                <button
                  type="button"
                  onClick={onGoToDeposit}
                  style={{
                    width: '100%',
                    padding: '10px 16px',
                    borderRadius: '10px',
                    border: '1.5px solid #10b981',
                    background: '#ecfdf5',
                    color: '#047857',
                    fontSize: '14px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                  }}
                >
                  <Wallet size={16} /> Nạp tiền vào ví
                </button>
              )}

              {isApprovedTutor && (
                <button
                  type="button"
                  className="btn-secondary-db"
                  style={{ width: '100%', justifyContent: 'center' }}
                  onClick={() => setActiveTab('wallet')}
                >
                  Xem lịch sử giao dịch
                </button>
              )}
            </div>
          </div>

          {/* Quick Actions Card */}
          <div className="section-card">
            <div className="section-header">
              <h2>Thao tác nhanh</h2>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <button
                type="button"
                disabled={!isApprovedTutor}
                onClick={onCreateCourse}
                style={{
                  width: '100%',
                  padding: '11px 14px',
                  borderRadius: '11px',
                  border: '1px solid #e2e8f0',
                  background: '#f8fafc',
                  color: isApprovedTutor ? '#0f172a' : '#94a3b8',
                  fontSize: '13.5px',
                  fontWeight: 600,
                  cursor: isApprovedTutor ? 'pointer' : 'not-allowed',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                  <PlusCircle size={17} color={isApprovedTutor ? '#4f46e5' : '#94a3b8'} />
                  Tạo khóa học mới
                </span>
                <ChevronRight size={15} color="#94a3b8" />
              </button>

              <Link
                to="/lop-hoc-moi"
                style={{
                  width: '100%',
                  padding: '11px 14px',
                  borderRadius: '11px',
                  border: '1px solid #e2e8f0',
                  background: '#f8fafc',
                  color: '#0f172a',
                  fontSize: '13.5px',
                  fontWeight: 600,
                  textDecoration: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  boxSizing: 'border-box',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                  <Search size={17} color="#d97706" />
                  Tìm lớp Offline mới
                </span>
                <ChevronRight size={15} color="#94a3b8" />
              </Link>

              <button
                type="button"
                onClick={() => setActiveTab('profile')}
                style={{
                  width: '100%',
                  padding: '11px 14px',
                  borderRadius: '11px',
                  border: '1px solid #e2e8f0',
                  background: '#f8fafc',
                  color: '#0f172a',
                  fontSize: '13.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                  <Award size={17} color="#059669" />
                  Hồ sơ &amp; Chứng chỉ
                </span>
                <ChevronRight size={15} color="#94a3b8" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
