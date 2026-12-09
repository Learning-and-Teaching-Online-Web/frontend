import { describe, expect, it } from 'vitest';
import {
  deriveCourseEditDates,
  validateOnlineCourseSchedule
} from '../courseScheduleForm';

describe('deriveCourseEditDates', () => {
  it('derives endDate from the latest schedule session when course.end_date is absent in DB', () => {
    const result = deriveCourseEditDates({
      start_date: '2026-12-01T00:00:00.000Z',
      end_date: null,
      schedules: [
        { start_time: '2026-12-18T12:30:00.000Z' },
        { start_time: '2026-12-04T12:30:00.000Z' },
        { start_time: '2026-12-25T12:30:00.000Z' }
      ]
    });

    expect(result.startDate).toBe('2026-12-01');
    expect(result.endDate).toBe('2026-12-25');
  });

  it('prefers explicit end_date when present and returns empty string when neither exists', () => {
    expect(
      deriveCourseEditDates({
        start_date: '2026-12-02T00:00:00.000Z',
        end_date: '2026-12-30T00:00:00.000Z',
        schedules: []
      })
    ).toEqual({
      startDate: '2026-12-02',
      endDate: '2026-12-30'
    });

    expect(deriveCourseEditDates({ start_date: null, end_date: null, schedules: [] })).toEqual({
      startDate: '',
      endDate: ''
    });
  });
});

describe('validateOnlineCourseSchedule', () => {
  it('requires both start and end dates when creating a new online course', () => {
    expect(
      validateOnlineCourseSchedule({
        isEditing: false,
        isScheduleLocked: false,
        startDate: '2026-12-01',
        endDate: '',
        scheduleDays: [1, 3, 5],
        startTime: '19:30',
        endTime: '21:00'
      })
    ).toBe('Vui lòng chọn ngày khai giảng và bế giảng!');
  });

  it('allows updating thumbnail or metadata on an existing draft or published online course without endDate', () => {
    // Published online course (schedule locked)
    expect(
      validateOnlineCourseSchedule({
        isEditing: true,
        isScheduleLocked: true,
        startDate: '2026-12-01',
        endDate: '',
        scheduleDays: [1, 3],
        startTime: '19:30',
        endTime: '21:00'
      })
    ).toBeNull();

    // Draft online course with missing endDate from DB (only changing thumbnail)
    expect(
      validateOnlineCourseSchedule({
        isEditing: true,
        isScheduleLocked: false,
        startDate: '2026-12-01',
        endDate: '',
        scheduleDays: [1, 3],
        startTime: '19:30',
        endTime: '21:00'
      })
    ).toBeNull();
  });

  it('still rejects invalid date ordering when both start and end dates are provided on draft edit', () => {
    expect(
      validateOnlineCourseSchedule({
        isEditing: true,
        isScheduleLocked: false,
        startDate: '2026-12-20',
        endDate: '2026-12-10',
        scheduleDays: [1, 3],
        startTime: '19:30',
        endTime: '21:00'
      })
    ).toBe('Ngày bế giảng phải sau ngày khai giảng!');
  });
});

