import React from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('lucide-react', () => ({
  Check: () => null,
  Clock: () => null,
  UserCheck: () => null,
  X: () => null,
  User: () => null,
  Video: () => null,
  RefreshCw: () => null,
  Users: () => null,
  BookOpen: () => null,
  Calendar: () => null,
  Edit3: () => null,
  History: () => null,
  MapPin: () => null,
  Filter: () => null,
  Sparkles: () => null,
  ChevronLeft: () => null,
  ChevronRight: () => null
}));

vi.mock('react-router-dom', () => ({
  Link: ({ children, to }: { children: React.ReactNode; to: string }) =>
    React.createElement('a', { href: to }, children)
}));

import { AttendanceModal } from '../../components/teacher/AttendanceModal';
import { InRoomAttendanceModal } from '../../components/teacher/InRoomAttendanceModal';
import { SchedulesTab } from '../../components/teacher/tabs/SchedulesTab';
import type { SessionAttendanceOverview } from '../../services/classroomApi';
import {
  getTeacherScheduleAttendanceActions,
  isStudentInRoomLive
} from '../attendanceHelpers';

const OVERVIEW_SAMPLE: SessionAttendanceOverview = {
  schedule_id: 'sched-refactor-001',
  course_id: 'course-001',
  course_title: 'Lập trình Web Nâng Cao',
  session_number: 3,
  session_title: 'Buổi 3: React Hooks',
  session_status: 'completed',
  start_time: '2026-12-09T12:00:00.000Z',
  end_time: '2026-12-09T13:30:00.000Z',
  students: [
    {
      attendance_id: 'att-1',
      schedule_id: 'sched-refactor-001',
      student_id: 'st-1',
      student_name: 'Nguyễn Minh An',
      student_avatar: null,
      status: 'present',
      first_joined_at: '2026-12-09T12:02:00.000Z',
      last_left_at: '2026-12-09T13:28:00.000Z',
      last_seen_at: '2026-12-09T13:28:00.000Z',
      total_duration_seconds: 5160,
      join_count: 2,
      access_logs: [
        {
          joined_at: '2026-12-09T12:02:00.000Z',
          left_at: '2026-12-09T12:40:00.000Z',
          duration_seconds: 2280
        },
        {
          joined_at: '2026-12-09T12:42:00.000Z',
          left_at: null,
          duration_seconds: 2880
        }
      ],
      is_manual_override: false,
      marked_by_tutor_id: null,
      note: 'Học đầy đủ',
      is_currently_in_room: true
    },
    {
      attendance_id: 'att-2',
      schedule_id: 'sched-refactor-001',
      student_id: 'st-2',
      student_name: 'Trần Thu Hà',
      student_avatar: null,
      status: 'absent',
      first_joined_at: null,
      last_left_at: null,
      last_seen_at: null,
      total_duration_seconds: 0,
      join_count: 0,
      access_logs: [],
      is_manual_override: true,
      marked_by_tutor_id: 'tutor-1',
      note: 'Nghỉ ốm có báo trước',
      is_currently_in_room: false
    }
  ]
};

describe('AttendanceModal separated logs/edit modes (Option B1)', () => {
  it('renders read-only access_logs details without edit inputs when mode="logs"', () => {
    const html = renderToString(
      React.createElement(AttendanceModal, {
        isOpen: true,
        onClose: vi.fn(),
        overview: OVERVIEW_SAMPLE,
        mode: 'logs',
        onSaveStudentStatus: vi.fn()
      })
    );

    expect(html).toContain('data-testid="attendance-logs-modal"');
    expect(html).toContain('data-testid="attendance-logs-view"');
    expect(html).toContain('Số lần vào lớp: 2');
    expect(html).toContain('Chi tiết từng lần vào/ra phòng học:');
    expect(html).toContain('Lần 1:');
    expect(html).toContain('Lần 2:');
    expect(html).not.toContain('data-testid="select-status-st-1"');
    expect(html).not.toContain('data-testid="btn-save-attendance-st-1"');
  });

  it('renders status + reason edit controls without detailed access_logs list when mode="edit"', () => {
    const html = renderToString(
      React.createElement(AttendanceModal, {
        isOpen: true,
        onClose: vi.fn(),
        overview: OVERVIEW_SAMPLE,
        mode: 'edit',
        onSaveStudentStatus: vi.fn()
      })
    );

    expect(html).toContain('data-testid="attendance-edit-modal"');
    expect(html).toContain('data-testid="attendance-edit-view"');
    expect(html).toContain('data-testid="select-status-st-1"');
    expect(html).toContain('data-testid="input-note-st-1"');
    expect(html).toContain('data-testid="btn-save-attendance-st-1"');
    expect(html).not.toContain('data-testid="attendance-logs-view"');
  });
});

describe('InRoomAttendanceModal live presence & roll call (Option A3)', () => {
  it('displays live presence count, online/offline student states, and confirm roll-call button', () => {
    expect(isStudentInRoomLive(OVERVIEW_SAMPLE.students[0])).toBe(true);
    expect(isStudentInRoomLive(OVERVIEW_SAMPLE.students[1])).toBe(false);

    const html = renderToString(
      React.createElement(InRoomAttendanceModal, {
        isOpen: true,
        onClose: vi.fn(),
        overview: OVERVIEW_SAMPLE,
        isLoading: false,
        onRefresh: vi.fn(),
        onConfirmRollCall: vi.fn()
      })
    );

    expect(html).toContain('data-testid="in-room-attendance-modal"');
    expect(html).toContain('Đang trong phòng: 1/2 học viên');
    expect(html).toContain('🟢 Đang trong phòng');
    expect(html).toContain('⚪ Chưa vào / Đã rời');
    expect(html).toContain('data-testid="btn-confirm-roll-call"');
    expect(html).toContain('Chốt điểm danh (1 có mặt • 1 vắng)');

    const allAbsentHtml = renderToString(
      React.createElement(InRoomAttendanceModal, {
        isOpen: true,
        onClose: vi.fn(),
        overview: {
          ...OVERVIEW_SAMPLE,
          students: OVERVIEW_SAMPLE.students.map((st) => ({ ...st, is_currently_in_room: false }))
        },
        isLoading: false,
        onRefresh: vi.fn(),
        onConfirmRollCall: vi.fn()
      })
    );
    expect(allAbsentHtml).toContain('Chốt điểm danh (0 có mặt • 2 vắng)');
    expect(allAbsentHtml).not.toContain('data-testid="btn-confirm-roll-call" disabled=""');
  });
});

describe('Teacher SchedulesTab split buttons for completed sessions (Option B1)', () => {
  it('renders two buttons ("Xem log vào/ra" and "Chỉnh điểm danh") for completed sessions and 1 button for active ones', () => {
    expect(getTeacherScheduleAttendanceActions('completed').showSplitButtons).toBe(true);
    expect(getTeacherScheduleAttendanceActions('ongoing').showSplitButtons).toBe(false);

    const html = renderToString(
      React.createElement(SchedulesTab, {
        formatDateString: (s: string) => s,
        classSessions: [
          {
            session_id: 's-completed',
            schedule_id: 's-completed',
            course_title: 'React Nâng Cao',
            title: 'Buổi 1',
            scheduled_start: '2026-12-08T12:00:00.000Z',
            scheduled_end: '2026-12-08T13:30:00.000Z',
            status: 'completed',
            student_name: 'Nguyễn Minh An'
          },
          {
            session_id: 's-ongoing',
            schedule_id: 's-ongoing',
            course_title: 'React Nâng Cao',
            title: 'Buổi 2',
            scheduled_start: '2026-12-09T12:00:00.000Z',
            scheduled_end: '2026-12-09T13:30:00.000Z',
            status: 'ongoing',
            student_name: 'Nguyễn Minh An'
          }
        ]
      })
    );

    expect(html).toContain('data-testid="btn-view-attendance-logs"');
    expect(html).toContain('Xem log vào/ra');
    expect(html).toContain('data-testid="btn-edit-attendance"');
    expect(html).toContain('Chỉnh điểm danh');
    expect(html).toContain('data-testid="btn-open-attendance"');
  });
});

