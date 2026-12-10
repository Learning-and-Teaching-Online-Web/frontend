import { describe, expect, it } from 'vitest';
import {
  computeWatchedSecondsFromRanges,
  extractYouTubeVideoId,
  getLessonCompletionBadges,
  isDirectHtml5VideoUrl,
  mergeWatchedRanges,
  recordPlaybackStep,
  type WatchedRange
} from '../lessonCompletionHelpers';

describe('lessonCompletionHelpers', () => {
  it('trích xuất chính xác videoId từ các dạng link YouTube kể cả link playlist', () => {
    expect(extractYouTubeVideoId('https://www.youtube.com/watch?v=70j3UJO-_uY')).toBe('70j3UJO-_uY');
    expect(
      extractYouTubeVideoId(
        'https://www.youtube.com/watch?v=0W060mNbi40&list=PLux-_phi0Rz0Hq9fDP4TlOulBl8APKp79&index=10'
      )
    ).toBe('0W060mNbi40');
    expect(extractYouTubeVideoId('https://youtu.be/gmCj3WngKnE?t=15')).toBe('gmCj3WngKnE');
    expect(extractYouTubeVideoId('https://example.com/file.mp4')).toBeNull();
  });

  it('nhận diện link video trực tiếp HTML5 (.mp4/.webm)', () => {
    expect(isDirectHtml5VideoUrl('https://cdn.example.com/lesson1.mp4?token=abc')).toBe(true);
    expect(isDirectHtml5VideoUrl('https://cdn.example.com/lesson1.webm')).toBe(true);
    expect(isDirectHtml5VideoUrl('https://www.youtube.com/watch?v=gmCj3WngKnE')).toBe(false);
  });

  it('recordPlaybackStep cộng thời gian xem liên tục và chống tua nhảy cóc', () => {
    let ranges: WatchedRange[] = [];
    let lastTime: number | null = null;

    // Xem liên tục 0s -> 10s
    for (let t = 0; t <= 10; t += 1) {
      const step = recordPlaybackStep({ ranges, lastTimeSeconds: lastTime, currentTimeSeconds: t });
      ranges = step.ranges;
      lastTime = step.nextLastTimeSeconds;
    }
    expect(computeWatchedSecondsFromRanges(ranges, 100)).toBe(10);

    // Tua thẳng từ 10s tới 85s -> không tính 75s bị tua qua
    const jumpStep = recordPlaybackStep({ ranges, lastTimeSeconds: lastTime, currentTimeSeconds: 85 });
    ranges = jumpStep.ranges;
    lastTime = jumpStep.nextLastTimeSeconds;

    // Xem tiếp từ 85s -> 90s
    for (let t = 86; t <= 90; t += 1) {
      const step = recordPlaybackStep({ ranges, lastTimeSeconds: lastTime, currentTimeSeconds: t });
      ranges = step.ranges;
      lastTime = step.nextLastTimeSeconds;
    }
    expect(mergeWatchedRanges(ranges)).toEqual([
      [0, 10],
      [85, 90]
    ]);
    expect(computeWatchedSecondsFromRanges(ranges, 100)).toBe(15);
  });

  it('getLessonCompletionBadges hiển thị đúng trạng thái Video 80% & Quiz', () => {
    expect(getLessonCompletionBadges(null)).toEqual({
      videoLabel: 'Video: 0%/80%',
      videoPercent: 0,
      videoQualified: false,
      quizLabel: 'Quiz: Chưa đạt',
      quizPassed: false,
      isCompleted: false
    });

    // Bản ghi legacy đã migrate: video >= 80% nhưng chưa làm quiz
    expect(
      getLessonCompletionBadges({
        lesson_id: 'l1',
        video_progress_percent: 80,
        video_qualified: true,
        quiz_passed: false,
        is_completed: false
      })
    ).toEqual({
      videoLabel: '✓ Video ≥ 80%',
      videoPercent: 80,
      videoQualified: true,
      quizLabel: 'Quiz: Chưa đạt',
      quizPassed: false,
      isCompleted: false
    });

    // Đủ cả 2 điều kiện
    expect(
      getLessonCompletionBadges({
        lesson_id: 'l1',
        video_progress_percent: 92.4,
        video_qualified: true,
        quiz_passed: true,
        is_completed: true
      })
    ).toEqual({
      videoLabel: '✓ Video ≥ 80%',
      videoPercent: 92,
      videoQualified: true,
      quizLabel: '✓ Đạt Quiz',
      quizPassed: true,
      isCompleted: true
    });
  });
});

