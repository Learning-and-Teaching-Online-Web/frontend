import React, { useState } from 'react';
import { Award, CheckCircle2, Plus, Sparkles, XCircle } from 'lucide-react';
import { toast } from 'react-toastify';
import type { EnrolledCourse, QuizAttempt } from '../../../data/mockStudentData';
import {
  GenerateQuizModal,
  type GenerateQuizFormData
} from '../GenerateQuizModal';
import {
  QuizExamView,
  type QuizAnswersMap,
  type SubmitQuizAnswerPayload
} from '../QuizExamView';
import {
  quizApi,
  buildEnrichedSubmitResult,
  type EnrichedSubmitQuizResult,
  type GeneratedQuizData
} from '../../../services/quizApi';
import '../../../styles/student/QuizzesTab.css';

export interface QuizzesTabProps {
  quizAttempts: QuizAttempt[];
  handleSimulateQuiz: (quizTitle: string, courseTitle: string) => void;
  formatDate: (isoString: string) => string;
  isLoading?: boolean;
  enrolledCourses?: EnrolledCourse[];
  onGenerateQuiz?: (data: GenerateQuizFormData) => Promise<void> | void;
  onRefreshAttempts?: () => Promise<void> | void;
}

export interface QuizGenerateButtonState {
  isDisabled: boolean;
  showSpinner: boolean;
  label: string;
}

interface AxiosErrorLike {
  response?: {
    data?: {
      error?: string;
    };
  };
  message?: string;
}

function extractApiErrorMessage(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null) {
    const candidate = err as AxiosErrorLike;
    if (candidate.response?.data?.error) {
      return candidate.response.data.error;
    }
    if (candidate.message) {
      return candidate.message;
    }
  }
  return fallback;
}

/**
 * Xác định trạng thái nút sinh đề AI dựa trên cờ isLoading [FE-D08].
 */
export function getQuizGenerateButtonState(isLoading: boolean): QuizGenerateButtonState {
  if (isLoading) {
    return {
      isDisabled: true,
      showSpinner: true,
      label: 'Đang sinh đề AI...'
    };
  }

  return {
    isDisabled: false,
    showSpinner: false,
    label: 'Tạo đề thi AI'
  };
}

export const QuizzesTab: React.FC<QuizzesTabProps> = ({
  quizAttempts,
  handleSimulateQuiz,
  formatDate,
  isLoading = false,
  enrolledCourses = [],
  onGenerateQuiz,
  onRefreshAttempts
}) => {
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [internalLoading, setInternalLoading] = useState<boolean>(false);
  const [activeQuiz, setActiveQuiz] = useState<GeneratedQuizData | null>(null);
  const [isSubmittingExam, setIsSubmittingExam] = useState<boolean>(false);
  const [submitResult, setSubmitResult] = useState<EnrichedSubmitQuizResult | null>(null);

  const effectiveLoading = Boolean(isLoading || internalLoading);
  const buttonState = getQuizGenerateButtonState(effectiveLoading);

  const handleOpenModal = (): void => {
    if (effectiveLoading) return;
    setIsModalOpen(true);
  };

  const handleModalGenerate = async (data: GenerateQuizFormData): Promise<void> => {
    if (onGenerateQuiz) {
      setInternalLoading(true);
      try {
        await onGenerateQuiz(data);
        setIsModalOpen(false);
      } finally {
        setInternalLoading(false);
      }
      return;
    }

    const courseId = data.courseId || enrolledCourses[0]?.course_id;
    if (!courseId) {
      toast.error('Bạn cần đăng ký ít nhất 1 khóa học để tạo và lưu đề thi AI.');
      return;
    }

    const selectedCourse = enrolledCourses.find((c) => c.course_id === courseId);
    setInternalLoading(true);
    try {
      const response = await quizApi.generateQuiz({
        courseId,
        topic: data.topic,
        difficulty: data.difficulty,
        numQuestions: data.numQuestions,
        courseTitle: selectedCourse?.title
      });

      if (response.success && response.data) {
        setSubmitResult(null);
        setActiveQuiz(response.data);
        setIsModalOpen(false);
        toast.success(`Đã tạo đề thi "${response.data.title}" thành công!`);
      } else {
        toast.error(response.error || 'Không thể sinh đề thi AI lúc này.');
      }
    } catch (err: unknown) {
      toast.error(extractApiErrorMessage(err, 'Đã xảy ra lỗi khi sinh đề thi AI.'));
    } finally {
      setInternalLoading(false);
    }
  };

  const handleExamSubmit = async (
    answersPayload: SubmitQuizAnswerPayload[],
    _answersMap: QuizAnswersMap,
    durationSeconds: number
  ): Promise<void> => {
    if (!activeQuiz) return;

    setIsSubmittingExam(true);
    try {
      const response = await quizApi.submitQuiz(activeQuiz.quiz_id, {
        answers: answersPayload,
        durationSeconds
      });

      if (response.success && response.data) {
        const enriched = buildEnrichedSubmitResult(response.data, activeQuiz);
        setSubmitResult(enriched);
        setActiveQuiz(null);
        toast.success(
          `Nộp bài thành công! Điểm số: ${enriched.score}/${enriched.total_points}`
        );
        await onRefreshAttempts?.();
      } else {
        toast.error(response.error || 'Không thể nộp bài kiểm tra.');
      }
    } catch (err: unknown) {
      toast.error(extractApiErrorMessage(err, 'Lỗi hệ thống khi nộp bài kiểm tra.'));
    } finally {
      setIsSubmittingExam(false);
    }
  };

  if (activeQuiz) {
    return (
      <QuizExamView
        quiz={activeQuiz}
        isSubmitting={isSubmittingExam}
        onSubmit={handleExamSubmit}
        onExit={() => setActiveQuiz(null)}
      />
    );
  }

  return (
    <div>
      <div className="content-header">
        <h2>Kết quả bài trắc nghiệm</h2>
        <span style={{ fontSize: '14px', color: 'var(--text-muted)' }}>Lưu trữ kết quả đánh giá năng lực của học viên</span>
      </div>

      {/* Latest Exam Result Summary & Explanations [FE-D10] */}
      {submitResult && (
        <div className="quiz-result-summary-card" data-testid="quiz-submit-result">
          <div className="quiz-result-header">
            <div>
              <h3 style={{ margin: '0 0 4px 0', fontSize: '17px', color: 'var(--text-dark)' }}>
                Kết quả: {submitResult.quizTitle}
              </h3>
              <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                Số câu đúng: <strong>{submitResult.correct_count}/{submitResult.total_questions}</strong>
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <span style={{ fontSize: '20px', fontWeight: 700, color: submitResult.is_passed ? '#16a34a' : '#dc2626' }}>
                {submitResult.score} / {submitResult.total_points}
              </span>
              <span className={submitResult.is_passed ? 'badge-pass' : 'badge-fail'}>
                {submitResult.is_passed ? 'Đạt' : 'Không đạt'}
              </span>
              <button
                type="button"
                className="quiz-nav-btn"
                style={{ padding: '6px 12px', fontSize: '12px' }}
                onClick={() => setSubmitResult(null)}
              >
                Đóng
              </button>
            </div>
          </div>

          <div>
            {submitResult.enrichedDetails.map((detail, idx) => (
              <div key={detail.question_id} className="quiz-result-item">
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600, color: 'var(--text-dark)' }}>
                  {detail.is_correct ? (
                    <CheckCircle2 size={16} color="#16a34a" />
                  ) : (
                    <XCircle size={16} color="#dc2626" />
                  )}
                  <span>{`Câu ${idx + 1}: ${detail.question_text}`}</span>
                </div>
                <div style={{ marginTop: '6px', fontSize: '13px', color: '#334155' }}>
                  <span>
                    Bạn chọn: <strong>{detail.selected_option_content || 'Chưa chọn'}</strong>
                  </span>
                  {!detail.is_correct && (
                    <span style={{ marginLeft: '14px', color: '#15803d' }}>
                      Đáp án đúng: <strong>{detail.correct_option_content}</strong>
                    </span>
                  )}
                </div>
                <div className="quiz-result-explanation">
                  <strong>Giải thích:</strong> {detail.explanation}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Table of quiz attempts */}
      <div style={{ overflowX: 'auto' }}>
        <table className="quiz-list-table">
          <thead>
            <tr>
              <th>Tên bài trắc nghiệm</th>
              <th>Khóa học</th>
              <th>Điểm số</th>
              <th>Trạng thái</th>
              <th>Ngày hoàn thành</th>
            </tr>
          </thead>
          <tbody>
            {quizAttempts.map(attempt => (
              <tr key={attempt.attempt_id}>
                <td style={{ fontWeight: 600, color: 'var(--text-dark)' }}>{attempt.quizTitle}</td>
                <td>{attempt.courseTitle}</td>
                <td style={{ fontWeight: 700 }}>{attempt.score} / {attempt.totalPoints}</td>
                <td>
                  <span className={attempt.isPassed ? 'badge-pass' : 'badge-fail'}>
                    {attempt.isPassed ? 'Đạt' : 'Không đạt'}
                  </span>
                </td>
                <td>{formatDate(attempt.completedAt)}</td>
              </tr>
            ))}
            {quizAttempts.length === 0 && (
              <tr>
                <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>Chưa thực hiện bài kiểm tra nào.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Action area: AI Quiz Generator [FE-D08] */}
      <div className="ai-quiz-generator-card" data-testid="ai-quiz-section">
        <div style={{ flex: '1 1 280px' }}>
          <h3 style={{ fontSize: '16px', color: 'var(--text-dark)', margin: '0 0 6px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Sparkles size={18} style={{ color: '#6366f1' }} />
            Sinh đề thi trắc nghiệm bằng AI (Gemini)
          </h3>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: 0 }}>
            Tạo nhanh bộ câu hỏi ôn luyện theo chủ đề, độ khó và số lượng câu hỏi tùy chọn.
          </p>
        </div>

        <button
          type="button"
          className="btn-generate-quiz-ai"
          data-testid="btn-generate-quiz-ai"
          disabled={buttonState.isDisabled}
          aria-busy={effectiveLoading}
          onClick={handleOpenModal}
        >
          {buttonState.showSpinner ? (
            <span
              className="quiz-spinner"
              data-testid="quiz-loading-spinner"
              role="status"
              aria-label="Đang tải đề thi AI"
            />
          ) : (
            <Sparkles size={16} />
          )}
          <span>{buttonState.label}</span>
        </button>
      </div>

      {/* Action area: Simulate taking a new quiz */}
      <div style={{ marginTop: '20px', padding: '24px', backgroundColor: 'var(--bg-light)', borderRadius: 'var(--radius)', border: '1px solid var(--border)' }}>
        <h3 style={{ fontSize: '16px', color: 'var(--text-dark)', marginBottom: '8px' }}>
          <Award size={18} style={{ verticalAlign: 'middle', marginRight: '8px', color: 'var(--primary)' }} />
          Kiểm tra thử nghiệm năng lực (Mock Exam)
        </h3>
        <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '16px' }}>
          Nhấp vào bên dưới để làm thử một bài trắc nghiệm nhanh ngẫu nhiên. Hệ thống sẽ tự động chấm điểm và ghi nhận vào lịch sử học tập của bạn.
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
          <button 
            className="btn-meeting-link"
            onClick={() => handleSimulateQuiz("Đánh giá nâng cao Woo Commerce", "Building Modern E-Commerce Sites with WooCommerce")}
          >
            <Plus size={16} /> Làm trắc nghiệm WooCommerce
          </button>
          <button 
            className="btn-meeting-link"
            onClick={() => handleSimulateQuiz("Kiểm tra bố cục trang và LearnPress", "Create An LMS Website With LearnPress")}
          >
            <Plus size={16} /> Làm trắc nghiệm LearnPress
          </button>
        </div>
      </div>

      <GenerateQuizModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onGenerate={handleModalGenerate}
        courses={enrolledCourses}
        isLoading={effectiveLoading}
      />
    </div>
  );
};
