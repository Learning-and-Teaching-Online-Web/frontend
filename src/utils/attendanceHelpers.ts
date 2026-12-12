import type {
  AttendanceStatus,
  SessionStatus,
  StudentAttendanceDetailItem
} from '../services/classroomApi';

export const IN_ROOM_PRESENCE_POLL_INTERVAL_MS = 5000;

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

/**
 * Chỉ hiển thị nút Điểm danh trong phòng học cho gia sư khi buổi chưa kết thúc (bất kỳ lúc nào trước khi completed).
 */
export function shouldShowInRoomAttendanceButton(
  userRole: string,
  sessionStatus: SessionStatus
): boolean {
  return userRole === 'tutor' && sessionStatus !== 'completed';
}

/**
 * Xác định học viên có đang thực sự ngồi trong phòng học ở frontend khi đọc dữ liệu overview.
 */
export function isStudentInRoomLive(student: StudentAttendanceDetailItem): boolean {
  if (typeof student.is_currently_in_room === 'boolean') {
    return student.is_currently_in_room;
  }
  return (
    Array.isArray(student.access_logs) &&
    student.access_logs.some((log) => log.left_at === null)
  );
}

/**
 * Trả về hành động hiển thị trên card lịch dạy của gia sư:
 * - Đã kết thúc buổi (completed): tách 2 nút riêng (chỉ xem log vào/ra & chỉnh điểm danh kèm lý do).
 * - Các trạng thái khác: giữ 1 nút xem nhanh.
 */
export function getTeacherScheduleAttendanceActions(sessionStatus?: string): {
  isCompleted: boolean;
  showSplitButtons: boolean;
} {
  const normalized = (sessionStatus || '').toLowerCase();
  const isCompleted = normalized === 'completed';
  return {
    isCompleted,
    showSplitButtons: isCompleted
  };
}

/**
 * Lọc danh sách học viên điểm danh theo Tên hoặc Mã Học Viên (không phân biệt hoa thường) [FE-STU-01].
 */
export function filterStudentsByAttendanceQuery(
  students: StudentAttendanceDetailItem[],
  keyword: string
): StudentAttendanceDetailItem[] {
  const normalized = keyword.trim().toLowerCase();
  if (!normalized) {
    return students;
  }

  return students.filter((student) => {
    const nameMatch = (student.student_name || '').toLowerCase().includes(normalized);
    const codeMatch = (student.student_code || '').toLowerCase().includes(normalized);
    return nameMatch || codeMatch;
  });
}

