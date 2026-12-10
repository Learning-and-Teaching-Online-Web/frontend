import React from 'react';
import { RefreshCw, UserCheck, Users, X } from 'lucide-react';
import type {
  RollCallAttendanceData,
  SessionAttendanceOverview
} from '../../services/classroomApi';
import {
  formatAttendanceClock,
  formatStudyDuration,
  getAttendanceBadgeInfo,
  isStudentInRoomLive
} from '../../utils/attendanceHelpers';
import { StudentCodeBadge } from './StudentCodeBadge';

export interface InRoomAttendanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  overview: SessionAttendanceOverview | null;
  isLoading: boolean;
  isRefreshing?: boolean;
  isSubmittingRollCall?: boolean;
  lastRollCallResult?: RollCallAttendanceData | null;
  onRefresh: () => Promise<void> | void;
  onConfirmRollCall: () => Promise<void> | void;
}

export const InRoomAttendanceModal: React.FC<InRoomAttendanceModalProps> = ({
  isOpen,
  onClose,
  overview,
  isLoading,
  isRefreshing = false,
  isSubmittingRollCall = false,
  lastRollCallResult = null,
  onRefresh,
  onConfirmRollCall
}) => {
  if (!isOpen) return null;

  const effectiveOverview = overview ?? lastRollCallResult?.overview ?? null;
  const students = effectiveOverview?.students ?? [];
  const inRoomCount = students.filter(isStudentInRoomLive).length;
  const absentCount = Math.max(0, students.length - inRoomCount);
  const canConfirmRollCall = !isLoading && !isSubmittingRollCall && students.length > 0;

  return (
    <div
      data-testid="in-room-attendance-modal"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.72)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
        padding: '20px'
      }}
    >
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '18px',
          width: '100%',
          maxWidth: '760px',
          maxHeight: '86vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 25px 50px -12px rgba(15, 23, 42, 0.4)',
          overflow: 'hidden',
          color: '#0f172a'
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: '12px',
            padding: '18px 22px',
            borderBottom: '1px solid #e2e8f0',
            flexShrink: 0
          }}
        >
          <div>
            <h3
              style={{
                margin: '0 0 4px 0',
                fontSize: '18px',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                color: '#0f172a'
              }}
            >
              <UserCheck size={20} color="#2563eb" />
              <span>Điểm danh trong phòng học</span>
            </h3>
            <p style={{ margin: 0, fontSize: '13px', color: '#64748b' }}>
              {effectiveOverview
                ? `${effectiveOverview.course_title} • ${effectiveOverview.session_title || `Buổi ${effectiveOverview.session_number}`}`
                : 'Theo dõi học viên đang tham gia buổi học trực tiếp'}
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              onClick={() => void onRefresh()}
              disabled={isLoading || isRefreshing}
              data-testid="btn-refresh-in-room-attendance"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '6px 12px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#f8fafc',
                color: '#334155',
                fontSize: '12px',
                fontWeight: 600,
                cursor: isLoading || isRefreshing ? 'not-allowed' : 'pointer',
                opacity: isLoading || isRefreshing ? 0.6 : 1
              }}
            >
              <RefreshCw size={14} />
              {isRefreshing ? 'Đang làm mới...' : 'Làm mới'}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              data-testid="btn-close-in-room-attendance"
              style={{
                background: '#f1f5f9',
                border: 'none',
                borderRadius: '50%',
                width: '32px',
                height: '32px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#475569',
                cursor: 'pointer'
              }}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Presence Summary Banner */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '8px',
            padding: '10px 22px',
            backgroundColor: '#f8fafc',
            borderBottom: '1px solid #e2e8f0',
            fontSize: '13px',
            flexShrink: 0
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontWeight: 600, color: '#1e293b' }}>
            <Users size={15} color="#2563eb" />
            {`Đang trong phòng: ${inRoomCount}/${students.length} học viên`}
          </span>
          <span style={{ fontSize: '12px', color: '#64748b' }}>
            Tự động cập nhật mỗi 5 giây khi mở bảng
          </span>
        </div>

        {/* Body */}
        <div style={{ padding: '18px 22px', overflowY: 'auto', flex: 1 }}>
          {isLoading ? (
            <div
              data-testid="in-room-attendance-loading"
              style={{ textAlign: 'center', padding: '36px 16px', color: '#64748b', fontSize: '14px' }}
            >
              Đang tải danh sách học viên trong phòng...
            </div>
          ) : students.length === 0 ? (
            <div
              data-testid="in-room-attendance-empty"
              style={{
                textAlign: 'center',
                padding: '36px 16px',
                color: '#64748b',
                fontSize: '14px',
                backgroundColor: '#f8fafc',
                borderRadius: '12px',
                border: '1px dashed #cbd5e1'
              }}
            >
              Chưa có học viên nào đăng ký hợp lệ cho khóa học này.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {students.map((student) => {
                const isLive = isStudentInRoomLive(student);
                const statusBadge = getAttendanceBadgeInfo(student.status);

                return (
                  <div
                    key={student.student_id}
                    data-testid={`in-room-student-${student.student_id}`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '12px',
                      padding: '12px 14px',
                      borderRadius: '12px',
                      border: isLive ? '1px solid #86efac' : '1px solid #e2e8f0',
                      backgroundColor: isLive ? '#f0fdf4' : '#ffffff'
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 700, fontSize: '14px', color: '#0f172a' }}>
                          {student.student_name}
                        </span>
                        <StudentCodeBadge
                          studentCode={student.student_code}
                          studentId={student.student_id}
                        />
                        <span
                          data-testid={`in-room-presence-${student.student_id}`}
                          style={{
                            padding: '2px 8px',
                            borderRadius: '999px',
                            fontSize: '11px',
                            fontWeight: 600,
                            backgroundColor: isLive ? '#dcfce7' : '#f1f5f9',
                            color: isLive ? '#15803d' : '#64748b',
                            border: isLive ? '1px solid #86efac' : '1px solid #cbd5e1'
                          }}
                        >
                          {isLive ? '🟢 Đang trong phòng' : '⚪ Chưa vào / Đã rời'}
                        </span>
                      </div>

                      <div style={{ marginTop: '4px', fontSize: '12px', color: '#475569' }}>
                        {`Vào đầu: ${formatAttendanceClock(student.first_joined_at)} • Thời lượng: ${formatStudyDuration(student.total_duration_seconds)} • Số lần vào: ${student.join_count}`}
                      </div>
                    </div>

                    <span
                      style={{
                        padding: '4px 10px',
                        borderRadius: '999px',
                        fontSize: '12px',
                        fontWeight: 600,
                        backgroundColor: statusBadge.bg,
                        color: statusBadge.color,
                        border: `1px solid ${statusBadge.border}`
                      }}
                    >
                      {statusBadge.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '14px 22px',
            borderTop: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '10px',
            flexShrink: 0,
            backgroundColor: '#ffffff'
          }}
        >
          <span style={{ fontSize: '12px', color: '#64748b' }}>
            {lastRollCallResult
              ? `Đã điểm danh lúc ${formatAttendanceClock(lastRollCallResult.checked_at)} (${lastRollCallResult.present_count} có mặt • ${lastRollCallResult.absent_count ?? Math.max(0, lastRollCallResult.total_enrolled - lastRollCallResult.present_count)} vắng)`
              : 'Ghi nhận Có mặt cho học viên đang trong phòng và Vắng cho học viên chưa vào/đã rời (giữ nguyên log vào/ra).'}
          </span>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: '8px 16px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#f8fafc',
                color: '#334155',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              Đóng
            </button>

            <button
              type="button"
              data-testid="btn-confirm-roll-call"
              disabled={!canConfirmRollCall}
              onClick={() => void onConfirmRollCall()}
              style={{
                padding: '8px 16px',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: '#2563eb',
                color: '#ffffff',
                fontSize: '13px',
                fontWeight: 600,
                cursor: !canConfirmRollCall ? 'not-allowed' : 'pointer',
                opacity: !canConfirmRollCall ? 0.55 : 1
              }}
            >
              {isSubmittingRollCall
                ? 'Đang ghi nhận...'
                : `Chốt điểm danh (${inRoomCount} có mặt • ${absentCount} vắng)`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default InRoomAttendanceModal;

