import type { ClassSession } from '../data/mockStudentData';

export type ScheduleStatusFilter = 'all' | 'upcoming' | 'ongoing' | 'completed' | 'cancelled';

export interface ScheduleStatusCounts {
  all: number;
  upcoming: number;
  ongoing: number;
  completed: number;
  cancelled: number;
}

export interface StudentScheduleFilterOptions {
  statusFilter: ScheduleStatusFilter;
  courseTitle: string;
  searchQuery: string;
}

export function normalizeSearchText(value?: string | null): string {
  return (value ?? '').trim().toLowerCase();
}

/**
 * Checks whether any text field contains the trimmed, lowercased search query.
 */
export function matchesSearchQuery(
  fields: ReadonlyArray<string | undefined | null>,
  query: string
): boolean {
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) return true;
  return fields.some((field) => normalizeSearchText(field).includes(normalizedQuery));
}

/**
 * Extracts deduplicated course titles in insertion order for filter dropdowns.
 */
export function extractUniqueCourseTitles(
  items: ReadonlyArray<{ courseTitle?: string | null }>
): string[] {
  const seen = new Set<string>();
  for (const item of items) {
    const title = item.courseTitle?.trim();
    if (title) {
      seen.add(title);
    }
  }
  return Array.from(seen);
}

/**
 * Maps raw session status strings into canonical filter groups (`scheduled` -> `upcoming`).
 */
export function normalizeScheduleFilterGroup(
  status?: string | null
): Exclude<ScheduleStatusFilter, 'all'> | 'unknown' {
  const normalized = normalizeSearchText(status);
  if (normalized === 'upcoming' || normalized === 'scheduled') return 'upcoming';
  if (normalized === 'ongoing') return 'ongoing';
  if (normalized === 'completed') return 'completed';
  if (normalized === 'cancelled') return 'cancelled';
  return 'unknown';
}

/**
 * Counts schedule sessions per filter group (optionally scoped to one selected course).
 */
export function countStudentScheduleStatuses(
  sessions: readonly ClassSession[],
  courseTitle: string = 'all'
): ScheduleStatusCounts {
  const counts: ScheduleStatusCounts = {
    all: 0,
    upcoming: 0,
    ongoing: 0,
    completed: 0,
    cancelled: 0
  };

  for (const session of sessions) {
    if (courseTitle !== 'all' && session.courseTitle !== courseTitle) continue;
    counts.all += 1;
    const group = normalizeScheduleFilterGroup(session.status);
    if (group !== 'unknown') {
      counts[group] += 1;
    }
  }

  return counts;
}

/**
 * Filters student online class sessions by status group, course title, and keyword query.
 */
export function filterStudentSchedules(
  sessions: readonly ClassSession[],
  options: StudentScheduleFilterOptions
): ClassSession[] {
  return sessions.filter((session) => {
    if (options.courseTitle !== 'all' && session.courseTitle !== options.courseTitle) {
      return false;
    }
    if (
      options.statusFilter !== 'all' &&
      normalizeScheduleFilterGroup(session.status) !== options.statusFilter
    ) {
      return false;
    }
    return matchesSearchQuery(
      [session.courseTitle, session.sessionTitle, session.tutorName],
      options.searchQuery
    );
  });
}

