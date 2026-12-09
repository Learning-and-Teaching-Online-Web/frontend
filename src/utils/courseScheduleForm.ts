export interface CourseScheduleSummaryItem {
  start_time?: string | null;
  end_time?: string | null;
}

export interface CourseDateSource {
  start_date?: string | null;
  end_date?: string | null;
  schedules?: CourseScheduleSummaryItem[] | null;
}

export interface OnlineScheduleValidationParams {
  isEditing: boolean;
  isScheduleLocked: boolean;
  startDate: string;
  endDate: string;
  scheduleDays: number[];
  startTime: string;
  endTime: string;
}

function formatDateInputFromDate(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function extractIsoDatePart(raw: string | null | undefined): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  return trimmed.includes('T') ? trimmed.split('T')[0] : trimmed.slice(0, 10);
}

/**
 * Derives YYYY-MM-DD start/end date inputs for editing a course.
 * Falls back to the earliest/latest schedule timestamps when `end_date` is absent in DB.
 */
export function deriveCourseEditDates(course: CourseDateSource): {
  startDate: string;
  endDate: string;
} {
  const schedules = Array.isArray(course.schedules) ? course.schedules : [];
  const validDates = schedules
    .map((item) => (item?.start_time ? new Date(item.start_time) : null))
    .filter((d): d is Date => d !== null && !Number.isNaN(d.getTime()))
    .sort((a, b) => a.getTime() - b.getTime());

  const startDate =
    extractIsoDatePart(course.start_date) ||
    (validDates.length > 0 ? formatDateInputFromDate(validDates[0]) : '');

  const endDate =
    extractIsoDatePart(course.end_date) ||
    (validDates.length > 0 ? formatDateInputFromDate(validDates[validDates.length - 1]) : '');

  return { startDate, endDate };
}

/**
 * Validates online course schedule fields for create and edit flows.
 * Skips schedule requirements when editing a published (locked) course or when
 * editing non-schedule fields of an existing course whose end_date isn't persisted in DB.
 */
export function validateOnlineCourseSchedule(
  params: OnlineScheduleValidationParams
): string | null {
  if (params.isScheduleLocked) {
    return null;
  }

  if (!params.isEditing && (!params.startDate || !params.endDate)) {
    return 'Vui lòng chọn ngày khai giảng và bế giảng!';
  }

  if (params.startDate && params.endDate) {
    if (new Date(params.endDate) <= new Date(params.startDate)) {
      return 'Ngày bế giảng phải sau ngày khai giảng!';
    }
  }

  if (params.scheduleDays.length === 0 || !params.startTime || !params.endTime) {
    return 'Vui lòng chọn khung giờ học và các ngày dạy trong tuần!';
  }

  return null;
}

