import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { ClassSession } from '../../data/mockStudentData';
import { ScheduleTab } from '../../components/student/tabs/ScheduleTab';
import {
  countStudentScheduleStatuses,
  extractUniqueCourseTitles,
  filterStudentSchedules
} from '../studentTabFilters';

const SAMPLE_SESSIONS: ClassSession[] = [
  {
    session_id: 's1',
    courseTitle: 'Toán Cao Cấp A1',
    sessionTitle: 'Buổi 1: Giới hạn',
    tutorName: 'Nguyễn Văn An',
    tutorAvatar: '',
    startTime: '2026-12-10T12:00:00Z',
    endTime: '2026-12-10T13:30:00Z',
    status: 'upcoming',
    meetingLink: '/classroom/s1'
  },
  {
    session_id: 's2',
    courseTitle: 'Toán Cao Cấp A1',
    sessionTitle: 'Buổi 2: Đạo hàm',
    tutorName: 'Nguyễn Văn An',
    tutorAvatar: '',
    startTime: '2026-12-11T12:00:00Z',
    endTime: '2026-12-11T13:30:00Z',
    status: 'scheduled',
    meetingLink: '/classroom/s2'
  },
  {
    session_id: 's3',
    courseTitle: 'ReactJS Cơ Bản',
    sessionTitle: 'Buổi 1: Hooks',
    tutorName: 'Trần Minh Bình',
    tutorAvatar: '',
    startTime: '2026-12-09T12:00:00Z',
    endTime: '2026-12-09T13:30:00Z',
    status: 'ongoing',
    meetingLink: '/classroom/s3'
  },
  {
    session_id: 's4',
    courseTitle: 'SQL Tối Ưu',
    sessionTitle: 'Buổi 3: Index',
    tutorName: 'Lê Thu Hà',
    tutorAvatar: '',
    startTime: '2026-12-07T12:00:00Z',
    endTime: '2026-12-07T13:30:00Z',
    status: 'completed',
    meetingLink: '/classroom/s4'
  }
];

describe('studentTabFilters — Schedule filters & search', () => {
  it('extracts unique course titles and counts status groups including scheduled as upcoming', () => {
    expect(extractUniqueCourseTitles(SAMPLE_SESSIONS)).toEqual([
      'Toán Cao Cấp A1',
      'ReactJS Cơ Bản',
      'SQL Tối Ưu'
    ]);

    expect(countStudentScheduleStatuses(SAMPLE_SESSIONS)).toEqual({
      all: 4,
      upcoming: 2,
      ongoing: 1,
      completed: 1,
      cancelled: 0
    });

    expect(countStudentScheduleStatuses(SAMPLE_SESSIONS, 'Toán Cao Cấp A1')).toEqual({
      all: 2,
      upcoming: 2,
      ongoing: 0,
      completed: 0,
      cancelled: 0
    });
  });

  it('filters sessions by status, course title, and keyword across courseTitle, sessionTitle, tutorName', () => {
    expect(
      filterStudentSchedules(SAMPLE_SESSIONS, {
        statusFilter: 'upcoming',
        courseTitle: 'all',
        searchQuery: ''
      }).map((s) => s.session_id)
    ).toEqual(['s1', 's2']);

    expect(
      filterStudentSchedules(SAMPLE_SESSIONS, {
        statusFilter: 'all',
        courseTitle: 'ReactJS Cơ Bản',
        searchQuery: ''
      }).map((s) => s.session_id)
    ).toEqual(['s3']);

    // Search by tutor name (case-insensitive)
    expect(
      filterStudentSchedules(SAMPLE_SESSIONS, {
        statusFilter: 'all',
        courseTitle: 'all',
        searchQuery: 'thu hà'
      }).map((s) => s.session_id)
    ).toEqual(['s4']);

    // Search by session title combined with status filter
    expect(
      filterStudentSchedules(SAMPLE_SESSIONS, {
        statusFilter: 'upcoming',
        courseTitle: 'all',
        searchQuery: 'đạo hàm'
      }).map((s) => s.session_id)
    ).toEqual(['s2']);
  });
});

describe('ScheduleTab filter toolbar rendering', () => {
  it('renders status pills, search box, and course dropdown when sessions are present', () => {
    const html = renderToStaticMarkup(
      React.createElement(ScheduleTab, {
        classSessions: SAMPLE_SESSIONS
      })
    );

    expect(html).toContain('data-testid="student-schedule-filters"');
    expect(html).toContain('data-testid="schedule-filter-all"');
    expect(html).toContain('Tất cả (4)');
    expect(html).toContain('Sắp diễn ra (2)');
    expect(html).toContain('Đang học (1)');
    expect(html).toContain('Đã kết thúc buổi (1)');
    expect(html).toContain('data-testid="schedule-search-input"');
    expect(html).toContain('data-testid="schedule-course-select"');
    expect(html).toContain('Tất cả khóa học (3)');
  });
});

