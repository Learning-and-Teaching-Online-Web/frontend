/**
 * AttendanceModal.test.ts
 * Kiểm thử Modal Điểm danh cho Gia sư & Badge giờ vào/ra cho Học viên [FE-ATT-02]
 */
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import {
  AttendanceModal,
  formatStudyDuration,
  getAttendanceBadgeInfo
} from '../teacher/AttendanceModal';
import { ScheduleTab } from '../student/tabs/ScheduleTab';
import type { SessionAttendanceOverview } from '../../services/classroomApi';
import type { ClassSession } from '../../data/mockStudentData';

vi.mock('lucide-react', () => ({
  Check: () => null,
  Clock: () => null,
  Search: () => null,
  UserCheck: () => null,
  X: () => null,
  User: () => null,
  Video: () => null
}));

const MOCK_OVERVIEW: SessionAttendanceOverview = {
  schedule_id: 'sched-001',
  course_id: 'course-001',
  course_title: 'Toán 12 Nâng Cao',
  session_number: 1,
  session_title: 'Buổi 1: Hàm số & Đồ thị',
  session_status: 'completed',
  start_time: '2026-12-01T19:00:00+07:00',
  end_time: '2026-12-01T20:30:00+07:00',
  students: [
    {
      attendance_id: 'att-1',
      schedule_id: 'sched-001',
      student_id: 'student-1',
      student_name: 'Nguyễn Văn A',
      student_avatar: null,
      status: 'present',
      first_joined_at: '2026-12-01T19:00:00+07:00',
      last_left_at: '2026-12-01T19:45:00+07:00',
      last_seen_at: '2026-12-01T19:45:00+07:00',
      total_duration_seconds: 2700, // 45 phút
      join_count: 1,
      access_logs: [],
      is_manual_override: false,
      marked_by_tutor_id: null,
      note: null
    },
    {
      attendance_id: 'att-2',
      schedule_id: 'sched-001',
      student_id: 'student-2',
      student_name: 'Trần Thị B',
      student_avatar: null,
      status: 'late',
      first_joined_at: '2026-12-01T19:20:00+07:00',
      last_left_at: '2026-12-01T19:45:00+07:00',
      last_seen_at: '2026-12-01T19:45:00+07:00',
      total_duration_seconds: 1500, // 25 phút
      join_count: 2,
      access_logs: [],
      is_manual_override: false,
      marked_by_tutor_id: null,
      note: null
    },
    {
      attendance_id: 'att-3',
      schedule_id: 'sched-001',
      student_id: 'student-3',
      student_name: 'Lê Văn C',
      student_avatar: null,
      status: 'absent',
      first_joined_at: null,
      last_left_at: null,
      last_seen_at: null,
      total_duration_seconds: 0, // 0 phút
      join_count: 0,
      access_logs: [],
      is_manual_override: false,
      marked_by_tutor_id: null,
      note: null
    }
  ]
};

describe('AttendanceModal & Student Attendance Badge [FE-ATT-02]', () => {
  // =========================================================================
  // Test Case 1: Render AttendanceModal với danh sách present, late, absent
  // =========================================================================
  it('Test Case 1: Render danh sách present, late, absent ➜ Hiển thị đủ badge màu và thời gian học (VD: 45 phút)', () => {
    expect(formatStudyDuration(2700)).toBe('45 phút');
    expect(formatStudyDuration(0)).toBe('0 phút');
    expect(getAttendanceBadgeInfo('present').label).toBe('Có mặt');
    expect(getAttendanceBadgeInfo('late').label).toBe('Đi muộn');
    expect(getAttendanceBadgeInfo('absent').label).toBe('Vắng');
    expect(getAttendanceBadgeInfo('excused').label).toBe('Có phép');

    const html = renderToString(
      React.createElement(AttendanceModal, {
        isOpen: true,
        onClose: vi.fn(),
        overview: MOCK_OVERVIEW,
        isLoading: false
      })
    );

    expect(html).toContain('data-testid="attendance-modal"');
    expect(html).toContain('Toán 12 Nâng Cao');
    expect(html).toContain('Nguyễn Văn A');
    expect(html).toContain('Trần Thị B');
    expect(html).toContain('Lê Văn C');

    expect(html).toContain('data-testid="attendance-badge-present"');
    expect(html).toContain('Có mặt');
    expect(html).toContain('data-testid="attendance-badge-late"');
    expect(html).toContain('Đi muộn');
    expect(html).toContain('data-testid="attendance-badge-absent"');
    expect(html).toContain('Vắng');

    expect(html).toContain('45 phút');
    expect(html).toContain('25 phút');
    expect(html).toContain('0 phút');
    expect(html).toContain('Số lần vào lớp: 2');
  });

  // =========================================================================
  // Test Case 2: isLoading = true hoặc mảng rỗng ➜ hiển thị trạng thái an toàn
  // =========================================================================
  it('Test Case 2a: Khi isLoading = true ➜ hiển thị trạng thái đang tải', () => {
    const html = renderToString(
      React.createElement(AttendanceModal, {
        isOpen: true,
        onClose: vi.fn(),
        overview: null,
        isLoading: true
      })
    );

    expect(html).toContain('data-testid="attendance-loading"');
    expect(html).toContain('Đang tải dữ liệu điểm danh...');
  });

  it('Test Case 2b: Khi danh sách học viên rỗng ➜ hiển thị thông báo chưa có học viên hợp lệ', () => {
    const emptyOverview: SessionAttendanceOverview = {
      ...MOCK_OVERVIEW,
      students: []
    };

    const html = renderToString(
      React.createElement(AttendanceModal, {
        isOpen: true,
        onClose: vi.fn(),
        overview: emptyOverview,
        isLoading: false
      })
    );

    expect(html).toContain('data-testid="attendance-empty"');
    expect(html).toContain('Chưa có học viên nào đăng ký hợp lệ cho buổi học này.');
  });

  it('Khi isOpen = false ➜ không render modal', () => {
    const html = renderToString(
      React.createElement(AttendanceModal, {
        isOpen: false,
        onClose: vi.fn(),
        overview: MOCK_OVERVIEW
      })
    );

    expect(html).toBe('');
  });

  it('ScheduleTab hiển thị badge điểm danh & log giờ vào/ra của học viên', () => {
    const sessionWithAttendance: ClassSession = {
      session_id: 'sched-001',
      schedule_id: 'sched-001',
      courseTitle: 'Toán 12 Nâng Cao',
      tutorName: 'Gia sư A',
      tutorAvatar: '',
      startTime: '2026-12-01T19:00:00+07:00',
      endTime: '2026-12-01T20:30:00+07:00',
      status: 'completed',
      meetingLink: '/classroom/sched-001',
      attendanceStatus: 'present',
      attendanceFirstJoinedAt: '2026-12-01T19:00:00+07:00',
      attendanceLastLeftAt: '2026-12-01T19:45:00+07:00',
      attendanceDurationSeconds: 2700
    };

    const html = renderToString(
      React.createElement(ScheduleTab, {
        classSessions: [sessionWithAttendance]
      })
    );

    expect(html).toContain('data-testid="student-attendance-badge"');
    expect(html).toContain('Có mặt');
    expect(html).toContain('data-testid="student-attendance-time-log"');
    expect(html).toContain('45 phút');
  });
});
