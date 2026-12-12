import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import {
  computeWatchedSecondsFromRanges,
  extractYouTubeVideoId,
  isDirectHtml5VideoUrl,
  loadStoredWatchedRanges,
  recordPlaybackStep,
  saveStoredWatchedRanges,
  type WatchedRange
} from '../../utils/lessonCompletionHelpers';

declare global {
  interface Window {
    YT?: {
      Player: new (
        element: HTMLElement | string,
        options: {
          videoId: string;
          width?: string | number;
          height?: string | number;
          playerVars?: Record<string, number | string>;
          events?: {
            onReady?: (event: { target: YouTubePlayerInstance }) => void;
            onStateChange?: (event: { data: number; target: YouTubePlayerInstance }) => void;
          };
        }
      ) => YouTubePlayerInstance;
      PlayerState?: {
        ENDED: number;
        PLAYING: number;
        PAUSED: number;
      };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

interface YouTubePlayerInstance {
  getCurrentTime?: () => number;
  getDuration?: () => number;
  getPlayerState?: () => number;
  seekTo?: (seconds: number, allowSeekAhead?: boolean) => void;
  destroy?: () => void;
}

let ytApiPromise: Promise<void> | null = null;

function loadYouTubeIframeApi(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.resolve();
  }
  if (window.YT?.Player) {
    return Promise.resolve();
  }
  if (ytApiPromise) {
    return ytApiPromise;
  }

  ytApiPromise = new Promise<void>((resolve) => {
    const prevCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevCallback?.();
      resolve();
    };

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://www.youtube.com/iframe_api"]'
    );
    if (!existingScript) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      document.head.appendChild(tag);
    }

    const pollInterval = window.setInterval(() => {
      if (window.YT?.Player) {
        window.clearInterval(pollInterval);
        resolve();
      }
    }, 200);
  });

  return ytApiPromise;
}

export interface LessonVideoPlayerProps {
  lessonId: string;
  title: string;
  videoUrl: string;
  initialTimeSeconds?: number;
  canTrackProgress?: boolean;
  onReportProgress?: (watchedSeconds: number, durationSeconds: number) => void;
  onLiveStatsChange?: (watchedSeconds: number, durationSeconds: number) => void;
}

export const LessonVideoPlayer: React.FC<LessonVideoPlayerProps> = ({
  lessonId,
  title,
  videoUrl,
  initialTimeSeconds = 0,
  canTrackProgress = false,
  onReportProgress,
  onLiveStatsChange
}) => {
  const safeInitialTime =
    typeof initialTimeSeconds === 'number' && Number.isFinite(initialTimeSeconds)
      ? Math.max(0, Math.floor(initialTimeSeconds))
      : 0;
  const hasAppliedInitialSeekRef = useRef<boolean>(false);
  const youtubeId = extractYouTubeVideoId(videoUrl);
  const isDirectVideo = !youtubeId && isDirectHtml5VideoUrl(videoUrl);

  const ytMountRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const rangesRef = useRef<WatchedRange[]>(loadStoredWatchedRanges(lessonId));
  const lastTimeRef = useRef<number | null>(null);
  const durationRef = useRef<number>(0);
  const lastReportedWatchedRef = useRef<number>(-1);
  const lastSyncTimestampRef = useRef<number>(0);
  const onReportRef = useRef(onReportProgress);
  const onLiveRef = useRef(onLiveStatsChange);
  const [ytReadyError, setYtReadyError] = useState<boolean>(false);

  onReportRef.current = onReportProgress;
  onLiveRef.current = onLiveStatsChange;

  useEffect(() => {
    rangesRef.current = loadStoredWatchedRanges(lessonId);
    lastTimeRef.current = null;
    durationRef.current = 0;
    lastReportedWatchedRef.current = -1;
    lastSyncTimestampRef.current = 0;
    hasAppliedInitialSeekRef.current = false;
    setYtReadyError(false);
  }, [lessonId]);

  const flushReport = (force: boolean) => {
    if (!canTrackProgress) return;
    const duration = Math.floor(durationRef.current);
    if (duration <= 0) return;

    const watched = computeWatchedSecondsFromRanges(rangesRef.current, duration);
    onLiveRef.current?.(watched, duration);

    const nowMs = Date.now();
    const shouldSend =
      force
        ? watched !== lastReportedWatchedRef.current
        : watched > lastReportedWatchedRef.current && nowMs - lastSyncTimestampRef.current >= 10000;

    if (shouldSend) {
      lastReportedWatchedRef.current = watched;
      lastSyncTimestampRef.current = nowMs;
      onReportRef.current?.(watched, duration);
    }
  };

  const handleStep = (currentTime: number, duration: number) => {
    if (!Number.isFinite(duration) || duration <= 0) return;
    durationRef.current = duration;

    const next = recordPlaybackStep({
      ranges: rangesRef.current,
      lastTimeSeconds: lastTimeRef.current,
      currentTimeSeconds: currentTime
    });
    rangesRef.current = next.ranges;
    lastTimeRef.current = next.nextLastTimeSeconds;
    saveStoredWatchedRanges(lessonId, rangesRef.current);

    const watched = computeWatchedSecondsFromRanges(rangesRef.current, duration);
    onLiveRef.current?.(watched, Math.floor(duration));
    flushReport(false);
  };

  // YouTube Player API setup & 1-second playback polling
  useEffect(() => {
    if (!youtubeId || typeof window === 'undefined') return;

    let cancelled = false;
    let player: YouTubePlayerInstance | null = null;
    let tickTimer: number | null = null;

    const stopTick = () => {
      if (tickTimer !== null) {
        window.clearInterval(tickTimer);
        tickTimer = null;
      }
    };

    const startTick = () => {
      stopTick();
      tickTimer = window.setInterval(() => {
        if (!player || cancelled) return;
        const state = player.getPlayerState?.();
        const playingState = window.YT?.PlayerState?.PLAYING ?? 1;
        if (state !== playingState) return;
        const currentTime = player.getCurrentTime?.() ?? 0;
        const duration = player.getDuration?.() ?? 0;
        handleStep(currentTime, duration);
      }, 1000);
    };

    loadYouTubeIframeApi()
      .then(() => {
        if (cancelled || !ytMountRef.current || !window.YT?.Player) return;

        ytMountRef.current.innerHTML = '';
        const targetEl = document.createElement('div');
        targetEl.style.width = '100%';
        targetEl.style.height = '100%';
        ytMountRef.current.appendChild(targetEl);

        player = new window.YT.Player(targetEl, {
          videoId: youtubeId,
          width: '100%',
          height: '100%',
          playerVars: {
            rel: 0,
            modestbranding: 1,
            playsinline: 1,
            ...(safeInitialTime > 0 ? { start: safeInitialTime } : {})
          },
          events: {
            onReady: (event) => {
              if (safeInitialTime > 0) {
                event.target.seekTo?.(safeInitialTime, true);
              }
              const dur = event.target.getDuration?.() ?? 0;
              if (dur > 0) {
                durationRef.current = dur;
                const watched = computeWatchedSecondsFromRanges(rangesRef.current, dur);
                onLiveRef.current?.(watched, Math.floor(dur));
              }
            },
            onStateChange: (event) => {
              const playingState = window.YT?.PlayerState?.PLAYING ?? 1;
              const endedState = window.YT?.PlayerState?.ENDED ?? 0;
              const pausedState = window.YT?.PlayerState?.PAUSED ?? 2;

              if (event.data === playingState) {
                const dur = event.target.getDuration?.() ?? 0;
                const cur = event.target.getCurrentTime?.() ?? 0;
                if (dur > 0) {
                  durationRef.current = dur;
                  lastTimeRef.current = cur;
                }
                startTick();
              } else {
                stopTick();
                const dur = event.target.getDuration?.() ?? durationRef.current;
                const cur = event.target.getCurrentTime?.() ?? 0;
                if (dur > 0) {
                  handleStep(event.data === endedState ? dur : cur, dur);
                }
                if (event.data === pausedState || event.data === endedState) {
                  lastTimeRef.current = null;
                  flushReport(true);
                }
              }
            }
          }
        });
      })
      .catch(() => {
        if (!cancelled) {
          setYtReadyError(true);
        }
      });

    return () => {
      cancelled = true;
      stopTick();
      flushReport(true);
      try {
        player?.destroy?.();
      } catch {
        // Ignore YT cleanup errors
      }
    };
  }, [youtubeId, lessonId, canTrackProgress]);

  // Flush final progress on unmount for HTML5 video
  useEffect(() => {
    if (!isDirectVideo) return;
    return () => {
      flushReport(true);
    };
  }, [isDirectVideo, lessonId, canTrackProgress]);

  if (youtubeId && !ytReadyError) {
    return (
      <div
        style={{
          position: 'relative',
          paddingBottom: '56.25%',
          height: 0,
          overflow: 'hidden',
          borderRadius: '10px',
          background: '#000'
        }}
      >
        <div
          ref={ytMountRef}
          aria-label={title}
          style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }}
        />
      </div>
    );
  }

  if (youtubeId && ytReadyError) {
    return (
      <div
        style={{
          position: 'relative',
          paddingBottom: '56.25%',
          height: 0,
          overflow: 'hidden',
          borderRadius: '10px',
          background: '#000'
        }}
      >
        <iframe
          src={`https://www.youtube.com/embed/${youtubeId}${safeInitialTime > 0 ? `?start=${safeInitialTime}` : ''}`}
          title={title}
          style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', border: 0 }}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      </div>
    );
  }

  if (isDirectVideo) {
    return (
      <div style={{ borderRadius: '10px', overflow: 'hidden', background: '#000' }}>
        <video
          ref={videoRef}
          src={videoUrl}
          controls
          style={{ width: '100%', maxHeight: '480px', display: 'block' }}
          onLoadedMetadata={(e) => {
            if (safeInitialTime > 0 && !hasAppliedInitialSeekRef.current) {
              e.currentTarget.currentTime = safeInitialTime;
              hasAppliedInitialSeekRef.current = true;
            }
            const dur = e.currentTarget.duration;
            if (Number.isFinite(dur) && dur > 0) {
              durationRef.current = dur;
              const watched = computeWatchedSecondsFromRanges(rangesRef.current, dur);
              onLiveRef.current?.(watched, Math.floor(dur));
            }
          }}
          onTimeUpdate={(e) => {
            const el = e.currentTarget;
            if (!el.paused) {
              handleStep(el.currentTime, el.duration);
            }
          }}
          onPause={() => {
            lastTimeRef.current = null;
            flushReport(true);
          }}
          onEnded={(e) => {
            const dur = e.currentTarget.duration;
            if (Number.isFinite(dur) && dur > 0) {
              handleStep(dur, dur);
            }
            lastTimeRef.current = null;
            flushReport(true);
          }}
        />
      </div>
    );
  }

  return (
    <div style={{ textAlign: 'center', padding: '30px' }}>
      <p style={{ color: '#64748b', fontSize: '13.5px', marginBottom: '14px' }}>
        Định dạng liên kết ngoài không hỗ trợ trình phát nhúng trực tiếp để tự đo % thời lượng video.
      </p>
      <a
        href={videoUrl}
        target="_blank"
        rel="noopener noreferrer"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '8px',
          padding: '10px 20px',
          background: 'var(--primary)',
          color: '#fff',
          borderRadius: '6px',
          textDecoration: 'none',
          fontWeight: 600
        }}
      >
        <ExternalLink size={18} /> Mở tệp / Bài học ở cửa sổ mới
      </a>
    </div>
  );
};

