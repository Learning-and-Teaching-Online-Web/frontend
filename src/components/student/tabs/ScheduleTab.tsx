import React, { useState, useEffect, useMemo } from 'react';
import { Clock, User, Video } from 'lucide-react';
import type { ClassSession } from '../../../data/mockStudentData';
import { Pagination } from '../../Pagination';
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
import '../../../styles/student/ScheduleTab.css';

export interface ScheduleTabProps {
  classSessions: ClassSession[];
  formatTime?: (isoString: string) => string;
  onJoinRoom?: (scheduleId: string) => void;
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
 * - upcoming / scheduled: Xanh dương
 * - ongoing: Xanh lá
 * - completed: Xám
 * - cancelled: Đỏ
 */
export const getStatusBadgeInfo = (status: string) => {
  const normalized = status?.toLowerCase() || '';
  switch (normalized) {
    case 'upcoming':
    case 'scheduled':
      return {
        className: 'status-badge upcoming',
        text: 'Sắp diễn ra'
      };
    case 'ongoing':
      return {
        className: 'status-badge ongoing',
        text: 'Đang học'
      };
    case 'completed':
      return {
        className: 'status-badge completed',
        text: 'Đã kết thúc buổi'
      };
    case 'cancelled':
      return {
        className: 'status-badge cancelled',
        text: 'Đã hủy'
      };
    default:
      return {
        className: `status-badge ${normalized || 'unknown'}`,
        text: status || 'Chưa xác định'
      };
  }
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
  onJoinRoom
}) => {
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [attendanceMap, setAttendanceMap] = useState<Record<string, StudentAttendanceDetailItem>>({});
  const ITEMS_PER_PAGE = 6;

  const safeSessions = useMemo(
    () => (Array.isArray(classSessions) ? classSessions : []),
    [classSessions]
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

  const totalPages = Math.ceil(safeSessions.length / ITEMS_PER_PAGE);
  const paginatedSessions = safeSessions.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  return (
    <div>
      <div className="content-header">
        <h2>Lịch học trực tuyến</h2>
        <span style={{ fontSize: '14px', color: 'var(--text-muted)' }}>Danh sách các buổi học 1-kèm-1 và lớp trực tuyến</span>
      </div>

      {safeSessions.length > 0 ? (
        <>
          <div className="schedule-list" data-testid="schedule-list">
            {paginatedSessions.map(session => {
            const sessionDate = new Date(session.startTime);
            const isValidDate = !isNaN(sessionDate.getTime());
            const day = isValidDate ? sessionDate.getDate() : '--';
            const month = isValidDate ? `Thg ${sessionDate.getMonth() + 1}` : '--';
            const badgeInfo = getStatusBadgeInfo(session.status);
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
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
          />
        </>
      ) : (
        <p className="empty-schedule-message" data-testid="empty-schedule" style={{ color: 'var(--text-muted)' }}>
          Chưa có lịch học nào
        </p>
      )}
    </div>
  );
};
