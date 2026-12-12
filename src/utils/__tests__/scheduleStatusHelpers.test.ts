import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import {
  isScheduleSessionOverdue,
  resolveScheduleLifecycleStatus,
  resolveScheduleStatusBadge
} from '../scheduleStatusHelpers';
import { getCourseScheduleStatusBadge } from '../courseDetailHelpers';
import {
  ScheduleTab,
  getEnterRoomButtonProps,
  getStatusBadgeInfo
} from '../../components/student/tabs/ScheduleTab';
import { SchedulesTab } from '../../components/teacher/tabs/SchedulesTab';
import type { ClassSession } from '../../data/mockStudentData';

const FIXED_NOW = new Date('2026-12-11T10:00:00.000Z');

describe('scheduleStatusHelpers (real-time overdue detection)', () => {
  it('marks unstarted sessions as overdue once endTime (or startTime fallback) passes', () => {
    expect(
      isScheduleSessionOverdue({
        status: 'upcoming',
        startTime: '2026-12-09T12:30:00.000Z',
        endTime: '2026-12-09T14:00:00.000Z',
        now: FIXED_NOW
      })
    ).toBe(true);

    expect(
      isScheduleSessionOverdue({
        status: 'scheduled',
        startTime: '2026-12-11T08:00:00.000Z',
        endTime: null,
        now: FIXED_NOW
      })
    ).toBe(true);

    expect(
      resolveScheduleLifecycleStatus({
        status: 'upcoming',
        startTime: '2026-12-11T09:30:00.000Z',
        endTime: '2026-12-11T11:00:00.000Z',
        now: FIXED_NOW
      })
    ).toBe('upcoming');
  });

  it('never marks completed, ongoing, or cancelled sessions as overdue', () => {
    for (const status of ['completed', 'ongoing', 'cancelled'] as const) {
      expect(
        isScheduleSessionOverdue({
          status,
          startTime: '2026-12-01T12:00:00.000Z',
          endTime: '2026-12-01T13:30:00.000Z',
          now: FIXED_NOW
        })
      ).toBe(false);
    }
  });

  it('returns "Đã quá hạn" badge while preserving upcoming group for CourseDetail, Student, and Teacher helpers', () => {
    const overdueBadge = resolveScheduleStatusBadge({
      status: 'upcoming',
      startTime: '2026-12-02T12:30:00.000Z',
      endTime: '2026-12-02T14:00:00.000Z',
      now: FIXED_NOW
    });
    expect(overdueBadge.label).toBe('Đã quá hạn');
    expect(overdueBadge.isOverdue).toBe(true);
    expect(overdueBadge.group).toBe('upcoming');

    expect(
      getCourseScheduleStatusBadge('upcoming', {
        startTime: '2026-12-02T12:30:00.000Z',
        endTime: '2026-12-02T14:00:00.000Z',
        now: FIXED_NOW
      }).label
    ).toBe('Đã quá hạn');

    expect(
      getStatusBadgeInfo('upcoming', {
        startTime: '2026-12-02T12:30:00.000Z',
        endTime: '2026-12-02T14:00:00.000Z',
        now: FIXED_NOW
      })
    ).toEqual({
      className: 'status-badge overdue',
      text: 'Đã quá hạn'
    });
  });

  it('keeps Student ScheduleTab overdue sessions labeled "Đã quá hạn" and still joinable', () => {
    const overdueSession: ClassSession = {
      session_id: 'sess-overdue',
      schedule_id: 'sched-overdue',
      courseTitle: 'Lý luận chính trị',
      sessionTitle: 'Buổi 2',
      tutorName: 'Giảng viên PTIT',
      tutorAvatar: '',
      startTime: '2026-12-02T12:30:00.000Z',
      endTime: '2026-12-02T14:00:00.000Z',
      status: 'upcoming',
      meetingLink: '/classroom/sched-overdue'
    };

    expect(getEnterRoomButtonProps(overdueSession)).toEqual({
      disabled: false,
      label: 'Vào phòng học'
    });

    const html = renderToString(
      React.createElement(ScheduleTab, {
        classSessions: [overdueSession],
        now: FIXED_NOW
      })
    );

    expect(html).toContain('status-badge overdue');
    expect(html).toContain('Đã quá hạn');
    expect(html).toContain('data-testid="btn-enter-room"');
    expect(html).toContain('href="/classroom/sched-overdue"');
    expect(html).toContain('Vào phòng học');
  });

  it('renders "Đã quá hạn" on Teacher SchedulesTab while keeping "Vào phòng dạy" active and prioritizing future nextSession', () => {
    const html = renderToString(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(SchedulesTab, {
          formatDateString: (s: string) => s,
          now: FIXED_NOW,
          classSessions: [
            {
              session_id: 't-overdue',
              schedule_id: 't-overdue',
              course_title: 'Lý luận chính trị',
              title: 'Buổi 2',
              scheduled_start: '2026-12-02T12:30:00.000Z',
              scheduled_end: '2026-12-02T14:00:00.000Z',
              status: 'upcoming',
              student_name: 'Học viên A'
            },
            {
              session_id: 't-future',
              schedule_id: 't-future',
              course_title: 'Lý luận chính trị',
              title: 'Buổi 5',
              scheduled_start: '2026-12-14T12:30:00.000Z',
              scheduled_end: '2026-12-14T14:00:00.000Z',
              status: 'upcoming',
              student_name: 'Học viên A'
            }
          ]
        })
      )
    );

    expect(html).toContain('data-testid="teacher-schedule-status-badge"');
    expect(html).toContain('Đã quá hạn');
    expect(html).toContain('Sắp diễn ra');
    expect(html).toContain('href="/classroom/t-overdue"');
    expect(html).toContain('Vào phòng dạy');
    expect(html).toContain('Buổi dạy tiếp theo');
    expect(html).toContain('Buổi 5');
  });
});

