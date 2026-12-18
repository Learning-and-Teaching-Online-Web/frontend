import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import AdminLayout from '../../components/admin/AdminLayout';
import { adminApi } from '../../services/adminApi';
import type { AdminDashboardStatsData } from '../../types/adminStats.types';
import {
  Users,
  DollarSign,
  TrendingUp,
  TrendingDown,
  Wallet,
  BarChart3,
  CreditCard,
  Award,
  BookCheck,
  CalendarCheck,
  Clock,
  AlertCircle,
  Search,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  Layers,
} from 'lucide-react';
import { toast } from 'react-toastify';

type ChartMetricMode = 'both' | 'netRevenue' | 'gmv';

const formatCurrency = (value: number): string =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value);

const formatCompactVnd = (value: number): string => {
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1)}B`;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${Math.round(value / 1_000)}K`;
  return String(value);
};

function renderGrowthBadge(percent: number | null, comparisonLabel: string): React.ReactNode {
  if (percent === null) return null;
  const isPositive = percent > 0;
  const isZero = percent === 0;
  const bg = isZero ? '#f1f5f9' : isPositive ? '#ecfdf5' : '#fef2f2';
  const color = isZero ? '#475569' : isPositive ? '#059669' : '#dc2626';

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        padding: '2px 8px',
        borderRadius: '999px',
        fontSize: '11px',
        fontWeight: 700,
        background: bg,
        color,
        marginTop: '6px',
        width: 'fit-content',
      }}
    >
      {isPositive ? <TrendingUp size={12} /> : !isZero ? <TrendingDown size={12} /> : null}
      {isPositive ? `+${percent}%` : `${percent}%`} {comparisonLabel}
    </span>
  );
}

const AdminDashboard: React.FC = () => {
  const now = new Date();
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number | 'all'>(now.getMonth() + 1);
  const [chartMode, setChartMode] = useState<ChartMetricMode>('both');
  const [hoveredMonth, setHoveredMonth] = useState<number | null>(null);

  const [stats, setStats] = useState<AdminDashboardStatsData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  // Tutor earnings search & pagination
  const [tutorSearch, setTutorSearch] = useState<string>('');
  const [tutorPage, setTutorPage] = useState<number>(1);
  const TUTORS_PER_PAGE = 5;

  useEffect(() => {
    let active = true;
    const loadStats = async () => {
      if (stats) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      try {
        const response = await adminApi.getStats({
          year: selectedYear,
          month: selectedMonth,
        });
        if (!active) return;
        if (response.success && response.data) {
          setStats(response.data);
        } else {
          toast.error(response.error || 'Lấy số liệu thống kê thất bại.');
        }
      } catch {
        if (active) {
          toast.error('Lỗi kết nối máy chủ.');
        }
      } finally {
        if (active) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    };
    void loadStats();
    return () => {
      active = false;
    };
  }, [selectedYear, selectedMonth]);

  const periodLabel =
    selectedMonth === 'all' ? `Cả năm ${selectedYear}` : `Tháng ${selectedMonth}/${selectedYear}`;

  const comparisonLabel =
    selectedMonth === 'all'
      ? `so với năm ${selectedYear - 1}`
      : selectedMonth === 1
        ? `so với T12/${selectedYear - 1}`
        : `so với T${selectedMonth - 1}/${selectedYear}`;

  const filteredTutors = useMemo(() => {
    const list = stats?.tutorEarnings || [];
    const q = tutorSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.email.toLowerCase().includes(q) ||
        (t.tutor_code || '').toLowerCase().includes(q)
    );
  }, [stats?.tutorEarnings, tutorSearch]);

  const totalTutorPages = Math.max(1, Math.ceil(filteredTutors.length / TUTORS_PER_PAGE));
  const paginatedTutors = filteredTutors.slice(
    (tutorPage - 1) * TUTORS_PER_PAGE,
    tutorPage * TUTORS_PER_PAGE
  );

  const chartMaxValue = useMemo(() => {
    const series = stats?.monthlySeries || [];
    let maxVal = 0;
    for (const point of series) {
      if (chartMode === 'netRevenue') {
        maxVal = Math.max(maxVal, point.netRevenue);
      } else if (chartMode === 'gmv') {
        maxVal = Math.max(maxVal, point.gmv);
      } else {
        maxVal = Math.max(maxVal, point.gmv, point.netRevenue);
      }
    }
    return maxVal > 0 ? maxVal : 1;
  }, [stats?.monthlySeries, chartMode]);

  const hoveredPoint = useMemo(() => {
    if (!stats?.monthlySeries) return null;
    if (hoveredMonth !== null) {
      return stats.monthlySeries.find((m) => m.month === hoveredMonth) || null;
    }
    if (typeof selectedMonth === 'number') {
      return stats.monthlySeries.find((m) => m.month === selectedMonth) || null;
    }
    return null;
  }, [stats?.monthlySeries, hoveredMonth, selectedMonth]);

  const totalPeriodNetRevenue = stats?.selectedPeriodRevenue.netRevenue || 0;
  const totalChannelGmv = (stats?.revenueByChannel || []).reduce((sum, c) => sum + c.gmv, 0);

  return (
    <AdminLayout title="Thống kê & Tài chính hệ thống">
      {loading ? (
        <div style={{ color: 'var(--admin-text-muted)', padding: '24px 0' }}>
          Đang tải số liệu thống kê...
        </div>
      ) : stats ? (
        <>
          {/* PERIOD FILTER BAR */}
          <div
            className="admin-card"
            style={{
              padding: '16px 20px',
              marginBottom: '22px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '14px',
            }}
          >
            <div style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>
              Kỳ báo cáo: <span style={{ color: '#4f46e5' }}>{periodLabel}</span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <select
                aria-label="Chọn tháng thống kê"
                value={selectedMonth}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedMonth(val === 'all' ? 'all' : Number(val));
                  setTutorPage(1);
                }}
                style={{
                  padding: '8px 12px',
                  borderRadius: '8px',
                  border: '1px solid var(--admin-border)',
                  background: '#ffffff',
                  fontSize: '13px',
                  fontWeight: 600,
                  color: '#0f172a',
                  cursor: 'pointer',
                }}
              >
                <option value="all">Cả năm {selectedYear}</option>
                {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
                  <option key={m} value={m}>
                    Tháng {m}/{selectedYear}
                  </option>
                ))}
              </select>

              <select
                aria-label="Chọn năm thống kê"
                value={selectedYear}
                onChange={(e) => {
                  setSelectedYear(Number(e.target.value));
                  setTutorPage(1);
                }}
                style={{
                  padding: '8px 12px',
                  borderRadius: '8px',
                  border: '1px solid var(--admin-border)',
                  background: '#ffffff',
                  fontSize: '13px',
                  fontWeight: 600,
                  color: '#0f172a',
                  cursor: 'pointer',
                }}
              >
                {stats.period.availableYears.map((y) => (
                  <option key={y} value={y}>
                    Năm {y}
                  </option>
                ))}
              </select>

              {refreshing && (
                <span style={{ fontSize: '12px', color: '#4f46e5', fontWeight: 600 }}>
                  Đang cập nhật...
                </span>
              )}
            </div>
          </div>

          {/* ROW 1: 4 FINANCIAL & OVERVIEW KPI CARDS */}
          <div className="admin-stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
            {/* Card 1: Net Platform Revenue */}
            <div className="admin-stat-card" style={{ alignItems: 'flex-start' }}>
              <div className="admin-stat-icon-wrapper success" style={{ flexShrink: 0 }}>
                <DollarSign size={26} />
              </div>
              <div className="admin-stat-details" style={{ minWidth: 0 }}>
                <span className="admin-stat-label">Doanh thu hệ thống ({periodLabel})</span>
                <span className="admin-stat-value" style={{ fontSize: '22px', color: '#15803d', marginTop: '4px' }}>
                  {formatCurrency(stats.selectedPeriodRevenue.netRevenue)}
                </span>
                {renderGrowthBadge(stats.netRevenueGrowthPercent, comparisonLabel)}
                <span style={{ fontSize: '11px', color: '#64748b', marginTop: '6px' }}>
                  Hoa hồng &amp; phí dịch vụ thực nhận
                </span>
                <span style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>
                  Tổng từ trước đến nay: <strong>{formatCurrency(stats.allTimeRevenue.netRevenue)}</strong>
                </span>
              </div>
            </div>

            {/* Card 2: Total GMV */}
            <div className="admin-stat-card" style={{ alignItems: 'flex-start' }}>
              <div className="admin-stat-icon-wrapper primary" style={{ flexShrink: 0 }}>
                <BarChart3 size={26} />
              </div>
              <div className="admin-stat-details" style={{ minWidth: 0 }}>
                <span className="admin-stat-label">Tổng giá trị giao dịch ({periodLabel})</span>
                <span className="admin-stat-value" style={{ fontSize: '22px', color: '#4338ca', marginTop: '4px' }}>
                  {formatCurrency(stats.selectedPeriodRevenue.gmv)}
                </span>
                {renderGrowthBadge(stats.gmvGrowthPercent, comparisonLabel)}
                <span style={{ fontSize: '11px', color: '#64748b', marginTop: '6px' }}>
                  Tổng tiền học viên đã thanh toán
                </span>
                <span style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>
                  Tổng từ trước đến nay: <strong>{formatCurrency(stats.allTimeRevenue.gmv)}</strong>
                </span>
              </div>
            </div>

            {/* Card 3: Wallet Liability */}
            <div className="admin-stat-card" style={{ alignItems: 'flex-start' }}>
              <div className="admin-stat-icon-wrapper warning" style={{ flexShrink: 0 }}>
                <Wallet size={26} />
              </div>
              <div className="admin-stat-details" style={{ minWidth: 0, width: '100%' }}>
                <span className="admin-stat-label">Tiền đang giữ trong ví</span>
                <span className="admin-stat-value" style={{ fontSize: '22px', color: '#b45309', marginTop: '4px' }}>
                  {formatCurrency(
                    stats.walletLiability.totalAvailableBalance + stats.walletLiability.totalFrozenBalance
                  )}
                </span>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', marginTop: '8px', fontSize: '11.5px', color: '#475569' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                    <span>Ví Học viên:</span>
                    <strong>{formatCurrency(stats.walletLiability.totalStudentBalance)}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                    <span>Ví Gia sư:</span>
                    <strong>{formatCurrency(stats.walletLiability.totalTutorBalance)}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', color: '#64748b' }}>
                    <span>Đang chờ gia sư rút:</span>
                    <strong>{formatCurrency(stats.walletLiability.totalFrozenBalance)}</strong>
                  </div>
                </div>
              </div>
            </div>

            {/* Card 4: Platform Users & Courses */}
            <div className="admin-stat-card" style={{ alignItems: 'flex-start' }}>
              <div className="admin-stat-icon-wrapper danger" style={{ flexShrink: 0, backgroundColor: '#ede9fe', color: '#6d28d9' }}>
                <Users size={26} />
              </div>
              <div className="admin-stat-details" style={{ minWidth: 0, width: '100%' }}>
                <span className="admin-stat-label">Quy mô hệ thống</span>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '8px' }}>
                  <div style={{ fontSize: '12.5px', color: '#334155' }}>
                    <strong style={{ fontSize: '16px', color: '#0f172a' }}>{stats.totalStudents}</strong> Học viên
                  </div>
                  <div style={{ fontSize: '12.5px', color: '#334155' }}>
                    <strong style={{ fontSize: '16px', color: '#0f172a' }}>{stats.totalTutors}</strong> Gia sư
                  </div>
                  <div style={{ fontSize: '12.5px', color: '#334155' }}>
                    <strong style={{ fontSize: '16px', color: '#0f172a' }}>{stats.totalCourses}</strong> Khóa học
                  </div>
                  <div style={{ fontSize: '12.5px', color: '#334155' }}>
                    <strong style={{ fontSize: '16px', color: '#0f172a' }}>{stats.bookingStats.activeOfflineClasses}</strong> Lớp Offline
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ROW 2: ACTIONABLE ADMIN QUEUE */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '14px',
              marginBottom: '24px',
            }}
          >
            {[
              {
                label: 'Hồ sơ Gia sư chờ duyệt',
                count: stats.pendingActions.pendingTutors,
                sub: 'Cần xác minh bằng cấp',
                to: '/admin/tutors',
                accent: '#4f46e5',
              },
              {
                label: 'Yêu cầu rút tiền chờ duyệt',
                count: stats.pendingActions.pendingPayoutsCount,
                sub:
                  stats.pendingActions.pendingPayoutsAmount > 0
                    ? `Tổng tiền chờ chuyển: ${formatCurrency(stats.pendingActions.pendingPayoutsAmount)}`
                    : 'Hiện không có yêu cầu nào',
                to: '/admin/payouts',
                accent: '#d97706',
              },
              {
                label: 'Video bài giảng chờ duyệt',
                count: stats.pendingActions.pendingVideoLessons,
                sub: 'Kiểm duyệt nội dung khóa Video',
                to: '/admin/courses',
                accent: '#0891b2',
              },
              {
                label: 'Lớp Offline & Đơn hoàn tiền',
                count: stats.pendingActions.pendingClassRequests + stats.pendingActions.pendingRefundTickets,
                sub: `${stats.pendingActions.pendingClassRequests} yêu cầu lớp · ${stats.pendingActions.pendingRefundTickets} đơn hoàn tiền`,
                to: '/admin/class-requests',
                accent: '#dc2626',
              },
            ].map((item) => (
              <Link
                key={item.label}
                to={item.to}
                style={{
                  textDecoration: 'none',
                  background: '#ffffff',
                  border: `1px solid ${item.count > 0 ? item.accent : 'var(--admin-border)'}`,
                  borderLeft: `4px solid ${item.count > 0 ? item.accent : '#cbd5e1'}`,
                  borderRadius: '10px',
                  padding: '14px 16px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '12px',
                  transition: 'transform 0.15s ease',
                }}
              >
                <div>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: '#475569' }}>{item.label}</div>
                  <div style={{ fontSize: '20px', fontWeight: 800, color: item.count > 0 ? item.accent : '#64748b', marginTop: '2px' }}>
                    {item.count}
                  </div>
                  <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>{item.sub}</div>
                </div>
                <ArrowRight size={18} color={item.count > 0 ? item.accent : '#94a3b8'} />
              </Link>
            ))}
          </div>

          {/* ROW 3: MONTHLY REVENUE CHART + REVENUE BREAKDOWN */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'minmax(0, 1.65fr) minmax(0, 1fr)',
              gap: '24px',
              marginBottom: '24px',
            }}
          >
            {/* Monthly Bar Chart */}
            <div className="admin-card" style={{ marginBottom: 0 }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '12px',
                  marginBottom: '16px',
                }}
              >
                <div>
                  <h2 style={{ fontSize: '17px', fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <BarChart3 size={19} color="var(--admin-primary)" />
                    <span>Biểu đồ doanh thu theo tháng ({selectedYear})</span>
                  </h2>
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: '3px' }}>
                    Bấm vào cột bất kỳ để lọc chi tiết theo tháng đó.
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '6px' }}>
                  {(
                    [
                      { id: 'both', label: 'So sánh cả hai' },
                      { id: 'netRevenue', label: 'Doanh thu hệ thống' },
                      { id: 'gmv', label: 'Tổng giao dịch' },
                    ] as const
                  ).map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setChartMode(mode.id)}
                      style={{
                        padding: '6px 10px',
                        borderRadius: '7px',
                        fontSize: '12px',
                        fontWeight: 600,
                        cursor: 'pointer',
                        border: chartMode === mode.id ? '1px solid #4f46e5' : '1px solid var(--admin-border)',
                        background: chartMode === mode.id ? '#eef2ff' : '#ffffff',
                        color: chartMode === mode.id ? '#4f46e5' : '#475569',
                      }}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Legend */}
              <div style={{ display: 'flex', gap: '16px', marginBottom: '12px', fontSize: '12px', color: '#475569' }}>
                {(chartMode === 'both' || chartMode === 'gmv') && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ width: '12px', height: '12px', borderRadius: '3px', background: '#c7d2fe', display: 'inline-block' }} />
                    Tổng giá trị giao dịch
                  </span>
                )}
                {(chartMode === 'both' || chartMode === 'netRevenue') && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ width: '12px', height: '12px', borderRadius: '3px', background: '#16a34a', display: 'inline-block' }} />
                    Doanh thu hệ thống
                  </span>
                )}
              </div>

              {/* Bars */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(12, minmax(0, 1fr))',
                  gap: '8px',
                  alignItems: 'end',
                  height: '220px',
                  padding: '16px 8px 8px 8px',
                  borderBottom: '1px solid #e2e8f0',
                  background: '#f8fafc',
                  borderRadius: '10px',
                }}
              >
                {stats.monthlySeries.map((pt) => {
                  const isSelected = selectedMonth === pt.month;
                  const gmvHeight = pt.gmv > 0 ? Math.max(6, Math.round((pt.gmv / chartMaxValue) * 165)) : 2;
                  const netHeight = pt.netRevenue > 0 ? Math.max(6, Math.round((pt.netRevenue / chartMaxValue) * 165)) : 2;
                  return (
                    <button
                      key={pt.month}
                      type="button"
                      onClick={() => {
                        setSelectedMonth(isSelected ? 'all' : pt.month);
                        setTutorPage(1);
                      }}
                      onMouseEnter={() => setHoveredMonth(pt.month)}
                      onMouseLeave={() => setHoveredMonth(null)}
                      title={`${pt.label}/${selectedYear} — Doanh thu hệ thống: ${formatCurrency(pt.netRevenue)} | Tổng giao dịch: ${formatCurrency(pt.gmv)}`}
                      style={{
                        border: 'none',
                        background: isSelected ? 'rgba(79, 70, 229, 0.08)' : 'transparent',
                        borderRadius: '8px',
                        padding: '6px 2px 4px 2px',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'flex-end',
                        height: '100%',
                        outline: isSelected ? '1.5px solid #4f46e5' : 'none',
                      }}
                    >
                      <div
                        style={{
                          fontSize: '10px',
                          fontWeight: 700,
                          color: isSelected ? '#4f46e5' : '#64748b',
                          marginBottom: '4px',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {pt.netRevenue > 0 || pt.gmv > 0
                          ? formatCompactVnd(chartMode === 'gmv' ? pt.gmv : pt.netRevenue)
                          : ''}
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'flex-end',
                          justifyContent: 'center',
                          gap: '3px',
                          height: '165px',
                          width: '100%',
                        }}
                      >
                        {(chartMode === 'both' || chartMode === 'gmv') && (
                          <div
                            style={{
                              width: chartMode === 'both' ? '42%' : '64%',
                              height: `${gmvHeight}px`,
                              borderRadius: '4px 4px 0 0',
                              background: isSelected ? '#818cf8' : '#c7d2fe',
                              transition: 'height 0.25s ease',
                            }}
                          />
                        )}
                        {(chartMode === 'both' || chartMode === 'netRevenue') && (
                          <div
                            style={{
                              width: chartMode === 'both' ? '42%' : '64%',
                              height: `${netHeight}px`,
                              borderRadius: '4px 4px 0 0',
                              background: isSelected ? '#15803d' : '#22c55e',
                              transition: 'height 0.25s ease',
                            }}
                          />
                        )}
                      </div>

                      <span
                        style={{
                          fontSize: '11px',
                          fontWeight: isSelected ? 800 : 600,
                          color: isSelected ? '#4f46e5' : '#475569',
                          marginTop: '6px',
                        }}
                      >
                        {pt.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Active / Hovered Month Strip */}
              <div
                style={{
                  marginTop: '14px',
                  padding: '12px 14px',
                  borderRadius: '10px',
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  display: 'flex',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '10px',
                  fontSize: '12.5px',
                }}
              >
                {hoveredPoint ? (
                  <>
                    <strong style={{ color: '#0f172a' }}>
                      Chi tiết {hoveredPoint.label}/{selectedYear}:
                    </strong>
                    <span>
                      Tổng giao dịch: <strong style={{ color: '#4338ca' }}>{formatCurrency(hoveredPoint.gmv)}</strong>
                    </span>
                    <span>
                      Doanh thu hệ thống: <strong style={{ color: '#15803d' }}>{formatCurrency(hoveredPoint.netRevenue)}</strong>
                    </span>
                    <span style={{ color: '#64748b' }}>
                      ({hoveredPoint.bookingsCount} khóa học · {hoveredPoint.offlineClassesCount} lớp Offline)
                    </span>
                  </>
                ) : (
                  <span style={{ color: '#64748b' }}>
                    Di chuột hoặc bấm vào bất kỳ tháng nào trên biểu đồ để xem chi tiết doanh thu tháng đó.
                  </span>
                )}
              </div>
            </div>

            {/* Revenue Structure & Channels */}
            <div className="admin-card" style={{ marginBottom: 0 }}>
              <h2 style={{ fontSize: '17px', fontWeight: 700, margin: '0 0 16px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Layers size={19} color="var(--admin-primary)" />
                <span>Cơ cấu nguồn thu ({periodLabel})</span>
              </h2>

              {/* 3 Net Revenue Sources */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '22px' }}>
                {[
                  {
                    label: 'Hoa hồng khóa học Online / Video',
                    amount: stats.selectedPeriodRevenue.courseCommission,
                    color: '#4f46e5',
                  },
                  {
                    label: 'Phí nhận lớp Gia sư Offline',
                    amount: stats.selectedPeriodRevenue.offlineCommission,
                    color: '#16a34a',
                  },
                  {
                    label: 'Tiền phạt giữ lại khi hủy lớp',
                    amount: stats.selectedPeriodRevenue.penaltyRevenue,
                    color: '#d97706',
                  },
                ].map((src) => {
                  const pct =
                    totalPeriodNetRevenue > 0 ? Math.round((src.amount / totalPeriodNetRevenue) * 100) : 0;
                  return (
                    <div key={src.label}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '5px' }}>
                        <span style={{ color: '#334155', fontWeight: 600 }}>{src.label}</span>
                        <span style={{ fontWeight: 700, color: '#0f172a' }}>
                          {formatCurrency(src.amount)} <span style={{ color: '#64748b', fontWeight: 500 }}>({pct}%)</span>
                        </span>
                      </div>
                      <div style={{ height: '8px', borderRadius: '999px', background: '#f1f5f9', overflow: 'hidden' }}>
                        <div
                          style={{
                            width: `${pct}%`,
                            height: '100%',
                            background: src.color,
                            borderRadius: '999px',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Channel GMV Breakdown */}
              <div style={{ borderTop: '1px dashed #cbd5e1', paddingTop: '16px' }}>
                <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a', marginBottom: '12px' }}>
                  Phân bổ theo loại sản phẩm
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {stats.revenueByChannel.map((ch) => {
                    const gmvPct = totalChannelGmv > 0 ? Math.round((ch.gmv / totalChannelGmv) * 100) : 0;
                    return (
                      <div
                        key={ch.channel}
                        style={{
                          padding: '10px 12px',
                          borderRadius: '10px',
                          background: '#f8fafc',
                          border: '1px solid #e2e8f0',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '10px',
                        }}
                      >
                        <div>
                          <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>{ch.label}</div>
                          <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                            {ch.orderCount} đơn · Chiếm {gmvPct}% tổng giao dịch
                          </div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div
                            title="Doanh thu hệ thống thực nhận"
                            style={{ fontSize: '13px', fontWeight: 700, color: '#15803d' }}
                          >
                            +{formatCurrency(ch.platformRevenue)}
                          </div>
                          <div style={{ fontSize: '11px', color: '#64748b' }}>
                            Tổng giao dịch: {formatCurrency(ch.gmv)}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* ROW 4: PAYMENT GATEWAY STATS (ZALOPAY VS WALLET) + CLASS PERFORMANCE */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'minmax(0, 1.2fr) minmax(0, 1fr)',
              gap: '24px',
              marginBottom: '24px',
            }}
          >
            {/* Payment Gateways */}
            <div className="admin-card" style={{ marginBottom: 0 }}>
              <h2 style={{ fontSize: '17px', fontWeight: 700, margin: '0 0 16px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <CreditCard size={19} color="#0068ff" />
                <span>Thống kê cổng thanh toán ({periodLabel})</span>
              </h2>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {stats.paymentGateways.map((gw) => {
                  const accent = gw.method === 'zalopay' ? '#0068ff' : '#4f46e5';
                  const badgeBg = gw.method === 'zalopay' ? '#eff6ff' : '#eef2ff';
                  return (
                    <div
                      key={gw.method}
                      style={{
                        padding: '14px 16px',
                        borderRadius: '10px',
                        border: '1px solid #e2e8f0',
                        background: '#ffffff',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '12px',
                      }}
                    >
                      <div>
                        <span
                          style={{
                            display: 'inline-block',
                            padding: '3px 10px',
                            borderRadius: '999px',
                            fontSize: '12px',
                            fontWeight: 700,
                            background: badgeBg,
                            color: accent,
                            marginBottom: '6px',
                          }}
                        >
                          {gw.label}
                        </span>
                        <div style={{ fontSize: '12.5px', color: '#475569' }}>
                          Thành công: <strong style={{ color: '#15803d' }}>{gw.successCount}</strong> · Thất bại:{' '}
                          <strong style={{ color: '#dc2626' }}>{gw.failedCount}</strong> · Chờ:{' '}
                          <strong style={{ color: '#d97706' }}>{gw.pendingCount}</strong>
                        </div>
                      </div>

                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
                          {formatCurrency(gw.successAmount)}
                        </div>
                        <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                          Tỷ lệ thành công: <strong>{gw.successRate}%</strong>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Class Performance */}
            <div className="admin-card" style={{ marginBottom: 0 }}>
              <h2 style={{ fontSize: '17px', fontWeight: 700, margin: '0 0 16px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <TrendingUp size={19} color="var(--admin-primary)" />
                <span>Hiệu suất đơn học & Lớp Offline</span>
              </h2>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div style={{ background: '#f8fafc', padding: '14px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                  <CalendarCheck size={20} color="#4f46e5" />
                  <div style={{ fontSize: '22px', fontWeight: 800, marginTop: '6px', color: '#0f172a' }}>
                    {stats.bookingStats.paid} / {stats.bookingStats.total}
                  </div>
                  <div style={{ fontSize: '12px', color: '#475569', marginTop: '2px' }}>
                    Đơn khóa học đã thanh toán ({stats.bookingStats.paidConversionRate}%)
                  </div>
                </div>

                <div style={{ background: '#f8fafc', padding: '14px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                  <BookCheck size={20} color="#16a34a" />
                  <div style={{ fontSize: '22px', fontWeight: 800, marginTop: '6px', color: '#0f172a' }}>
                    {stats.bookingStats.activeOfflineClasses}
                  </div>
                  <div style={{ fontSize: '12px', color: '#475569', marginTop: '2px' }}>
                    Lớp Offline đang hoạt động
                  </div>
                </div>

                <div style={{ background: '#f8fafc', padding: '14px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                  <Clock size={20} color="#d97706" />
                  <div style={{ fontSize: '22px', fontWeight: 800, marginTop: '6px', color: '#0f172a' }}>
                    {stats.bookingStats.completed} ({stats.completionRate}%)
                  </div>
                  <div style={{ fontSize: '12px', color: '#475569', marginTop: '2px' }}>
                    Khóa học đã hoàn tất toàn bộ buổi
                  </div>
                </div>

                <div style={{ background: '#f8fafc', padding: '14px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                  <AlertCircle size={20} color="#dc2626" />
                  <div style={{ fontSize: '22px', fontWeight: 800, marginTop: '6px', color: '#0f172a' }}>
                    {formatCurrency(stats.walletLiability.totalPaidOut)}
                  </div>
                  <div style={{ fontSize: '12px', color: '#475569', marginTop: '2px' }}>
                    Tổng tiền đã chuyển cho Gia sư
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ROW 5: TUTOR EARNINGS & WALLET RECONCILIATION TABLE */}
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
                <h2 style={{ fontSize: '17px', fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Award size={19} color="var(--admin-warning)" />
                  <span>Thu nhập &amp; Ví của Gia sư</span>
                </h2>
                <div style={{ fontSize: '12.5px', color: '#64748b', marginTop: '3px' }}>
                  Theo dõi thu nhập của từng gia sư ({periodLabel} và tổng từ trước đến nay), số dư ví hiện tại và số tiền đã rút.
                </div>
              </div>

              <div style={{ position: 'relative', minWidth: '240px' }}>
                <Search
                  size={15}
                  color="#64748b"
                  style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)' }}
                />
                <input
                  type="text"
                  placeholder="Tìm tên, mã GS, email..."
                  value={tutorSearch}
                  onChange={(e) => {
                    setTutorSearch(e.target.value);
                    setTutorPage(1);
                  }}
                  style={{
                    width: '100%',
                    padding: '8px 12px 8px 34px',
                    borderRadius: '8px',
                    border: '1px solid var(--admin-border)',
                    fontSize: '13px',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
            </div>

            <div className="admin-table-container">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Gia sư</th>
                    <th>Thu nhập ({periodLabel})</th>
                    <th>Tổng thu nhập</th>
                    <th>Hoạt động dạy</th>
                    <th>Số dư ví hiện tại</th>
                    <th>Đang chờ rút</th>
                    <th>Đã rút về ngân hàng</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedTutors.length > 0 ? (
                    paginatedTutors.map((t) => (
                      <tr key={t.tutor_id}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <img
                              src={
                                t.avatar_url ||
                                'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=100&q=80'
                              }
                              alt={t.name}
                              style={{ width: '36px', height: '36px', borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
                            />
                            <div>
                              <div style={{ fontWeight: 700, fontSize: '13.5px', color: '#0f172a' }}>
                                {t.name}{' '}
                                {t.tutor_code && (
                                  <span style={{ fontSize: '11px', color: '#4f46e5', fontWeight: 600 }}>
                                    ({t.tutor_code})
                                  </span>
                                )}
                              </div>
                              <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                                {t.email} · ★ {t.rating}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td style={{ fontWeight: 700, color: t.periodEarned > 0 ? '#15803d' : '#64748b', whiteSpace: 'nowrap' }}>
                          {formatCurrency(t.periodEarned)}
                        </td>
                        <td style={{ fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap' }}>
                          {formatCurrency(t.totalEarned)}
                        </td>
                        <td style={{ fontSize: '12.5px', color: '#475569', whiteSpace: 'nowrap' }}>
                          {t.soldBookingsCount} khóa · {t.offlineClassesCount} lớp Offline
                        </td>
                        <td style={{ fontWeight: 700, color: '#4338ca', whiteSpace: 'nowrap' }}>
                          {formatCurrency(t.walletBalance)}
                        </td>
                        <td style={{ fontWeight: 600, color: t.frozenBalance > 0 ? '#d97706' : '#94a3b8', whiteSpace: 'nowrap' }}>
                          {formatCurrency(t.frozenBalance)}
                        </td>
                        <td style={{ fontWeight: 600, color: '#475569', whiteSpace: 'nowrap' }}>
                          {formatCurrency(t.totalWithdrawn)}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={7} style={{ textAlign: 'center', padding: '24px', color: '#64748b' }}>
                        Không tìm thấy gia sư phù hợp.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {totalTutorPages > 1 && (
              <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '8px', marginTop: '16px' }}>
                <button
                  type="button"
                  disabled={tutorPage === 1}
                  onClick={() => setTutorPage((p) => Math.max(1, p - 1))}
                  className="admin-page-btn"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                >
                  <ChevronLeft size={14} /> Trước
                </button>
                <span style={{ fontSize: '13px', color: '#475569', fontWeight: 600 }}>
                  Trang {tutorPage} / {totalTutorPages}
                </span>
                <button
                  type="button"
                  disabled={tutorPage === totalTutorPages}
                  onClick={() => setTutorPage((p) => Math.min(totalTutorPages, p + 1))}
                  className="admin-page-btn"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                >
                  Sau <ChevronRight size={14} />
                </button>
              </div>
            )}
          </div>
        </>
      ) : (
        <div style={{ color: 'var(--admin-text-muted)' }}>Không có dữ liệu thống kê.</div>
      )}
    </AdminLayout>
  );
};

export default AdminDashboard;
