import React from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type {
  RollCallAttendanceData,
  SessionAttendanceOverview,
  StudentAttendanceDetailItem
} from '../../../services/classroomApi';
import { filterStudentsByAttendanceQuery } from '../../../utils/attendanceHelpers';
import { AttendanceModal } from '../AttendanceModal';
import { InRoomAttendanceModal } from '../InRoomAttendanceModal';

const STUDENTS_SAMPLE: StudentAttendanceDetailItem[] = [
  {
    attendance_id: 'att-stu-1',
    schedule_id: 'sched-code-001',
    student_id: 'student-1',
    student_code: 'HV123456',
    student_name: 'Nguyễn Văn A',
    student_avatar: null,
    status: 'present',
    first_joined_at: '2026-12-10T19:02:00+07:00',
    last_left_at: '2026-12-10T20:30:00+07:00',
    last_seen_at: '2026-12-10T20:30:00+07:00',
    total_duration_seconds: 5280,
    join_count: 1,
    access_logs: [
      {
        joined_at: '2026-12-10T19:02:00+07:00',
        left_at: null,
        duration_seconds: 5280
      }
    ],
    is_manual_override: false,
    marked_by_tutor_id: null,
    note: null,
    is_currently_in_room: true
  },
  {
    attendance_id: 'att-stu-2',
    schedule_id: 'sched-code-001',
    student_id: 'student-2',
    student_code: 'HV987654',
    student_name: 'Trần Thị B',
    student_avatar: null,
    status: 'absent',
    first_joined_at: null,
    last_left_at: null,
    last_seen_at: null,
    total_duration_seconds: 0,
    join_count: 0,
    access_logs: [],
    is_manual_override: false,
    marked_by_tutor_id: null,
    note: null,
    is_currently_in_room: false
  },
  {
    attendance_id: 'att-stu-3',
    schedule_id: 'sched-code-001',
    student_id: 'student-3',
    student_code: null,
    student_name: 'Lê Văn C',
    student_avatar: null,
    status: 'late',
    first_joined_at: '2026-12-10T19:22:00+07:00',
    last_left_at: null,
    last_seen_at: '2026-12-10T20:00:00+07:00',
    total_duration_seconds: 2280,
    join_count: 1,
    access_logs: [],
    is_manual_override: false,
    marked_by_tutor_id: null,
    note: null,
    is_currently_in_room: false
  }
];

const MOCK_OVERVIEW: SessionAttendanceOverview = {
  schedule_id: 'sched-code-001',
  course_id: 'course-001',
  course_title: 'Lập trình TypeScript Thực Chiến',
  session_number: 4,
  session_title: 'Buổi 4: Generic Types',
  session_status: 'completed',
  start_time: '2026-12-10T19:00:00+07:00',
  end_time: '2026-12-10T20:30:00+07:00',
  students: STUDENTS_SAMPLE
};

describe('Hiển thị & tìm kiếm Mã Học Viên trong Phòng học & Modal Điểm danh [FE-STU-01]', () => {
  it('Test Case 1: InRoomAttendanceModal và AttendanceModal (logs + edit) hiển thị rõ badge student_code HV123456', () => {
    const rollCallResult: RollCallAttendanceData = {
      schedule_id: 'sched-code-001',
      checked_at: '2026-12-10T19:15:00+07:00',
      present_student_ids: ['student-1'],
      absent_student_ids: ['student-2', 'student-3'],
      present_count: 1,
      absent_count: 2,
      total_enrolled: 3,
      overview: MOCK_OVERVIEW
    };

    const inRoomHtml = renderToString(
      React.createElement(InRoomAttendanceModal, {
        isOpen: true,
        onClose: vi.fn(),
        overview: MOCK_OVERVIEW,
        isLoading: false,
        lastRollCallResult: rollCallResult,
        onRefresh: vi.fn(),
        onConfirmRollCall: vi.fn()
      })
    );

    expect(inRoomHtml).toContain('data-testid="student-code-badge-student-1"');
    expect(inRoomHtml).toContain('HV123456');
    expect(inRoomHtml).toContain('HV987654');
    expect(inRoomHtml).toContain('Chưa cấp mã');

    const logsModalHtml = renderToString(
      React.createElement(AttendanceModal, {
        isOpen: true,
        onClose: vi.fn(),
        overview: MOCK_OVERVIEW,
        mode: 'logs'
      })
    );

    expect(logsModalHtml).toContain('data-testid="attendance-logs-view"');
    expect(logsModalHtml).toContain('data-testid="attendance-search-input"');
    expect(logsModalHtml).toContain('data-testid="student-code-badge-student-1"');
    expect(logsModalHtml).toContain('HV123456');
    expect(logsModalHtml).toContain('HV987654');

    const editModalHtml = renderToString(
      React.createElement(AttendanceModal, {
        isOpen: true,
        onClose: vi.fn(),
        overview: MOCK_OVERVIEW,
        mode: 'edit',
        onSaveStudentStatus: vi.fn()
      })
    );

    expect(editModalHtml).toContain('data-testid="attendance-edit-view"');
    expect(editModalHtml).toContain('data-testid="attendance-search-input"');
    expect(editModalHtml).toContain('data-testid="student-code-badge-student-1"');
    expect(editModalHtml).toContain('HV123456');
    expect(editModalHtml).toContain('HV987654');
  });

  it('Test Case 2: filterStudentsByAttendanceQuery lọc theo Mã HV (không phân biệt hoa thường) & giữ nguyên khi rỗng', () => {
    const matchByUpperCode = filterStudentsByAttendanceQuery(STUDENTS_SAMPLE, 'HV123');
    expect(matchByUpperCode).toHaveLength(1);
    expect(matchByUpperCode[0].student_id).toBe('student-1');
    expect(matchByUpperCode[0].student_code).toBe('HV123456');

    const matchByLowerCode = filterStudentsByAttendanceQuery(STUDENTS_SAMPLE, '  hv987 ');
    expect(matchByLowerCode).toHaveLength(1);
    expect(matchByLowerCode[0].student_id).toBe('student-2');

    const matchByName = filterStudentsByAttendanceQuery(STUDENTS_SAMPLE, 'lê văn c');
    expect(matchByName).toHaveLength(1);
    expect(matchByName[0].student_id).toBe('student-3');

    const emptyKeyword = filterStudentsByAttendanceQuery(STUDENTS_SAMPLE, '   ');
    expect(emptyKeyword).toHaveLength(3);
  });
});

