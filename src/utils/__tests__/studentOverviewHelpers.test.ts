import { describe, expect, it } from 'vitest';
import {
  buildOverviewUrgentItems,
  countUpcomingLiveSessions,
  formatAvgQuizScoreDisplay,
  formatStudentLocation,
  pickFeaturedOfflineClasses,
  pickNextOverviewSession,
} from '../studentOverviewHelpers';
import type { ClassSession, EnrolledCourse } from '../../data/mockStudentData';
import type { StudentClassRequest } from '../../components/student/tabs/ClassRequestsTab';

function makeSession(overrides: Partial<ClassSession>): ClassSession {
  return {
    session_id: 's1',
    schedule_id: 's1',
    booking_id: 'b1',
    course_id: 'c1',
    type: 'online',
    courseTitle: 'Toán 12',
    tutorName: 'Gia sư A',
    tutorAvatar: '',
    startTime: '2026-12-20T12:00:00.000Z',
    endTime: '2026-12-20T13:30:00.000Z',
    status: 'upcoming',
    meetingLink: '/classroom/s1',
    ...overrides,
  };
}

function makeOfflineClass(overrides: Partial<StudentClassRequest>): StudentClassRequest {
  return {
    request_id: 'r1',
    code: '89513',
    student_name: 'Học viên A',
    phone: '0901234567',
    address_detail: '123 Lê Lợi',
    subject_name: 'Toán',
    num_students: 1,
    sessions_per_week: 2,
    desired_price: 2000000,
    status: 'OPEN',
    created_at: '2026-12-18T10:00:00.000Z',
    ...overrides,
  };
}

describe('studentOverviewHelpers', () => {
  it('counts upcoming and ongoing live sessions accurately (fixing the scheduled=0 bug)', () => {
    const sessions: ClassSession[] = [
      makeSession({ session_id: '1', status: 'upcoming' }),
      makeSession({ session_id: '2', status: 'ongoing' }),
      makeSession({ session_id: '3', status: 'completed' }),
      makeSession({ session_id: '4', status: 'cancelled' }),
    ];
    expect(countUpcomingLiveSessions(sessions)).toBe(2);
  });

  it('picks next session prioritizing ongoing > nearest future upcoming > latest overdue', () => {
    const now = new Date('2026-12-20T10:00:00.000Z');
    const overdue = makeSession({
      session_id: 'overdue',
      status: 'upcoming',
      startTime: '2026-12-19T08:00:00.000Z',
      endTime: '2026-12-19T09:30:00.000Z',
    });
    const futureLater = makeSession({
      session_id: 'future-later',
      status: 'upcoming',
      startTime: '2026-12-22T10:00:00.000Z',
      endTime: '2026-12-22T11:30:00.000Z',
    });
    const futureSoon = makeSession({
      session_id: 'future-soon',
      status: 'upcoming',
      startTime: '2026-12-20T14:00:00.000Z',
      endTime: '2026-12-20T15:30:00.000Z',
    });
    const ongoing = makeSession({
      session_id: 'ongoing',
      status: 'ongoing',
      startTime: '2026-12-20T09:30:00.000Z',
      endTime: '2026-12-20T11:00:00.000Z',
    });

    expect(pickNextOverviewSession([overdue, futureLater, futureSoon, ongoing], now)?.session_id).toBe('ongoing');
    expect(pickNextOverviewSession([overdue, futureLater, futureSoon], now)?.session_id).toBe('future-soon');
    expect(pickNextOverviewSession([overdue], now)?.session_id).toBe('overdue');
    expect(pickNextOverviewSession([makeSession({ status: 'completed' })], now)).toBeUndefined();
  });

  it('formats average quiz score cleanly', () => {
    expect(formatAvgQuizScoreDisplay([])).toBe('Chưa có');
    expect(formatAvgQuizScoreDisplay([8, 9])).toBe('8.5/10');
  });

  it('builds urgent items only when there are actionable pending payments or refund tickets', () => {
    const waitingUnpaid = makeOfflineClass({
      request_id: 'r-pay',
      code: '89513',
      status: 'WAITING_PAYMENT',
      payments: [{ type: 'STUDENT_TUITION', status: 'PENDING' }],
    });
    const pendingRefund = makeOfflineClass({
      request_id: 'r-ref',
      status: 'ACTIVE',
      refund_tickets: [{ status: 'PENDING' }],
    });
    const unpaidCourse: EnrolledCourse = {
      course_id: 'c-unpaid',
      booking_id: 'b-unpaid',
      type: 'video',
      title: 'IELTS 7.0',
      subject: 'Tiếng Anh',
      instructor: 'Gia sư B',
      thumbnail: '',
      progress: 0,
      completedLessons: 0,
      totalLessons: 10,
      bookingStatus: 'pending',
      paymentStatus: 'unpaid',
    };

    const items = buildOverviewUrgentItems([waitingUnpaid, pendingRefund], [unpaidCourse]);
    expect(items.map((i) => i.id)).toEqual([
      'offline-waiting-payment',
      'offline-pending-refund',
      'unpaid-courses',
    ]);
    expect(buildOverviewUrgentItems([makeOfflineClass({ status: 'OPEN' })], [])).toEqual([]);
  });

  it('prioritizes featured offline classes (WAITING_PAYMENT > ACTIVE > OPEN)', () => {
    const list = [
      makeOfflineClass({ request_id: 'open', status: 'OPEN', created_at: '2026-12-19T12:00:00.000Z' }),
      makeOfflineClass({ request_id: 'active', status: 'ACTIVE', created_at: '2026-12-17T12:00:00.000Z' }),
      makeOfflineClass({ request_id: 'waiting', status: 'WAITING_PAYMENT', created_at: '2026-12-16T12:00:00.000Z' }),
    ];
    const picked = pickFeaturedOfflineClasses(list, 2);
    expect(picked.map((x) => x.request_id)).toEqual(['waiting', 'active']);
  });

  it('formats student location from real district and province fields', () => {
    expect(formatStudentLocation('Quận 1', 'TP.HCM')).toBe('Quận 1, TP.HCM');
    expect(formatStudentLocation('', 'Hà Nội')).toBe('Hà Nội');
    expect(formatStudentLocation('', '')).toBe('Chưa cập nhật');
  });
});
