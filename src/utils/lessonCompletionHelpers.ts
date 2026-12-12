import type { LessonProgressDetail } from '../services/courseApi';

export const VIDEO_COMPLETION_THRESHOLD_PERCENT = 80;
export const MAX_CONTINUOUS_PLAYBACK_STEP_SECONDS = 3.5;

export type WatchedRange = [number, number];

export function extractYouTubeVideoId(url?: string | null): string | null {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (host.includes('youtube.com')) {
      const v = parsed.searchParams.get('v');
      if (v && /^[A-Za-z0-9_-]{6,}$/.test(v)) return v;
      const embedMatch = parsed.pathname.match(/\/embed\/([A-Za-z0-9_-]{6,})/);
      if (embedMatch) return embedMatch[1];
      const shortsMatch = parsed.pathname.match(/\/shorts\/([A-Za-z0-9_-]{6,})/);
      if (shortsMatch) return shortsMatch[1];
    }
    if (host === 'youtu.be' || host.endsWith('.youtu.be')) {
      const id = parsed.pathname.replace(/^\/+/, '').split('/')[0];
      if (id && /^[A-Za-z0-9_-]{6,}$/.test(id)) return id;
    }
  } catch {
    if (trimmed.includes('youtube.com/watch?v=')) {
      const videoId = trimmed.split('v=')[1]?.split('&')[0];
      return videoId || null;
    }
    if (trimmed.includes('youtu.be/')) {
      const videoId = trimmed.split('youtu.be/')[1]?.split('?')[0];
      return videoId || null;
    }
  }

  return null;
}

export function isDirectHtml5VideoUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const clean = url.split('?')[0].toLowerCase();
  return /\.(mp4|webm|ogg|m4v|mov)$/i.test(clean);
}

export function mergeWatchedRanges(ranges: ReadonlyArray<WatchedRange>): WatchedRange[] {
  const normalized = ranges
    .filter(
      (r): r is WatchedRange =>
        Array.isArray(r) &&
        r.length === 2 &&
        Number.isFinite(r[0]) &&
        Number.isFinite(r[1])
    )
    .map(([start, end]): WatchedRange => [Math.max(0, Math.min(start, end)), Math.max(0, Math.max(start, end))])
    .sort((a, b) => a[0] - b[0]);

  if (normalized.length === 0) return [];

  const merged: WatchedRange[] = [[normalized[0][0], normalized[0][1]]];
  for (let i = 1; i < normalized.length; i++) {
    const [start, end] = normalized[i];
    const last = merged[merged.length - 1];
    if (start <= last[1] + 0.5) {
      last[1] = Math.max(last[1], end);
    } else {
      merged.push([start, end]);
    }
  }
  return merged;
}

export function computeWatchedSecondsFromRanges(
  ranges: ReadonlyArray<WatchedRange>,
  durationSeconds?: number
): number {
  const merged = mergeWatchedRanges(ranges);
  const sum = merged.reduce((acc, [start, end]) => acc + Math.max(0, end - start), 0);
  const floored = Math.floor(sum);
  if (typeof durationSeconds === 'number' && Number.isFinite(durationSeconds) && durationSeconds > 0) {
    return Math.min(Math.floor(durationSeconds), floored);
  }
  return floored;
}

/**
 * Ghi nhận 1 nhịp phát video thực tế. Nếu học viên tua nhảy quá `MAX_CONTINUOUS_PLAYBACK_STEP_SECONDS`,
 * không nối khoảng nhảy mà mở đoạn mới từ vị trí vừa tua tới.
 */
export function recordPlaybackStep(params: {
  ranges: WatchedRange[];
  lastTimeSeconds: number | null;
  currentTimeSeconds: number;
}): {
  ranges: WatchedRange[];
  nextLastTimeSeconds: number;
} {
  const current = Math.max(0, Number.isFinite(params.currentTimeSeconds) ? params.currentTimeSeconds : 0);
  const prev = params.lastTimeSeconds;

  if (prev === null || !Number.isFinite(prev)) {
    return {
      ranges: mergeWatchedRanges([...params.ranges, [current, current]]),
      nextLastTimeSeconds: current
    };
  }

  const delta = current - prev;
  if (delta >= 0 && delta <= MAX_CONTINUOUS_PLAYBACK_STEP_SECONDS) {
    return {
      ranges: mergeWatchedRanges([...params.ranges, [prev, current]]),
      nextLastTimeSeconds: current
    };
  }

  return {
    ranges: mergeWatchedRanges([...params.ranges, [current, current]]),
    nextLastTimeSeconds: current
  };
}

function getWatchStorageKey(lessonId: string): string {
  return `nl_lesson_watch_ranges_${lessonId}`;
}

export function loadStoredWatchedRanges(lessonId: string): WatchedRange[] {
  if (!lessonId || typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(getWatchStorageKey(lessonId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return mergeWatchedRanges(parsed as WatchedRange[]);
  } catch {
    return [];
  }
}

export function saveStoredWatchedRanges(lessonId: string, ranges: ReadonlyArray<WatchedRange>): void {
  if (!lessonId || typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(getWatchStorageKey(lessonId), JSON.stringify(mergeWatchedRanges(ranges)));
  } catch {
    // Ignore storage quota errors
  }
}

export interface LessonCompletionStatusBadges {
  videoLabel: string;
  videoPercent: number;
  videoQualified: boolean;
  quizLabel: string;
  quizPassed: boolean;
  isCompleted: boolean;
}

export function getLessonCompletionBadges(
  detail?: Partial<LessonProgressDetail> | null
): LessonCompletionStatusBadges {
  const videoQualified = Boolean(detail?.video_qualified);
  const quizPassed = Boolean(detail?.quiz_passed);
  const rawPercent = Number(detail?.video_progress_percent ?? 0);
  const clampedPercent = Number.isFinite(rawPercent)
    ? Math.max(0, Math.min(100, Math.round(rawPercent)))
    : 0;
  const effectivePercent = videoQualified ? Math.max(VIDEO_COMPLETION_THRESHOLD_PERCENT, clampedPercent) : clampedPercent;

  return {
    videoLabel: videoQualified
      ? `✓ Video ≥ ${VIDEO_COMPLETION_THRESHOLD_PERCENT}%`
      : `Video: ${effectivePercent}%/${VIDEO_COMPLETION_THRESHOLD_PERCENT}%`,
    videoPercent: effectivePercent,
    videoQualified,
    quizLabel: quizPassed ? '✓ Đạt Quiz' : 'Quiz: Chưa đạt',
    quizPassed,
    isCompleted: Boolean(detail?.is_completed || (videoQualified && quizPassed))
  };
}

