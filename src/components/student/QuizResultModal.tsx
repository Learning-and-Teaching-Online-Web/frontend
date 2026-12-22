import React from 'react';
import { Bot, CheckCircle2, Clock, ExternalLink, Trophy, Video, X, XCircle } from 'lucide-react';

export interface QuizResultOptionItem {
  option_id: string;
  content: string;
  is_correct: boolean;
  order_index?: number;
}

export interface QuizResultQuestionItem {
  question_id: string;
  question_text: string;
  explanation?: string | null;
  source_lesson_id?: string | null;
  source_lesson_title?: string | null;
  source_lesson_order_index?: number | null;
  source_timestamp_seconds?: number | null;
  selected_option_id: string | null;
  correct_option_id: string | null;
  selected_option_content?: string | null;
  correct_option_content?: string | null;
  is_correct: boolean;
  options?: QuizResultOptionItem[];
}

export interface QuizResultData {
  attempt_id?: string;
  quiz_id?: string;
  course_id?: string;
  quiz_title: string;
  course_title?: string;
  score: number;
  total_points: number;
  correct_count?: number;
  total_questions?: number;
  passing_score?: number;
  is_passed: boolean;
  duration_seconds?: number | null;
  completed_at?: string | null;
  questions: QuizResultQuestionItem[];
}

export function formatVideoTimestamp(seconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safeSeconds / 3600);
  const mins = Math.floor((safeSeconds % 3600) / 60);
  const secs = safeSeconds % 60;
  const formatted =
    hrs > 0
      ? `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
      : `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  return `${formatted} (giây thứ ${safeSeconds})`;
}

export interface JumpToVideoSourceParams {
  courseId: string;
  lessonId: string;
  timestampSeconds?: number;
  result: QuizResultData;
}

export interface QuizResultModalProps {
  isOpen: boolean;
  onClose: () => void;
  result: QuizResultData | null;
  isLoading?: boolean;
  onJumpToVideo?: (params: JumpToVideoSourceParams) => void;
}

function resolveOptionContent(
  optionId: string | null,
  explicitContent: string | null | undefined,
  options: QuizResultOptionItem[] | undefined
): string | null {
  if (explicitContent) return explicitContent;
  if (!optionId || !options) return null;
  const found = options.find((opt) => opt.option_id === optionId);
  return found ? found.content : null;
}

export const QuizResultModal: React.FC<QuizResultModalProps> = ({
  isOpen,
  onClose,
  result,
  isLoading = false,
  onJumpToVideo
}) => {
  if (!isOpen) return null;

  const correctCount =
    result?.correct_count ??
    (result ? result.questions.filter((q) => q.is_correct).length : 0);
  const totalQuestions = result?.total_questions ?? result?.questions.length ?? 0;

  return (
    <div
      data-testid="quiz-result-modal"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.78)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
        padding: '20px'
      }}
    >
      <div
        style={{
          backgroundColor: '#1e293b',
          border: '1px solid rgba(255, 255, 255, 0.12)',
          borderRadius: '20px',
          width: '100%',
          maxWidth: '720px',
          maxHeight: '88vh',
          display: 'flex',
          flexDirection: 'column',
          color: '#f8fafc',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.55)',
          overflow: 'hidden'
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            padding: '22px 26px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)'
          }}
        >
          <div>
            <h3
              style={{
                margin: '0 0 6px 0',
                fontSize: '20px',
                fontWeight: 700,
                color: '#f8fafc',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}
            >
              <Trophy size={20} color="#fbbf24" />
              <span>{result ? `Kết quả: ${result.quiz_title}` : 'Chi tiết kết quả bài thi'}</span>
            </h3>
            {result?.course_title && (
              <p style={{ margin: 0, fontSize: '13px', color: '#94a3b8' }}>
                {result.course_title}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            data-testid="btn-close-result-modal"
            style={{
              background: 'rgba(255, 255, 255, 0.06)',
              border: 'none',
              borderRadius: '50%',
              width: '34px',
              height: '34px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#94a3b8',
              cursor: 'pointer'
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div style={{ padding: '22px 26px', overflowY: 'auto', flex: 1 }}>
          {isLoading || !result ? (
            <div style={{ textAlign: 'center', padding: '32px 0', color: '#94a3b8' }}>
              Đang tải chi tiết bài thi...
            </div>
          ) : (
            <>
              {/* Score Summary */}
              <div
                data-testid="quiz-result-score-summary"
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '16px',
                  padding: '18px 20px',
                  borderRadius: '14px',
                  backgroundColor: result.is_passed
                    ? 'rgba(34, 197, 94, 0.12)'
                    : 'rgba(239, 68, 68, 0.12)',
                  border: result.is_passed
                    ? '1px solid rgba(34, 197, 94, 0.35)'
                    : '1px solid rgba(239, 68, 68, 0.35)',
                  marginBottom: '20px'
                }}
              >
                <div>
                  <div style={{ fontSize: '13px', color: '#cbd5e1', marginBottom: '4px' }}>
                    Điểm số của bạn
                  </div>
                  <div
                    style={{
                      fontSize: '28px',
                      fontWeight: 800,
                      color: result.is_passed ? '#4ade80' : '#f87171'
                    }}
                  >
                    {`${result.score} / ${result.total_points}`}
                  </div>
                </div>

                <div style={{ textAlign: 'right' }}>
                  <span
                    style={{
                      display: 'inline-block',
                      padding: '5px 12px',
                      borderRadius: '999px',
                      fontSize: '12px',
                      fontWeight: 700,
                      backgroundColor: result.is_passed ? '#16a34a' : '#dc2626',
                      color: '#ffffff',
                      marginBottom: '6px'
                    }}
                  >
                    {result.is_passed ? 'Đạt' : 'Không đạt'}
                  </span>
                  <div style={{ fontSize: '13px', color: '#cbd5e1' }}>
                    {`Trả lời đúng: ${correctCount}/${totalQuestions} câu`}
                  </div>
                </div>
              </div>

              {/* Questions Breakdown */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {result.questions.map((question, idx) => {
                  const selectedText = resolveOptionContent(
                    question.selected_option_id,
                    question.selected_option_content,
                    question.options
                  );
                  const correctText = resolveOptionContent(
                    question.correct_option_id,
                    question.correct_option_content,
                    question.options
                  );

                  return (
                    <div
                      key={question.question_id}
                      data-testid={`result-question-${idx + 1}`}
                      style={{
                        padding: '16px 18px',
                        borderRadius: '14px',
                        backgroundColor: 'rgba(15, 23, 42, 0.55)',
                        border: question.is_correct
                          ? '1px solid rgba(34, 197, 94, 0.35)'
                          : '1px solid rgba(239, 68, 68, 0.35)'
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '10px',
                          marginBottom: '10px'
                        }}
                      >
                        {question.is_correct ? (
                          <span
                            className="quiz-result-icon-correct"
                            data-testid="result-icon-check"
                            aria-label="Câu làm đúng"
                            style={{
                              color: '#22c55e',
                              display: 'inline-flex',
                              alignItems: 'center',
                              flexShrink: 0,
                              marginTop: '2px'
                            }}
                          >
                            <CheckCircle2 size={20} color="#22c55e" />
                          </span>
                        ) : (
                          <span
                            className="quiz-result-icon-wrong"
                            data-testid="result-icon-x"
                            aria-label="Câu làm sai"
                            style={{
                              color: '#ef4444',
                              display: 'inline-flex',
                              alignItems: 'center',
                              flexShrink: 0,
                              marginTop: '2px'
                            }}
                          >
                            <XCircle size={20} color="#ef4444" />
                          </span>
                        )}

                        <div style={{ fontWeight: 600, fontSize: '15px', lineHeight: 1.5, color: '#f8fafc' }}>
                          {`Câu ${idx + 1}: ${question.question_text}`}
                        </div>
                      </div>

                      <div style={{ paddingLeft: '30px', fontSize: '13px', color: '#cbd5e1' }}>
                        <div style={{ marginBottom: '4px' }}>
                          <span>Đáp án bạn chọn: </span>
                          <strong style={{ color: question.is_correct ? '#4ade80' : '#fca5a5' }}>
                            {selectedText || 'Chưa chọn'}
                          </strong>
                        </div>

                        {correctText && (
                          <div style={{ marginBottom: '8px' }}>
                            <span>Đáp án đúng: </span>
                            <strong style={{ color: '#4ade80' }}>{correctText}</strong>
                          </div>
                        )}

                        {(question.source_lesson_title ||
                          question.source_lesson_id ||
                          typeof question.source_timestamp_seconds === 'number') && (
                          <div
                            data-testid="video-source-citation"
                            style={{
                              marginTop: '8px',
                              padding: '10px 12px',
                              borderRadius: '10px',
                              backgroundColor: 'rgba(14, 165, 233, 0.12)',
                              border: '1px solid rgba(56, 189, 248, 0.35)',
                              display: 'flex',
                              flexWrap: 'wrap',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '8px'
                            }}
                          >
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                              <div
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '6px',
                                  fontSize: '12px',
                                  fontWeight: 700,
                                  color: '#7dd3fc'
                                }}
                              >
                                <Video size={14} color="#7dd3fc" />
                                <span>
                                  {question.source_lesson_title
                                    ? `${
                                        typeof question.source_lesson_order_index === 'number' &&
                                        !/^\s*bài\s+\d+/i.test(question.source_lesson_title)
                                          ? `Bài ${question.source_lesson_order_index}: `
                                          : ''
                                      }${question.source_lesson_title}`
                                    : 'Nguồn bài giảng video'}
                                </span>
                              </div>
                              {typeof question.source_timestamp_seconds === 'number' && (
                                <div
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '5px',
                                    fontSize: '12px',
                                    color: '#bae6fd'
                                  }}
                                >
                                  <Clock size={12} color="#bae6fd" />
                                  <span>{`Xuất hiện tại ${formatVideoTimestamp(question.source_timestamp_seconds)}`}</span>
                                </div>
                              )}
                            </div>

                            {result.course_id && question.source_lesson_id && (
                              <a
                                data-testid="btn-jump-to-video-timestamp"
                                href={`/courses/${result.course_id}?lessonId=${question.source_lesson_id}${
                                  typeof question.source_timestamp_seconds === 'number'
                                    ? `&t=${question.source_timestamp_seconds}`
                                    : ''
                                }`}
                                onClick={(e) => {
                                  if (onJumpToVideo && result.course_id && question.source_lesson_id) {
                                    e.preventDefault();
                                    onJumpToVideo({
                                      courseId: result.course_id,
                                      lessonId: question.source_lesson_id,
                                      timestampSeconds:
                                        typeof question.source_timestamp_seconds === 'number'
                                          ? question.source_timestamp_seconds
                                          : undefined,
                                      result
                                    });
                                  }
                                }}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '5px',
                                  padding: '5px 10px',
                                  borderRadius: '8px',
                                  backgroundColor: 'rgba(56, 189, 248, 0.2)',
                                  border: '1px solid rgba(125, 211, 252, 0.45)',
                                  color: '#e0f2fe',
                                  fontSize: '12px',
                                  fontWeight: 600,
                                  textDecoration: 'none'
                                }}
                              >
                                <span>Xem lại đoạn này</span>
                                <ExternalLink size={12} />
                              </a>
                            )}
                          </div>
                        )}

                        {question.explanation && (
                          <div
                            data-testid="ai-explanation-block"
                            style={{
                              marginTop: '10px',
                              padding: '12px 14px',
                              borderRadius: '10px',
                              backgroundColor: 'rgba(99, 102, 241, 0.14)',
                              border: '1px solid rgba(129, 140, 248, 0.35)'
                            }}
                          >
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px',
                                fontSize: '12px',
                                fontWeight: 700,
                                color: '#a5b4fc',
                                marginBottom: '4px'
                              }}
                            >
                              <Bot size={15} color="#a5b4fc" />
                              <span>Lời giải thích của AI</span>
                            </div>
                            <p style={{ margin: 0, fontSize: '13px', lineHeight: 1.55, color: '#e2e8f0' }}>
                              {question.explanation}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '16px 26px',
            borderTop: '1px solid rgba(255, 255, 255, 0.08)',
            display: 'flex',
            justifyContent: 'flex-end'
          }}
        >
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: '10px 22px',
              borderRadius: '10px',
              border: 'none',
              background: 'linear-gradient(135deg, #6366f1, #4f46e5)',
              color: '#ffffff',
              fontSize: '14px',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            Đóng kết quả
          </button>
        </div>
      </div>
    </div>
  );
};

export default QuizResultModal;

