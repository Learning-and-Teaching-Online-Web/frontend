import React, { useState, useEffect, useMemo } from 'react';
import { Clock, Search, User, Video, X } from 'lucide-react';
import type { ClassSession } from '../../../data/mockStudentData';
import { Pagination } from '../../Pagination';
import { paginateItems } from '../../../utils/pagination';
import {
  countStudentScheduleStatuses,
  extractUniqueCourseTitles,
  filterStudentSchedules,
  type ScheduleStatusFilter
} from '../../../utils/studentTabFilters';
import {
  classroomApi,
  type AttendanceStatus,
  type StudentAttendanceDetailItem
} from '../../../services/classroomApi';
import {
  formatAttendanceClock,
  formatStudyDuration,
  getAttendanceBadgeInfo
} from '../../teacher/AttendanceModal';
import {
  resolveScheduleStatusBadge,
  type ScheduleTimeCheckInput
} from '../../../utils/scheduleStatusHelpers';
import '../../../styles/student/ScheduleTab.css';

export interface ScheduleTabProps {
  classSessions: ClassSession[];
  formatTime?: (isoString: string) => string;
  onJoinRoom?: (scheduleId: string) => void;
  now?: Date;
}

/**
 * Trả về { disabled, label } cho nút "Vào phòng học" tùy theo trạng thái buổi học
 */
export function getEnterRoomButtonProps(session: ClassSession): {
  disabled: boolean;
  label: string;
} {
  const normalized = (session.status || '').toLowerCase();
  if (normalized === 'upcoming' || normalized === 'scheduled' || normalized === 'ongoing') {
    return { disabled: false, label: 'Vào phòng học' };
  }
  return { disabled: true, label: 'Đã kết thúc' };
}

/**
 * Trả về đường dẫn phòng học /classroom/:scheduleId
 */
export function getClassroomRoute(session: ClassSession): string {
  const targetId = session.schedule_id || session.session_id;
  return `/classroom/${targetId}`;
}

/**
 * Xử lý click nút "Vào phòng học" để điều hướng SPA sang /classroom/:scheduleId
 */
export function handleEnterRoomClick(
  e: { preventDefault: () => void },
  session: ClassSession,
  onJoinRoom?: (scheduleId: string) => void
): void {
  const targetId = session.schedule_id || session.session_id;
  if (onJoinRoom && targetId) {
    e.preventDefault();
    onJoinRoom(targetId);
  }
}

/**
 * Helper ánh xạ trạng thái sang class badge và tiêu đề hiển thị tương ứng
 * - upcoming / scheduled: Xanh dương (hoặc Vàng/Cam Đã quá hạn nếu đã qua giờ học)
 * - ongoing: Xanh lá
 * - completed: Xám
 * - cancelled: Đỏ
 */
export const getStatusBadgeInfo = (
  status: string,
  timeInput?: Omit<ScheduleTimeCheckInput, 'status'>
) => {
  const normalized = status?.toLowerCase() || '';
  if (
    normalized &&
    normalized !== 'upcoming' &&
    normalized !== 'scheduled' &&
    normalized !== 'ongoing' &&
    normalized !== 'completed' &&
    normalized !== 'cancelled'
  ) {
    return {
      className: `status-badge ${normalized}`,
      text: status
    };
  }

  if (!normalized && !timeInput?.startTime && !timeInput?.endTime) {
    return {
      className: 'status-badge unknown',
      text: 'Chưa xác định'
    };
  }

  const badge = resolveScheduleStatusBadge({
    status,
    startTime: timeInput?.startTime,
    endTime: timeInput?.endTime,
    now: timeInput?.now,
    upcomingLabel: 'Sắp diễn ra',
    completedLabel: 'Đã kết thúc buổi'
  });

  return {
    className: `status-badge ${badge.cssClass}`,
    text: badge.label
  };
};

const defaultFormatTime = (isoString: string) => {
  if (!isoString) return '';
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
};

export const ScheduleTab: React.FC<ScheduleTabProps> = ({
  classSessions = [],
  formatTime = defaultFormatTime,
  onJoinRoom,
  now
}) => {
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [statusFilter, setStatusFilter] = useState<ScheduleStatusFilter>('all');
  const [selectedCourse, setSelectedCourse] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [attendanceMap, setAttendanceMap] = useState<Record<string, StudentAttendanceDetailItem>>({});
  const ITEMS_PER_PAGE = 6;

  const safeSessions = useMemo(
    () => (Array.isArray(classSessions) ? classSessions : []),
    [classSessions]
  );

  const courseOptions = useMemo(() => extractUniqueCourseTitles(safeSessions), [safeSessions]);
  const statusCounts = useMemo(
    () => countStudentScheduleStatuses(safeSessions, selectedCourse),
    [safeSessions, selectedCourse]
  );
  const filteredSessions = useMemo(
    () =>
      filterStudentSchedules(safeSessions, {
        statusFilter,
        courseTitle: selectedCourse,
        searchQuery
      }),
    [safeSessions, statusFilter, selectedCourse, searchQuery]
  );

  const attendanceTargetIdsKey = useMemo(() => {
    return safeSessions
      .filter(
        (s) =>
          (s.status === 'ongoing' || s.status === 'completed') &&
          Boolean(s.schedule_id || s.session_id)
      )
      .map((s) => s.schedule_id || s.session_id)
      .join(',');
  }, [safeSessions]);

  useEffect(() => {
    setCurrentPage(1);
  }, [safeSessions.length]);

  useEffect(() => {
    let isMounted = true;
    if (!attendanceTargetIdsKey) return;
    const targetIds = attendanceTargetIdsKey.split(',');

    const loadStudentAttendances = async (): Promise<void> => {
      const results = await Promise.allSettled(
        targetIds.map(async (scheduleId) => {
          const res = await classroomApi.getSessionAttendance(scheduleId);
          return { scheduleId, record: res.success ? res.data?.students?.[0] : undefined };
        })
      );

      if (!isMounted) return;
      const nextMap: Record<string, StudentAttendanceDetailItem> = {};
      for (const item of results) {
        if (item.status === 'fulfilled' && item.value.record) {
          nextMap[item.value.scheduleId] = item.value.record;
        }
      }
      if (Object.keys(nextMap).length > 0) {
        setAttendanceMap((prev) => ({ ...prev, ...nextMap }));
      }
    };

    void loadStudentAttendances();

    return () => {
      isMounted = false;
    };
  }, [attendanceTargetIdsKey]);

  const pagination = paginateItems(filteredSessions, currentPage, ITEMS_PER_PAGE);
  const totalPages = filteredSessions.length === 0 ? 0 : pagination.totalPages;
  const paginatedSessions = pagination.items;

  const handleStatusFilterChange = (nextStatus: ScheduleStatusFilter): void => {
    setStatusFilter(nextStatus);
    setCurrentPage(1);
  };

  const handleCourseFilterChange = (nextCourse: string): void => {
    setSelectedCourse(nextCourse);
    setCurrentPage(1);
  };

  const handleSearchChange = (value: string): void => {
    setSearchQuery(value);
    setCurrentPage(1);
  };

  const handleResetFilters = (): void => {
    setStatusFilter('all');
    setSelectedCourse('all');
    setSearchQuery('');
    setCurrentPage(1);
  };

  const filterTabs: Array<{ key: ScheduleStatusFilter; label: string }> = [
    { key: 'all', label: `Tất cả (${statusCounts.all})` },
    { key: 'upcoming', label: `Sắp diễn ra (${statusCounts.upcoming})` },
    { key: 'ongoing', label: `Đang học (${statusCounts.ongoing})` },
    { key: 'completed', label: `Đã kết thúc buổi (${statusCounts.completed})` },
    { key: 'cancelled', label: `Đã hủy (${statusCounts.cancelled})` }
  ];

  return (
    <div>
      <div className="content-header">
        <h2>Lịch học trực tuyến</h2>
        <span style={{ fontSize: '14px', color: 'var(--text-muted)' }}>Danh sách các buổi học 1-kèm-1 và lớp trực tuyến</span>
      </div>

      {safeSessions.length > 0 ? (
        <>
          <div className="student-filter-toolbar" data-testid="student-schedule-filters">
            <div className="student-filter-pills">
              {filterTabs.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  data-testid={`schedule-filter-${tab.key}`}
                  className={`student-filter-pill ${statusFilter === tab.key ? 'active' : ''}`}
                  onClick={() => handleStatusFilterChange(tab.key)}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="student-filter-controls">
              <div className="student-search-box">
                <Search size={15} className="student-search-icon" />
                <input
                  type="text"
                  className="student-search-input"
                  data-testid="schedule-search-input"
                  placeholder="Tìm theo khóa học, buổi học, gia sư..."
                  value={searchQuery}
                  onChange={(e) => handleSearchChange(e.target.value)}
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="Xóa từ khóa tìm kiếm"
                    className="student-search-clear"
                    onClick={() => handleSearchChange('')}
                  >
                    <X size={12} />
                  </button>
                )}
              </div>

              <select
                className="student-course-select"
                aria-label="Lọc theo khóa học"
                data-testid="schedule-course-select"
                value={selectedCourse}
                onChange={(e) => handleCourseFilterChange(e.target.value)}
              >
                <option value="all">{`Tất cả khóa học (${courseOptions.length})`}</option>
                {courseOptions.map((courseTitle) => (
                  <option key={courseTitle} value={courseTitle}>
                    {courseTitle}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredSessions.length > 0 ? (
            <>
              <div className="schedule-list" data-testid="schedule-list">
            {paginatedSessions.map(session => {
            const sessionDate = new Date(session.startTime);
            const isValidDate = !isNaN(sessionDate.getTime());
            const day = isValidDate ? sessionDate.getDate() : '--';
            const month = isValidDate ? `Thg ${sessionDate.getMonth() + 1}` : '--';
            const badgeInfo = getStatusBadgeInfo(session.status, {
              startTime: session.startTime,
              endTime: session.endTime,
              now
            });
            const { disabled: btnDisabled, label: btnLabel } = getEnterRoomButtonProps(session);
            const classroomRoute = getClassroomRoute(session);
            const targetScheduleId = session.schedule_id || session.session_id;
            const fetchedAttendance = attendanceMap[targetScheduleId];
            const attendanceStatus: AttendanceStatus | undefined =
              fetchedAttendance?.status ?? session.attendanceStatus;
            const firstJoinedAt =
              fetchedAttendance?.first_joined_at ?? session.attendanceFirstJoinedAt ?? null;
            const lastLeftAt =
              fetchedAttendance?.last_left_at ?? session.attendanceLastLeftAt ?? null;
            const durationSeconds =
              fetchedAttendance?.total_duration_seconds ?? session.attendanceDurationSeconds ?? 0;
            const attendanceBadge = attendanceStatus
              ? getAttendanceBadgeInfo(attendanceStatus)
              : null;

            return (
              <div
                key={session.session_id}
                className="schedule-item"
                data-testid="schedule-card"
                data-session-id={session.session_id}
              >
                <div style={{ display: 'flex', alignItems: 'center' }}>
                  <div className="schedule-time-box">
                    <span className="time-box-day">{day}</span>
                    <span className="time-box-month">{month}</span>
                  </div>

                  <div className="schedule-details">
                    <h3>
                      {session.sessionTitle
                        ? `${session.courseTitle} — ${session.sessionTitle}`
                        : session.courseTitle}
                    </h3>
                    <div className="schedule-meta">
                      <span>
                        <Clock size={14} />
                        {formatTime(session.startTime) || '--:--'} - {formatTime(session.endTime) || '--:--'}
                      </span>
                      <span>
                        <User size={14} />
                        Gia Sư: {session.tutorName}
                      </span>
                      <span className={badgeInfo.className} data-testid="status-badge">
                        {badgeInfo.text}
                      </span>
                      {attendanceBadge && (
                        <span
                          className={attendanceBadge.className}
                          data-testid="student-attendance-badge"
                          style={{
                            padding: '3px 9px',
                            borderRadius: '999px',
                            fontSize: '11px',
                            fontWeight: 600,
                            backgroundColor: attendanceBadge.bg,
                            color: attendanceBadge.color,
                            border: `1px solid ${attendanceBadge.border}`
                          }}
                        >
                          {attendanceBadge.label}
                        </span>
                      )}
                    </div>
                    {(firstJoinedAt || lastLeftAt) && (
                      <div
                        data-testid="student-attendance-time-log"
                        style={{
                          marginTop: '6px',
                          fontSize: '12px',
                          color: '#475569'
                        }}
                      >
                        {`Điểm danh: Vào ${formatAttendanceClock(firstJoinedAt)} • Ra ${formatAttendanceClock(lastLeftAt)} (${formatStudyDuration(durationSeconds)})`}
                      </div>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  {!btnDisabled ? (
                    <a
                      href={classroomRoute}
                      data-testid="btn-enter-room"
                      onClick={(e) => handleEnterRoomClick(e, session, onJoinRoom)}
                      className="btn-meeting-link"
                    >
                      <Video size={16} />
                      {btnLabel}
                    </a>
                  ) : (
                    <button
                      className="btn-meeting-link"
                      disabled
                      data-testid="btn-enter-room-disabled"
                      style={{ opacity: 0.6, cursor: 'not-allowed' }}
                    >
                      {btnLabel}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          </div>
              <Pagination
                currentPage={pagination.currentPage}
                totalPages={totalPages}
                onPageChange={setCurrentPage}
              />
            </>
          ) : (
            <div className="student-filter-empty" data-testid="empty-filtered-schedule">
              <span>Không tìm thấy buổi học nào phù hợp với bộ lọc hiện tại.</span>
              <button
                type="button"
                className="student-filter-reset-btn"
                data-testid="btn-reset-schedule-filters"
                onClick={handleResetFilters}
              >
                Xóa bộ lọc
              </button>
            </div>
          )}
        </>
      ) : (
        <p className="empty-schedule-message" data-testid="empty-schedule" style={{ color: 'var(--text-muted)' }}>
          Chưa có lịch học nào
        </p>
      )}
    </div>
  );
};
