import React, { useState } from 'react';
import { Check, Clock, UserCheck, X } from 'lucide-react';
import type {
  AttendanceStatus,
  SessionAttendanceOverview,
  StudentAttendanceDetailItem
} from '../../services/classroomApi';

export interface AttendanceBadgeInfo {
  label: string;
  className: string;
  bg: string;
  color: string;
  border: string;
}

/**
 * Ánh xạ trạng thái điểm danh sang nhãn tiếng Việt và màu sắc hiển thị [FE-ATT-02].
 */
export function getAttendanceBadgeInfo(status: AttendanceStatus): AttendanceBadgeInfo {
  switch (status) {
    case 'present':
      return {
        label: 'Có mặt',
        className: 'attendance-badge attendance-present',
        bg: '#dcfce7',
        color: '#15803d',
        border: '#86efac'
      };
    case 'late':
      return {
        label: 'Đi muộn',
        className: 'attendance-badge attendance-late',
        bg: '#fef3c7',
        color: '#b45309',
        border: '#fcd34d'
      };
    case 'absent':
      return {
        label: 'Vắng',
        className: 'attendance-badge attendance-absent',
        bg: '#fee2e2',
        color: '#b91c1c',
        border: '#fca5a5'
      };
    case 'excused':
      return {
        label: 'Có phép',
        className: 'attendance-badge attendance-excused',
        bg: '#dbeafe',
        color: '#1d4ed8',
        border: '#93c5fd'
      };
  }
}

/**
 * Quy đổi tổng số giây học thực tế sang chuỗi phút/giây dễ đọc.
 */
export function formatStudyDuration(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) {
    return '0 phút';
  }
  const roundedMinutes = Math.round(totalSeconds / 60);
  if (roundedMinutes > 0) {
    return `${roundedMinutes} phút`;
  }
  return `${Math.floor(totalSeconds)} giây`;
}

export function formatAttendanceClock(isoString: string | null | undefined): string {
  if (!isoString) return '--:--';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '--:--';
  return date.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
}

interface DraftRowState {
  status: AttendanceStatus;
  note: string;
}

export interface AttendanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  overview: SessionAttendanceOverview | null;
  isLoading?: boolean;
  onSaveStudentStatus?: (
    scheduleId: string,
    studentId: string,
    status: AttendanceStatus,
    note: string | null
  ) => Promise<void>;
}

export const AttendanceModal: React.FC<AttendanceModalProps> = ({
  isOpen,
  onClose,
  overview,
  isLoading = false,
  onSaveStudentStatus
}) => {
  const [drafts, setDrafts] = useState<Record<string, DraftRowState>>({});
  const [savingStudentId, setSavingStudentId] = useState<string | null>(null);

  if (!isOpen) return null;

  const students: StudentAttendanceDetailItem[] = overview?.students ?? [];

  const getDraft = (student: StudentAttendanceDetailItem): DraftRowState => {
    return (
      drafts[student.student_id] ?? {
        status: student.status,
        note: student.note ?? ''
      }
    );
  };

  const updateDraft = (
    student: StudentAttendanceDetailItem,
    patch: Partial<DraftRowState>
  ): void => {
    const current = getDraft(student);
    setDrafts((prev) => ({
      ...prev,
      [student.student_id]: {
        ...current,
        ...patch
      }
    }));
  };

  const handleSave = async (student: StudentAttendanceDetailItem): Promise<void> => {
    if (!overview || !onSaveStudentStatus) return;
    const draft = getDraft(student);
    setSavingStudentId(student.student_id);
    try {
      await onSaveStudentStatus(
        overview.schedule_id,
        student.student_id,
        draft.status,
        draft.note.trim() || null
      );
    } finally {
      setSavingStudentId(null);
    }
  };

  return (
    <div
      data-testid="attendance-modal"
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
          maxWidth: '920px',
          maxHeight: '88vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 25px 50px -12px rgba(15, 23, 42, 0.35)',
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
            padding: '20px 24px',
            borderBottom: '1px solid #e2e8f0'
          }}
        >
          <div>
            <h3
              style={{
                margin: '0 0 4px 0',
                fontSize: '19px',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}
            >
              <UserCheck size={20} color="#2563eb" />
              <span>{overview ? `Điểm danh: ${overview.course_title}` : 'Điểm danh buổi học'}</span>
            </h3>
            {overview && (
              <p style={{ margin: 0, fontSize: '13px', color: '#64748b' }}>
                {`${overview.session_title || `Buổi ${overview.session_number}`} • ${formatAttendanceClock(overview.start_time)} - ${formatAttendanceClock(overview.end_time)}`}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            data-testid="btn-close-attendance-modal"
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

        {/* Body */}
        <div style={{ padding: '20px 24px', overflowY: 'auto', flex: 1 }}>
          {isLoading ? (
            <div
              data-testid="attendance-loading"
              style={{ textAlign: 'center', padding: '40px 16px', color: '#64748b', fontSize: '14px' }}
            >
              Đang tải dữ liệu điểm danh...
            </div>
          ) : students.length === 0 ? (
            <div
              data-testid="attendance-empty"
              style={{
                textAlign: 'center',
                padding: '40px 16px',
                color: '#64748b',
                fontSize: '14px',
                backgroundColor: '#f8fafc',
                borderRadius: '12px',
                border: '1px dashed #cbd5e1'
              }}
            >
              Chưa có học viên nào đăng ký hợp lệ cho buổi học này.
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table
                style={{
                  width: '100%',
                  borderCollapse: 'collapse',
                  fontSize: '13px',
                  textAlign: 'left'
                }}
              >
                <thead>
                  <tr style={{ backgroundColor: '#f8fafc', color: '#334155', borderBottom: '1px solid #e2e8f0' }}>
                    <th style={{ padding: '12px' }}>Học viên</th>
                    <th style={{ padding: '12px' }}>Giờ vào / Ra</th>
                    <th style={{ padding: '12px' }}>Thời lượng</th>
                    <th style={{ padding: '12px' }}>Trạng thái</th>
                    <th style={{ padding: '12px' }}>Duyệt / Ghi chú</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((student) => {
                    const badge = getAttendanceBadgeInfo(student.status);
                    const draft = getDraft(student);
                    const isSaving = savingStudentId === student.student_id;

                    return (
                      <tr
                        key={student.student_id}
                        data-testid={`attendance-row-${student.student_id}`}
                        style={{ borderBottom: '1px solid #f1f5f9' }}
                      >
                        <td style={{ padding: '12px', fontWeight: 600, color: '#0f172a' }}>
                          <div>{student.student_name}</div>
                          {student.is_manual_override && (
                            <span
                              style={{
                                display: 'inline-block',
                                marginTop: '4px',
                                fontSize: '11px',
                                color: '#4f46e5',
                                backgroundColor: '#eef2ff',
                                padding: '2px 6px',
                                borderRadius: '4px'
                              }}
                            >
                              Gia sư đã duyệt tay
                            </span>
                          )}
                        </td>

                        <td style={{ padding: '12px', color: '#475569' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <Clock size={13} color="#64748b" />
                            <span>
                              {`${formatAttendanceClock(student.first_joined_at)} - ${formatAttendanceClock(student.last_left_at)}`}
                            </span>
                          </div>
                          <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '2px' }}>
                            {`Số lần vào lớp: ${student.join_count}`}
                          </div>
                        </td>

                        <td style={{ padding: '12px', fontWeight: 600, color: '#0f172a' }}>
                          {formatStudyDuration(student.total_duration_seconds)}
                        </td>

                        <td style={{ padding: '12px' }}>
                          <span
                            className={badge.className}
                            data-testid={`attendance-badge-${student.status}`}
                            style={{
                              display: 'inline-block',
                              padding: '4px 10px',
                              borderRadius: '999px',
                              fontSize: '12px',
                              fontWeight: 600,
                              backgroundColor: badge.bg,
                              color: badge.color,
                              border: `1px solid ${badge.border}`
                            }}
                          >
                            {badge.label}
                          </span>
                        </td>

                        <td style={{ padding: '12px' }}>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
                            <select
                              value={draft.status}
                              onChange={(e) =>
                                updateDraft(student, {
                                  status: e.target.value as AttendanceStatus
                                })
                              }
                              style={{
                                padding: '6px 8px',
                                borderRadius: '8px',
                                border: '1px solid #cbd5e1',
                                fontSize: '12px',
                                backgroundColor: '#ffffff'
                              }}
                            >
                              <option value="present">Có mặt</option>
                              <option value="late">Đi muộn</option>
                              <option value="absent">Vắng</option>
                              <option value="excused">Có phép</option>
                            </select>

                            <input
                              type="text"
                              value={draft.note}
                              placeholder="Ghi chú..."
                              onChange={(e) => updateDraft(student, { note: e.target.value })}
                              style={{
                                padding: '6px 8px',
                                borderRadius: '8px',
                                border: '1px solid #cbd5e1',
                                fontSize: '12px',
                                width: '130px'
                              }}
                            />

                            {onSaveStudentStatus && (
                              <button
                                type="button"
                                disabled={isSaving}
                                onClick={() => void handleSave(student)}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                  padding: '6px 10px',
                                  borderRadius: '8px',
                                  border: 'none',
                                  backgroundColor: '#2563eb',
                                  color: '#ffffff',
                                  fontSize: '12px',
                                  fontWeight: 600,
                                  cursor: isSaving ? 'not-allowed' : 'pointer',
                                  opacity: isSaving ? 0.65 : 1
                                }}
                              >
                                <Check size={13} />
                                {isSaving ? 'Đang lưu' : 'Lưu'}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '14px 24px',
            borderTop: '1px solid #e2e8f0',
            display: 'flex',
            justifyContent: 'flex-end'
          }}
        >
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: '8px 18px',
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
        </div>
      </div>
    </div>
  );
};

export default AttendanceModal;
