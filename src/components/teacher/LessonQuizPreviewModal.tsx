import React from 'react';
import { CheckCircle2, RefreshCw, Target, X } from 'lucide-react';
import type { SharedLessonQuizDetail } from '../../services/quizApi';

export interface LessonQuizPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  lessonTitle?: string;
  quiz: SharedLessonQuizDetail | null;
  isLoading?: boolean;
  isRegenerating?: boolean;
  onRegenerate?: () => void;
}

export const LessonQuizPreviewModal: React.FC<LessonQuizPreviewModalProps> = ({
  isOpen,
  onClose,
  lessonTitle,
  quiz,
  isLoading = false,
  isRegenerating = false,
  onRegenerate
}) => {
  if (!isOpen) return null;

  return (
    <div className="modal-overlay" style={{ zIndex: 1200 }}>
      <div
        className="modal-card"
        style={{
          maxWidth: '780px',
          width: '95%',
          padding: '22px',
          maxHeight: '88vh',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px'
        }}
      >
        <div
          className="modal-header"
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <Target size={18} style={{ color: '#6d28d9' }} />
              <h3 style={{ margin: 0, fontSize: '17px', color: '#1e293b' }}>
                {quiz?.title || 'Quiz chung của bài giảng'}
              </h3>
            </div>
            {lessonTitle && (
              <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#64748b' }}>
                Bài giảng: <strong>{lessonTitle}</strong>
                {quiz && (
                  <>
                    {' '}• {quiz.questions.length} câu hỏi • Điểm đạt:{' '}
                    <strong>{quiz.passing_score ?? 5}/10</strong>
                  </>
                )}
              </p>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {onRegenerate && (
              <button
                type="button"
                disabled={isRegenerating || isLoading}
                onClick={onRegenerate}
                style={{
                  border: '1px solid #ddd6fe',
                  background: '#faf5ff',
                  color: '#6d28d9',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  padding: '6px 12px',
                  borderRadius: '8px',
                  cursor: isRegenerating || isLoading ? 'wait' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px'
                }}
              >
                <RefreshCw size={13} />
                {isRegenerating ? 'Đang sinh lại...' : 'Tạo lại Quiz mới'}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng xem Quiz"
              style={{
                border: 'none',
                background: '#f1f5f9',
                borderRadius: '8px',
                padding: '6px',
                cursor: 'pointer',
                color: '#475569'
              }}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div style={{ overflowY: 'auto', paddingRight: '4px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {isLoading ? (
            <div style={{ padding: '40px 16px', textAlign: 'center', color: '#64748b', fontSize: '14px' }}>
              Đang tải đề Quiz chung của bài giảng...
            </div>
          ) : !quiz || !Array.isArray(quiz.questions) || quiz.questions.length === 0 ? (
            <div style={{ padding: '32px 16px', textAlign: 'center', color: '#64748b', fontSize: '14px' }}>
              Chưa có câu hỏi nào trong đề Quiz này.
            </div>
          ) : (
            quiz.questions.map((question, idx) => (
              <div
                key={question.question_id || idx}
                style={{
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '10px',
                  padding: '14px 16px'
                }}
              >
                <div style={{ fontWeight: 600, fontSize: '14px', color: '#0f172a', marginBottom: '10px' }}>
                  Câu {idx + 1}: {question.question_text}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {question.options.map((opt, optIdx) => {
                    const isCorrect = Boolean(opt.is_correct);
                    const letter = String.fromCharCode(65 + optIdx);
                    return (
                      <div
                        key={opt.option_id || optIdx}
                        style={{
                          padding: '8px 12px',
                          borderRadius: '8px',
                          fontSize: '13px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '8px',
                          background: isCorrect ? '#ecfdf5' : '#ffffff',
                          border: isCorrect ? '1px solid #86efac' : '1px solid #e2e8f0',
                          color: isCorrect ? '#065f46' : '#334155',
                          fontWeight: isCorrect ? 600 : 400
                        }}
                      >
                        <span>
                          <strong>{letter}.</strong> {opt.content}
                        </span>
                        {isCorrect && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px', color: '#047857', whiteSpace: 'nowrap' }}>
                            <CheckCircle2 size={14} /> Đáp án đúng
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
                {question.explanation && (
                  <div
                    style={{
                      marginTop: '10px',
                      padding: '8px 10px',
                      borderRadius: '6px',
                      background: '#eef2ff',
                      color: '#3730a3',
                      fontSize: '12.5px',
                      lineHeight: 1.45
                    }}
                  >
                    <strong>Giải thích:</strong> {question.explanation}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

