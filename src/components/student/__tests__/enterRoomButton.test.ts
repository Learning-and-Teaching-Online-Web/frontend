/**
 * enterRoomButton.test.ts
 * Test cho logic nút "Vào phòng học" trong ScheduleTab [FE-D04]
 */
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import {
  ScheduleTab,
  getEnterRoomButtonProps,
  getClassroomRoute,
  handleEnterRoomClick
} from '../tabs/ScheduleTab';
import type { ClassSession } from '../../../data/mockStudentData';

function makeSession(overrides: Partial<ClassSession>): ClassSession {
  return {
    session_id: 'sess-001',
    startTime: '2026-12-10T19:30:00+07:00',
    endTime: '2026-12-10T21:00:00+07:00',
    status: 'upcoming',
    meetingLink: '/classroom/sess-001',
    courseTitle: 'Toán nâng cao',
    tutorName: 'Nguyễn Văn A',
    tutorAvatar: '',
    ...overrides
  };
}

describe('getEnterRoomButtonProps() & getClassroomRoute()', () => {
  it('TC1 – buổi "upcoming" → disabled=false, label="Vào phòng học"', () => {
    const result = getEnterRoomButtonProps(makeSession({ status: 'upcoming' }));
    expect(result.disabled).toBe(false);
    expect(result.label).toBe('Vào phòng học');
  });

  it('TC1 – buổi "scheduled" → disabled=false, label="Vào phòng học"', () => {
    const result = getEnterRoomButtonProps(makeSession({ status: 'scheduled' }));
    expect(result.disabled).toBe(false);
    expect(result.label).toBe('Vào phòng học');
  });

  it('TC1 – buổi "ongoing" → disabled=false, label="Vào phòng học"', () => {
    const result = getEnterRoomButtonProps(makeSession({ status: 'ongoing' }));
    expect(result.disabled).toBe(false);
    expect(result.label).toBe('Vào phòng học');
  });

  it('TC2 – buổi "completed" → disabled=true, label="Đã kết thúc"', () => {
    const result = getEnterRoomButtonProps(makeSession({ status: 'completed' }));
    expect(result.disabled).toBe(true);
    expect(result.label).toBe('Đã kết thúc');
  });

  it('TC2 – buổi "cancelled" → disabled=true, label="Đã kết thúc"', () => {
    const result = getEnterRoomButtonProps(makeSession({ status: 'cancelled' }));
    expect(result.disabled).toBe(true);
    expect(result.label).toBe('Đã kết thúc');
  });

  it('getClassroomRoute() trả về đúng đường dẫn /classroom/:scheduleId', () => {
    expect(getClassroomRoute(makeSession({ session_id: 'sess-001' }))).toBe('/classroom/sess-001');
    expect(
      getClassroomRoute(makeSession({ session_id: 'sess-001', schedule_id: 'sched-999' }))
    ).toBe('/classroom/sched-999');
  });
});

describe('ScheduleTab – render & điều hướng nút vào phòng học [FE-D04]', () => {
  it('TC1 – buổi "upcoming" và "ongoing" → render nút active với href /classroom/:scheduleId', () => {
    const upcomingHtml = renderToString(
      React.createElement(ScheduleTab, {
        classSessions: [makeSession({ status: 'upcoming', session_id: 'sess-up-1' })]
      })
    );
    expect(upcomingHtml).toContain('data-testid="btn-enter-room"');
    expect(upcomingHtml).toContain('href="/classroom/sess-up-1"');
    expect(upcomingHtml).toContain('Vào phòng học');
    expect(upcomingHtml).not.toContain('data-testid="btn-enter-room-disabled"');

    const ongoingHtml = renderToString(
      React.createElement(ScheduleTab, {
        classSessions: [makeSession({ status: 'ongoing', session_id: 'sess-on-2' })]
      })
    );
    expect(ongoingHtml).toContain('data-testid="btn-enter-room"');
    expect(ongoingHtml).toContain('href="/classroom/sess-on-2"');
    expect(ongoingHtml).toContain('Vào phòng học');
  });

  it('TC1 – bấm nút "Vào phòng học" → gọi onJoinRoom với đúng scheduleId để chuyển sang /classroom/:scheduleId', () => {
    const mockNavigate = vi.fn();
    const session = makeSession({ status: 'upcoming', schedule_id: 'sched-abc-123' });
    const preventDefault = vi.fn();

    handleEnterRoomClick(
      { preventDefault },
      session,
      (scheduleId: string) => mockNavigate(`/classroom/${scheduleId}`)
    );

    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(mockNavigate).toHaveBeenCalledWith('/classroom/sched-abc-123');
  });

  it('TC2 – buổi "completed" và "cancelled" → nút bị disabled = true', () => {
    const completedHtml = renderToString(
      React.createElement(ScheduleTab, {
        classSessions: [makeSession({ status: 'completed', session_id: 'sess-003' })]
      })
    );
    expect(completedHtml).toContain('data-testid="btn-enter-room-disabled"');
    expect(completedHtml).toContain('Đã kết thúc');
    expect(completedHtml).toMatch(/disabled/);

    const cancelledHtml = renderToString(
      React.createElement(ScheduleTab, {
        classSessions: [makeSession({ status: 'cancelled', session_id: 'sess-004' })]
      })
    );
    expect(cancelledHtml).toContain('data-testid="btn-enter-room-disabled"');
    expect(cancelledHtml).toMatch(/disabled/);
  });
});
