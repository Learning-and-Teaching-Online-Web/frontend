import React, { useEffect, useMemo, useState } from 'react';
import { useActionLock } from '../../hooks/useActionLock';
import { Check, Clock, UserCheck, X } from 'lucide-react';
import type {
  AttendanceStatus,
  SessionAttendanceOverview,
  StudentAttendanceDetailItem
} from '../../services/classroomApi';
import {
  filterStudentsByAttendanceQuery,
  formatAttendanceClock,
  formatStudyDuration,
  getAttendanceBadgeInfo,
  type AttendanceBadgeInfo
} from '../../utils/attendanceHelpers';
import { StudentCodeBadge } from './StudentCodeBadge';

export {
  formatAttendanceClock,
  formatStudyDuration,
  getAttendanceBadgeInfo,
  type AttendanceBadgeInfo
};

export type AttendanceModalMode = 'combined' | 'logs' | 'edit';

interface DraftRowState {
  status: AttendanceStatus;
  note: string;
}

export interface AttendanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  overview: SessionAttendanceOverview | null;
  isLoading?: boolean;
  mode?: AttendanceModalMode;
  onSaveStudentStatus?: (
    scheduleId: string,
    studentId: string,
    status: AttendanceStatus,
    note: string | null
  ) => Promise<void>;
}

function getModalTitle(mode: AttendanceModalMode, courseTitle?: string): string {
  if (mode === 'logs') {
    return courseTitle ? `Log vào/ra lớp: ${courseTitle}` : 'Log giờ vào/ra buổi học';
  }
  if (mode === 'edit') {
    return courseTitle ? `Chỉnh sửa điểm danh: ${courseTitle}` : 'Chỉnh sửa điểm danh';
  }
  return courseTitle ? `Điểm danh: ${courseTitle}` : 'Điểm danh buổi học';
}

function renderStatusBadge(status: AttendanceStatus) {
  const badge = getAttendanceBadgeInfo(status);
  return (
    <span
      className={badge.className}
      data-testid={`attendance-badge-${status}`}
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
  );
}

export const AttendanceModal: React.FC<AttendanceModalProps> = ({
  isOpen,
  onClose,
  overview,
  isLoading = false,
  mode = 'combined',
  onSaveStudentStatus
}) => {
  const [drafts, setDrafts] = useState<Record<string, DraftRowState>>({});
  const [savingStudentId, setSavingStudentId] = useState<string | null>(null);
  const { runWithLock } = useActionLock();
  const [searchQuery, setSearchQuery] = useState<string>('');

  useEffect(() => {
    setDrafts({});
    setSearchQuery('');
  }, [overview?.schedule_id, mode]);

  const students: StudentAttendanceDetailItem[] = useMemo(
    () => overview?.students ?? [],
    [overview?.students]
  );
  const filteredStudents = useMemo(
    () => filterStudentsByAttendanceQuery(students, searchQuery),
    [students, searchQuery]
  );

  if (!isOpen) return null;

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
    await runWithLock(`attendance-save-${student.student_id}`, async () => {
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
    });
  };

  const modalTestId =
    mode === 'logs'
      ? 'attendance-logs-modal'
      : mode === 'edit'
        ? 'attendance-edit-modal'
        : 'attendance-modal';

  return (
    <div
      data-testid={modalTestId}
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
            borderBottom: '1px solid #e2e8f0',
            flexShrink: 0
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
              <span>{getModalTitle(mode, overview?.course_title)}</span>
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
            <div>
              {/* Tìm kiếm nhanh theo Tên hoặc Mã HV */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '10px',
                  marginBottom: '14px'
                }}
              >
                <div
                  style={{
                    position: 'relative',
                    display: 'flex',
                    alignItems: 'center',
                    flex: '1 1 280px',
                    maxWidth: '420px'
                  }}
                >
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#64748b"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{ position: 'absolute', left: '12px', pointerEvents: 'none' }}
                    aria-hidden="true"
                  >
                    <circle cx="11" cy="11" r="8" />
                    <path d="m21 21-4.3-4.3" />
                  </svg>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    data-testid="attendance-search-input"
                    placeholder="Tìm nhanh theo Tên hoặc Mã HV (VD: HV123456)..."
                    style={{
                      width: '100%',
                      padding: '8px 32px 8px 34px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '13px',
                      color: '#0f172a',
                      backgroundColor: '#ffffff',
                      outline: 'none'
                    }}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Xóa từ khóa tìm kiếm"
                      style={{
                        position: 'absolute',
                        right: '8px',
                        background: 'transparent',
                        border: 'none',
                        color: '#64748b',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        padding: '2px'
                      }}
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                <span style={{ fontSize: '12px', fontWeight: 600, color: '#64748b' }}>
                  {`Hiển thị ${filteredStudents.length}/${students.length} học viên`}
                </span>
              </div>

              {filteredStudents.length === 0 ? (
                <div
                  data-testid="attendance-search-empty"
                  style={{
                    textAlign: 'center',
                    padding: '32px 16px',
                    color: '#64748b',
                    fontSize: '13px',
                    backgroundColor: '#f8fafc',
                    borderRadius: '12px',
                    border: '1px dashed #cbd5e1'
                  }}
                >
                  {`Không tìm thấy học viên nào khớp với "${searchQuery.trim()}".`}
                </div>
              ) : mode === 'logs' ? (
            <div data-testid="attendance-logs-view" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {filteredStudents.map((student) => (
                <div
                  key={student.student_id}
                  data-testid={`attendance-log-card-${student.student_id}`}
                  style={{
                    padding: '16px',
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    backgroundColor: '#f8fafc'
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '10px',
                      marginBottom: '10px'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: '14px', color: '#0f172a' }}>
                        {student.student_name}
                      </strong>
                      <StudentCodeBadge
                        studentCode={student.student_code}
                        studentId={student.student_id}
                      />
                      {student.is_manual_override && (
                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 600,
                            color: '#4f46e5',
                            backgroundColor: '#eef2ff',
                            padding: '2px 7px',
                            borderRadius: '4px'
                          }}
                        >
                          Gia sư đã duyệt tay
                        </span>
                      )}
                    </div>
                    {renderStatusBadge(student.status)}
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '16px',
                      fontSize: '13px',
                      color: '#334155',
                      marginBottom: '10px'
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <Clock size={14} color="#64748b" />
                      {`Vào đầu: ${formatAttendanceClock(student.first_joined_at)} • Ra cuối: ${formatAttendanceClock(student.last_left_at)}`}
                    </span>
                    <span>{`Tổng thời lượng: ${formatStudyDuration(student.total_duration_seconds)}`}</span>
                    <span>{`Số lần vào lớp: ${student.join_count}`}</span>
                  </div>

                  {student.note && (
                    <div style={{ fontSize: '12px', color: '#475569', marginBottom: '10px' }}>
                      {`Lý do / Ghi chú: ${student.note}`}
                    </div>
                  )}

                  {student.access_logs.length > 0 ? (
                    <div
                      style={{
                        backgroundColor: '#ffffff',
                        borderRadius: '8px',
                        border: '1px solid #e2e8f0',
                        padding: '10px 12px'
                      }}
                    >
                      <div style={{ fontSize: '12px', fontWeight: 700, color: '#475569', marginBottom: '6px' }}>
                        Chi tiết từng lần vào/ra phòng học:
                      </div>
                      <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '12px', color: '#334155', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        {student.access_logs.map((log, index) => (
                          <li key={`${student.student_id}-log-${index}`}>
                            {`Lần ${index + 1}: Vào ${formatAttendanceClock(log.joined_at)} - Ra ${log.left_at ? formatAttendanceClock(log.left_at) : 'Chưa ghi nhận rời'} (${formatStudyDuration(log.duration_seconds)})`}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <div style={{ fontSize: '12px', color: '#94a3b8' }}>
                      Chưa ghi nhận lượt vào phòng học nào.
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              {mode === 'edit' && (
                <p style={{ margin: '0 0 12px 0', fontSize: '12px', color: '#64748b' }}>
                  Cập nhật trạng thái điểm danh và lý do cho từng học viên (giữ nguyên toàn bộ log giờ vào/ra thực tế).
                </p>
              )}
              <table
                data-testid={mode === 'edit' ? 'attendance-edit-view' : 'attendance-combined-view'}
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
                    {mode === 'combined' && <th style={{ padding: '12px' }}>Giờ vào / Ra</th>}
                    <th style={{ padding: '12px' }}>Thời lượng</th>
                    <th style={{ padding: '12px' }}>Trạng thái</th>
                    <th style={{ padding: '12px' }}>{mode === 'edit' ? 'Trạng thái mới & Lý do' : 'Duyệt / Ghi chú'}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.map((student) => {
                    const draft = getDraft(student);
                    const isSaving = savingStudentId === student.student_id;

                    return (
                      <tr
                        key={student.student_id}
                        data-testid={`attendance-row-${student.student_id}`}
                        style={{ borderBottom: '1px solid #f1f5f9' }}
                      >
                        <td style={{ padding: '12px', fontWeight: 600, color: '#0f172a' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span>{student.student_name}</span>
                            <StudentCodeBadge
                              studentCode={student.student_code}
                              studentId={student.student_id}
                            />
                          </div>
                          {student.is_manual_override && (
                            <span
                              style={{
                                display: 'inline-block',
                                marginTop: '4px',
                                fontSize: '11px',
                                fontWeight: 600,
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

                        {mode === 'combined' && (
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
                        )}

                        <td style={{ padding: '12px', fontWeight: 600, color: '#0f172a' }}>
                          <div>{formatStudyDuration(student.total_duration_seconds)}</div>
                          {mode === 'edit' && (
                            <div style={{ fontSize: '11px', fontWeight: 400, color: '#64748b', marginTop: '2px' }}>
                              {`Vào lớp: ${student.join_count} lần`}
                            </div>
                          )}
                        </td>

                        <td style={{ padding: '12px' }}>
                          {renderStatusBadge(student.status)}
                        </td>

                        <td style={{ padding: '12px' }}>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
                            <select
                              value={draft.status}
                              data-testid={`select-status-${student.student_id}`}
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
                              data-testid={`input-note-${student.student_id}`}
                              placeholder={mode === 'edit' ? 'Nhập lý do...' : 'Ghi chú...'}
                              onChange={(e) => updateDraft(student, { note: e.target.value })}
                              style={{
                                padding: '6px 8px',
                                borderRadius: '8px',
                                border: '1px solid #cbd5e1',
                                fontSize: '12px',
                                width: mode === 'edit' ? '180px' : '130px'
                              }}
                            />

                            {onSaveStudentStatus && (
                              <button
                                type="button"
                                disabled={isSaving}
                                data-testid={`btn-save-attendance-${student.student_id}`}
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
          )}
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '14px 24px',
            borderTop: '1px solid #e2e8f0',
            display: 'flex',
            justifyContent: 'flex-end',
            flexShrink: 0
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
