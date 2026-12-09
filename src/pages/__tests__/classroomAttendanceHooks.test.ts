/**
 * classroomAttendanceHooks.test.ts
 * Kiểm thử bắt sự kiện Jitsi (Join / Heartbeat 30s / Leave) & nút điều khiển buổi học [FE-ATT-01]
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import {
  ClassroomPage,
  createStudentAttendanceTracker,
  getTutorSessionControlState,
  type JitsiExternalApiLike
} from '../ClassroomPage';
import { shouldShowInRoomAttendanceButton } from '../../utils/attendanceHelpers';
import type { ClassroomAccessData } from '../../services/classroomApi';

vi.mock('@jitsi/react-sdk', () => ({
  JitsiMeeting: (props: { roomName: string }) =>
    React.createElement('div', { 'data-testid': 'mock-jitsi', 'data-room': props.roomName })
}));

vi.mock('react-toastify', () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
    info: vi.fn()
  }
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useParams: () => ({ scheduleId: 'sched-uuid-001' })
  };
});

class MockJitsiApi implements JitsiExternalApiLike {
  private listeners = new Map<string, Set<() => void>>();

  on(event: string, listener: () => void): void {
    const existing = this.listeners.get(event) ?? new Set<() => void>();
    existing.add(listener);
    this.listeners.set(event, existing);
  }

  off(event: string, listener: () => void): void {
    this.listeners.get(event)?.delete(listener);
  }

  emit(event: string): void {
    const callbacks = this.listeners.get(event);
    if (!callbacks) return;
    for (const cb of callbacks) {
      cb();
    }
  }
}

describe('ClassroomPage – Jitsi Attendance Tracking [FE-ATT-01]', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // =========================================================================
  // Test Case 1: videoConferenceJoined (role student) ➜ gọi join đúng 1 lần & bật heartbeat 30s
  // =========================================================================
  it('Test Case 1: Khi videoConferenceJoined chạy với role student ➜ gọi join 1 lần và khởi chạy heartbeat 30s', async () => {
    const joinFn = vi.fn().mockResolvedValue({ success: true });
    const heartbeatFn = vi.fn().mockResolvedValue({ success: true });
    const leaveFn = vi.fn().mockResolvedValue({ success: true });
    const mockApi = new MockJitsiApi();

    const tracker = createStudentAttendanceTracker({
      scheduleId: 'sched-uuid-001',
      userRole: 'student',
      joinFn,
      heartbeatFn,
      leaveFn,
      heartbeatIntervalMs: 30000
    });

    tracker.attachJitsiApi(mockApi);

    // Trigger Jitsi join event (thử emit 2 lần liên tiếp để kiểm tra chống gọi trùng)
    mockApi.emit('videoConferenceJoined');
    mockApi.emit('videoConferenceJoined');
    await Promise.resolve();

    expect(joinFn).toHaveBeenCalledTimes(1);
    expect(joinFn).toHaveBeenCalledWith('sched-uuid-001');
    expect(tracker.getState()).toEqual({
      hasJoined: true,
      hasLeft: false,
      isHeartbeatActive: true
    });

    // Tua 60 giây ➜ heartbeat chạy đúng 2 lần (tại 30s và 60s)
    await vi.advanceTimersByTimeAsync(60000);
    expect(heartbeatFn).toHaveBeenCalledTimes(2);
    expect(heartbeatFn).toHaveBeenCalledWith('sched-uuid-001');

    tracker.cleanup();
  });

  // =========================================================================
  // Test Case 2: videoConferenceLeft / nút Rời phòng ➜ gọi leave 1 lần & dọn timer heartbeat
  // =========================================================================
  it('Test Case 2: Khi kích hoạt videoConferenceLeft / rời phòng ➜ gọi leave đúng 1 lần và dọn sạch timer heartbeat', async () => {
    const joinFn = vi.fn().mockResolvedValue({ success: true });
    const heartbeatFn = vi.fn().mockResolvedValue({ success: true });
    const leaveFn = vi.fn().mockResolvedValue({ success: true });
    const leaveKeepaliveFn = vi.fn();
    const mockApi = new MockJitsiApi();

    const tracker = createStudentAttendanceTracker({
      scheduleId: 'sched-uuid-002',
      userRole: 'student',
      joinFn,
      heartbeatFn,
      leaveFn,
      leaveKeepaliveFn,
      heartbeatIntervalMs: 30000
    });

    tracker.attachJitsiApi(mockApi);
    mockApi.emit('videoConferenceJoined');
    await Promise.resolve();

    await vi.advanceTimersByTimeAsync(30000);
    expect(heartbeatFn).toHaveBeenCalledTimes(1);

    // Kích hoạt leave qua Jitsi + readyToClose + bấm nút Rời phòng ➜ chỉ được gọi leave 1 lần
    mockApi.emit('videoConferenceLeft');
    mockApi.emit('readyToClose');
    await tracker.handleLeft();

    expect(leaveFn).toHaveBeenCalledTimes(1);
    expect(leaveFn).toHaveBeenCalledWith('sched-uuid-002');
    expect(tracker.getState()).toEqual({
      hasJoined: true,
      hasLeft: true,
      isHeartbeatActive: false
    });

    // Sau khi rời phòng, tua thêm 60s ➜ heartbeat KHÔNG còn chạy nữa
    await vi.advanceTimersByTimeAsync(60000);
    expect(heartbeatFn).toHaveBeenCalledTimes(1);
    expect(leaveKeepaliveFn).not.toHaveBeenCalled();
  });

  it('Khi pagehide kích hoạt lúc đang học ➜ gọi leaveAttendanceKeepalive để không mất log khi đóng tab', async () => {
    const joinFn = vi.fn().mockResolvedValue({ success: true });
    const heartbeatFn = vi.fn().mockResolvedValue({ success: true });
    const leaveFn = vi.fn().mockResolvedValue({ success: true });
    const leaveKeepaliveFn = vi.fn();
    const mockApi = new MockJitsiApi();

    const tracker = createStudentAttendanceTracker({
      scheduleId: 'sched-uuid-003',
      userRole: 'student',
      joinFn,
      heartbeatFn,
      leaveFn,
      leaveKeepaliveFn
    });

    tracker.attachJitsiApi(mockApi);
    mockApi.emit('videoConferenceJoined');
    await Promise.resolve();

    await tracker.handleLeft({ useKeepalive: true });
    expect(leaveKeepaliveFn).toHaveBeenCalledTimes(1);
    expect(leaveKeepaliveFn).toHaveBeenCalledWith('sched-uuid-003');
    expect(leaveFn).not.toHaveBeenCalled();
  });

  it('Khi role là tutor ➜ KHÔNG tự động gọi join/heartbeat/leave điểm danh học viên và hiển thị nút điều khiển buổi học', async () => {
    const joinFn = vi.fn().mockResolvedValue({ success: true });
    const heartbeatFn = vi.fn().mockResolvedValue({ success: true });
    const leaveFn = vi.fn().mockResolvedValue({ success: true });
    const mockApi = new MockJitsiApi();

    const tracker = createStudentAttendanceTracker({
      scheduleId: 'sched-uuid-004',
      userRole: 'tutor',
      joinFn,
      heartbeatFn,
      leaveFn
    });

    tracker.attachJitsiApi(mockApi);
    mockApi.emit('videoConferenceJoined');
    await vi.advanceTimersByTimeAsync(60000);
    mockApi.emit('videoConferenceLeft');

    expect(joinFn).not.toHaveBeenCalled();
    expect(heartbeatFn).not.toHaveBeenCalled();
    expect(leaveFn).not.toHaveBeenCalled();

    expect(getTutorSessionControlState('tutor', 'upcoming')).toEqual({
      showStartButton: true,
      showCompleteButton: false,
      showCompletedBadge: false
    });
    expect(getTutorSessionControlState('tutor', 'ongoing')).toEqual({
      showStartButton: false,
      showCompleteButton: true,
      showCompletedBadge: false
    });

    const tutorAccess: ClassroomAccessData = {
      can_access: true,
      schedule_id: 'sched-uuid-004',
      course_id: 'course-001',
      course_title: 'Lớp Toán 12',
      room_id: 'room_sched-uuid-004',
      start_time: '2026-12-01T19:00:00Z',
      end_time: '2026-12-01T20:30:00Z',
      user_role: 'tutor',
      user_id: 'user-tutor-001',
      session_status: 'upcoming'
    };

    const html = renderToString(
      React.createElement(ClassroomPage, {
        initialAccessData: tutorAccess
      })
    );
    expect(html).toContain('data-testid="btn-start-session"');
    expect(html).toContain('Bắt đầu buổi học');
    expect(html).toContain('data-testid="btn-in-room-attendance"');
    expect(html).toContain('Điểm danh');

    expect(shouldShowInRoomAttendanceButton('tutor', 'upcoming')).toBe(true);
    expect(shouldShowInRoomAttendanceButton('tutor', 'ongoing')).toBe(true);
    expect(shouldShowInRoomAttendanceButton('tutor', 'completed')).toBe(false);
    expect(shouldShowInRoomAttendanceButton('student', 'ongoing')).toBe(false);

    const studentHtml = renderToString(
      React.createElement(ClassroomPage, {
        initialAccessData: { ...tutorAccess, user_role: 'student', session_status: 'ongoing' }
      })
    );
    expect(studentHtml).not.toContain('data-testid="btn-in-room-attendance"');
  });
});

