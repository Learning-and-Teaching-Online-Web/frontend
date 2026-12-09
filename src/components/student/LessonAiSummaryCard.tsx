import React, { useState } from 'react';
import { Sparkles, Target, ChevronDown, ChevronUp, Clock, FileText, Loader2, AlertCircle, X } from 'lucide-react';
import type {
  LessonSummaryDetailData,
  LessonSummaryStatus
} from '../../types/lessonSummary.types';

export interface LessonAiSummaryAccessInput {
  isFree?: boolean;
  isPaid?: boolean;
  isAuthor?: boolean;
  isAdmin?: boolean;
}

export interface LessonSummaryFlagInput {
  summary_status?: LessonSummaryStatus | string;
  has_ai_summary?: boolean;
}

/**
 * Xác định người dùng hiện tại có được phép xem Tóm tắt AI & luyện Quiz theo bài học hay không.
 */
export function canAccessLessonAiContent(input: LessonAiSummaryAccessInput): boolean {
  return Boolean(input.isFree || input.isPaid || input.isAuthor || input.isAdmin);
}

/**
 * Kiểm tra bài học đã có bản tóm tắt AI hoàn chỉnh để hiển thị cho học viên hay chưa.
 */
export function hasLessonReadyAiSummary(lesson: LessonSummaryFlagInput): boolean {
  return Boolean(lesson.has_ai_summary || lesson.summary_status === 'completed');
}

/**
 * Tạo đường dẫn chuyển từ trang khóa học sang tab Luyện tập Quiz với ngữ cảnh bài học đã chọn.
 */
export function buildLessonQuizPracticeRoute(
  courseId: string,
  lessonId: string,
  topic: string
): string {
  const params = new URLSearchParams({
    tab: 'quizzes',
    courseId,
    lessonId,
    topic
  });
  return `/student/dashboard?${params.toString()}`;
}

export interface LessonAiSummaryCardProps {
  lessonTitle?: string;
  summaryDetail?: LessonSummaryDetailData | null;
  summaryStatus?: LessonSummaryStatus | string;
  isLoading?: boolean;
  errorMessage?: string | null;
  onPracticeQuiz?: () => void;
  onClose?: () => void;
  defaultShowTranscript?: boolean;
}

export const LessonAiSummaryCard: React.FC<LessonAiSummaryCardProps> = ({
  lessonTitle,
  summaryDetail,
  summaryStatus,
  isLoading = false,
  errorMessage = null,
  onPracticeQuiz,
  onClose,
  defaultShowTranscript = false
}) => {
  const [showTranscript, setShowTranscript] = useState<boolean>(defaultShowTranscript);

  const effectiveStatus: LessonSummaryStatus =
    summaryDetail?.summary_status ||
    (summaryStatus as LessonSummaryStatus | undefined) ||
    (summaryDetail?.ai_summary ? 'completed' : 'none');

  const summary = summaryDetail?.ai_summary || null;
  const transcript = summaryDetail?.transcript || null;

  return (
    <div
      data-testid="lesson-ai-summary-card"
      style={{
        marginTop: '14px',
        padding: '16px 18px',
        background: 'linear-gradient(135deg, #f8fafc 0%, #eef2ff 100%)',
        border: '1px solid #c7d2fe',
        borderRadius: '12px',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px'
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '10px',
          flexWrap: 'wrap'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Sparkles size={18} style={{ color: '#4f46e5', flexShrink: 0 }} />
          <div>
            <h4 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: '#1e1b4b' }}>
              Tóm tắt buổi học từ AI
            </h4>
            {lessonTitle && (
              <span style={{ fontSize: '12px', color: '#475569' }}>{lessonTitle}</span>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {onPracticeQuiz && summary && (
            <button
              type="button"
              data-testid="btn-practice-lesson-quiz"
              onClick={onPracticeQuiz}
              style={{
                border: 'none',
                background: 'linear-gradient(135deg, #4f46e5, #7c3aed)',
                color: '#fff',
                fontSize: '13px',
                fontWeight: 600,
                padding: '8px 14px',
                borderRadius: '8px',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                boxShadow: '0 4px 12px rgba(79, 70, 229, 0.25)'
              }}
            >
              <Target size={15} />
              Luyện tập Quiz theo nội dung bài học
            </button>
          )}
          {onClose && (
            <button
              type="button"
              data-testid="btn-close-lesson-summary"
              onClick={onClose}
              aria-label="Đóng tóm tắt bài học"
              style={{
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                color: '#334155',
                fontSize: '12.5px',
                fontWeight: 600,
                padding: '7px 12px',
                borderRadius: '8px',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px'
              }}
            >
              <X size={14} />
              Đóng
            </button>
          )}
        </div>
      </div>

      {isLoading && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13.5px', color: '#4338ca', padding: '8px 0' }}>
          <Loader2 size={16} />
          <span>Đang tải tóm tắt buổi học từ AI...</span>
        </div>
      )}

      {!isLoading && errorMessage && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: '#b91c1c', background: '#fef2f2', padding: '10px 12px', borderRadius: '8px', border: '1px solid #fecaca' }}>
          <AlertCircle size={16} />
          <span>{errorMessage}</span>
        </div>
      )}

      {!isLoading && !errorMessage && !summary && effectiveStatus === 'processing' && (
        <div style={{ fontSize: '13px', color: '#1d4ed8', background: '#eff6ff', padding: '10px 12px', borderRadius: '8px', border: '1px solid #bfdbfe' }}>
          ⏳ Gia sư vừa đăng video, AI đang tổng hợp nội dung bài học. Vui lòng quay lại sau ít phút!
        </div>
      )}

      {!isLoading && !errorMessage && !summary && effectiveStatus !== 'processing' && (
        <div style={{ fontSize: '13px', color: '#64748b' }}>
          Bài giảng này chưa có bản tóm tắt AI.
        </div>
      )}

      {!isLoading && summary && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {/* Overview */}
          <div style={{ background: '#ffffff', padding: '12px 14px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
            <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#312e81', marginBottom: '4px', textTransform: 'uppercase' }}>
              Tổng quan bài học
            </div>
            <p style={{ margin: 0, fontSize: '13.5px', lineHeight: 1.6, color: '#1e293b' }}>
              {summary.overview}
            </p>
          </div>

          {/* Key points */}
          {Array.isArray(summary.key_points) && summary.key_points.length > 0 && (
            <div style={{ background: '#ffffff', padding: '12px 14px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#312e81', marginBottom: '6px', textTransform: 'uppercase' }}>
                Kiến thức trọng tâm
              </div>
              <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '13.5px', lineHeight: 1.6, color: '#334155' }}>
                {summary.key_points.map((point, idx) => (
                  <li key={idx} style={{ marginBottom: '4px' }}>{point}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Timestamps */}
          {Array.isArray(summary.timestamps) && summary.timestamps.length > 0 && (
            <div style={{ background: '#ffffff', padding: '12px 14px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#312e81', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px', textTransform: 'uppercase' }}>
                <Clock size={14} /> Mốc nội dung chính
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {summary.timestamps.map((ts, idx) => (
                  <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', fontSize: '13px' }}>
                    <span style={{
                      background: '#eef2ff',
                      color: '#4338ca',
                      fontWeight: 700,
                      padding: '2px 7px',
                      borderRadius: '6px',
                      fontSize: '12px',
                      flexShrink: 0
                    }}>
                      {ts.time}
                    </span>
                    <div>
                      <strong style={{ color: '#0f172a' }}>{ts.title}:</strong>{' '}
                      <span style={{ color: '#475569' }}>{ts.detail}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Keywords */}
          {Array.isArray(summary.keywords) && summary.keywords.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '12px', fontWeight: 600, color: '#475569' }}>Từ khóa:</span>
              {summary.keywords.map((kw, idx) => (
                <span
                  key={idx}
                  style={{
                    fontSize: '12px',
                    background: '#e0e7ff',
                    color: '#3730a3',
                    padding: '2px 9px',
                    borderRadius: '999px',
                    fontWeight: 500
                  }}
                >
                  {`#${kw}`}
                </span>
              ))}
            </div>
          )}

          {/* Transcript Toggle */}
          {transcript && (
            <div style={{ borderTop: '1px solid #c7d2fe', paddingTop: '10px' }}>
              <button
                type="button"
                data-testid="btn-toggle-lesson-transcript"
                onClick={() => setShowTranscript((prev) => !prev)}
                style={{
                  border: '1px solid #c7d2fe',
                  background: '#ffffff',
                  color: '#3730a3',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  padding: '6px 12px',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                <FileText size={14} />
                <span>{showTranscript ? 'Ẩn văn bản bài giảng (Transcript)' : 'Xem văn bản bài giảng (Transcript)'}</span>
                {showTranscript ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>

              {showTranscript && (
                <div
                  data-testid="lesson-transcript-content"
                  style={{
                    marginTop: '8px',
                    padding: '12px',
                    background: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: '8px',
                    maxHeight: '220px',
                    overflowY: 'auto',
                    whiteSpace: 'pre-line',
                    fontSize: '13px',
                    lineHeight: 1.6,
                    color: '#334155'
                  }}
                >
                  {transcript}
                </div>
              )}
            </div>
          )}

          {onClose && (
            <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: '4px' }}>
              <button
                type="button"
                onClick={onClose}
                style={{
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#475569',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  padding: '6px 12px',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px'
                }}
              >
                <ChevronUp size={14} />
                Thu gọn tóm tắt AI
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
