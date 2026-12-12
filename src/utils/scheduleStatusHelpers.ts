export type ScheduleLifecycleStatus =
  | 'upcoming'
  | 'ongoing'
  | 'completed'
  | 'cancelled'
  | 'overdue';

export type ScheduleStatusGroup = 'upcoming' | 'ongoing' | 'completed' | 'cancelled';

export interface ScheduleTimeCheckInput {
  status?: string | null;
  startTime?: string | Date | null;
  endTime?: string | Date | null;
  now?: Date;
}

export interface ResolveScheduleStatusBadgeInput extends ScheduleTimeCheckInput {
  upcomingLabel?: string;
  completedLabel?: string;
}

export interface ScheduleStatusBadgeResult {
  lifecycleStatus: ScheduleLifecycleStatus;
  label: string;
  bg: string;
  color: string;
  border: string;
  cssClass: string;
  group: ScheduleStatusGroup;
  isOverdue: boolean;
}

const UNSTARTED_STATUSES = new Set(['', 'upcoming', 'scheduled']);

/**
 * Parses an ISO string or Date instance into a valid epoch timestamp in milliseconds.
 */
export function parseScheduleTimestamp(value?: string | Date | null): number | null {
  if (value === null || value === undefined || value === '') return null;
  const date = value instanceof Date ? value : new Date(value);
  const ms = date.getTime();
  return Number.isFinite(ms) ? ms : null;
}

/**
 * Checks whether an unstarted session (`upcoming` / `scheduled`) has passed its scheduled time
 * relative to `now` (prefers `endTime`, falls back to `startTime`).
 * Completed, ongoing, and cancelled sessions never transition to overdue.
 */
export function isScheduleSessionOverdue({
  status,
  startTime,
  endTime,
  now = new Date()
}: ScheduleTimeCheckInput): boolean {
  const normalized = (status || '').trim().toLowerCase();
  if (!UNSTARTED_STATUSES.has(normalized)) {
    return false;
  }

  const cutoffMs = parseScheduleTimestamp(endTime) ?? parseScheduleTimestamp(startTime);
  if (cutoffMs === null) {
    return false;
  }

  return now.getTime() > cutoffMs;
}

/**
 * Resolves the effective real-time lifecycle status of a class schedule session.
 */
export function resolveScheduleLifecycleStatus(
  input: ScheduleTimeCheckInput
): ScheduleLifecycleStatus {
  const normalized = (input.status || '').trim().toLowerCase();

  switch (normalized) {
    case 'completed':
      return 'completed';
    case 'ongoing':
      return 'ongoing';
    case 'cancelled':
      return 'cancelled';
    default:
      return isScheduleSessionOverdue(input) ? 'overdue' : 'upcoming';
  }
}

/**
 * Resolves consistent badge UI metadata for a schedule session across Student, Teacher,
 * and Course Detail views.
 */
export function resolveScheduleStatusBadge({
  status,
  startTime,
  endTime,
  now,
  upcomingLabel = 'Sắp diễn ra',
  completedLabel = 'Đã kết thúc buổi'
}: ResolveScheduleStatusBadgeInput): ScheduleStatusBadgeResult {
  const lifecycleStatus = resolveScheduleLifecycleStatus({ status, startTime, endTime, now });

  switch (lifecycleStatus) {
    case 'completed':
      return {
        lifecycleStatus,
        label: completedLabel,
        bg: '#f1f5f9',
        color: '#334155',
        border: '#cbd5e1',
        cssClass: 'completed',
        group: 'completed',
        isOverdue: false
      };
    case 'ongoing':
      return {
        lifecycleStatus,
        label: 'Đang học',
        bg: '#ecfdf5',
        color: '#059669',
        border: '#a7f3d0',
        cssClass: 'ongoing',
        group: 'ongoing',
        isOverdue: false
      };
    case 'cancelled':
      return {
        lifecycleStatus,
        label: 'Đã hủy',
        bg: '#fef2f2',
        color: '#dc2626',
        border: '#fecaca',
        cssClass: 'cancelled',
        group: 'cancelled',
        isOverdue: false
      };
    case 'overdue':
      return {
        lifecycleStatus,
        label: 'Đã quá hạn',
        bg: '#fffbeb',
        color: '#b45309',
        border: '#fcd34d',
        cssClass: 'overdue',
        // Keep overdue sessions inside the joinable/upcoming bucket so learners & tutors can still enter and complete them
        group: 'upcoming',
        isOverdue: true
      };
    default:
      return {
        lifecycleStatus: 'upcoming',
        label: upcomingLabel,
        bg: '#eff6ff',
        color: '#2563eb',
        border: '#bfdbfe',
        cssClass: 'upcoming',
        group: 'upcoming',
        isOverdue: false
      };
  }
}

