import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Send
} from 'lucide-react';
import '../../styles/student/QuizExamView.css';

export interface ExamQuizOption {
  option_id: string;
  question_id?: string;
  content: string;
  order_index?: number;
}

export interface ExamQuizQuestion {
  question_id: string;
  quiz_id?: string;
  question_text: string;
  points?: number;
  order_index?: number;
  options: ExamQuizOption[];
}

export interface ExamQuizData {
  quiz_id: string;
  course_id?: string;
  title: string;
  description?: string | null;
  time_limit_minutes?: number | null;
  questions: ExamQuizQuestion[];
}

export type QuizAnswersMap = Record<string, string>;

export interface SubmitQuizAnswerPayload {
  question_id: string;
  selected_option_id: string;
}

export interface QuizExamViewProps {
  quiz: ExamQuizData;
  initialAnswers?: QuizAnswersMap;
  answers?: QuizAnswersMap;
  initialQuestionIndex?: number;
  currentQuestionIndex?: number;
  isSubmitting?: boolean;
  onAnswerChange?: (
    nextAnswers: QuizAnswersMap,
    questionId: string,
    optionId: string
  ) => void;
  onQuestionChange?: (nextIndex: number) => void;
  onSubmit?: (
    answersPayload: SubmitQuizAnswerPayload[],
    answersMap: QuizAnswersMap,
    durationSeconds: number
  ) => Promise<void> | void;
  onExit?: () => void;
}

/**
 * Lấy nhãn chữ cái (A, B, C, D...) theo vị trí phương án.
 */
export function getOptionLetter(index: number): string {
  return String.fromCharCode(65 + index);
}

/**
 * Lưu đáp án người dùng chọn vào state answers theo questionKey mà không làm mất các câu khác [FE-D09].
 */
export function selectQuizAnswer(
  currentAnswers: QuizAnswersMap,
  questionKey: string | number,
  optionId: string
): QuizAnswersMap {
  return {
    ...currentAnswers,
    [String(questionKey)]: optionId
  };
}

/**
 * Chuyển sang chỉ số câu hỏi hợp lệ trong phạm vi [0, totalQuestions - 1] [FE-D09].
 */
export function navigateToQuestion(
  targetIndex: number,
  totalQuestions: number
): number {
  if (totalQuestions <= 0) return 0;
  return Math.min(Math.max(0, Math.floor(targetIndex)), totalQuestions - 1);
}

/**
 * Chuyển đổi state answers sang định dạng payload cho API POST /api/quizzes/:id/submit.
 */
export function formatExamAnswersForSubmit(
  quiz: ExamQuizData,
  answers: QuizAnswersMap
): SubmitQuizAnswerPayload[] {
  const payload: SubmitQuizAnswerPayload[] = [];

  for (const question of quiz.questions) {
    const selectedOptionId = answers[question.question_id];
    if (typeof selectedOptionId === 'string' && selectedOptionId.trim() !== '') {
      payload.push({
        question_id: question.question_id,
        selected_option_id: selectedOptionId
      });
    }
  }

  return payload;
}

export const QuizExamView: React.FC<QuizExamViewProps> = ({
  quiz,
  initialAnswers = {},
  answers: controlledAnswers,
  initialQuestionIndex = 0,
  currentQuestionIndex: controlledQuestionIndex,
  isSubmitting = false,
  onAnswerChange,
  onQuestionChange,
  onSubmit,
  onExit
}) => {
  const totalQuestions = quiz.questions.length;
  const [prevQuizId, setPrevQuizId] = useState<string>(quiz.quiz_id);
  const [internalAnswers, setInternalAnswers] = useState<QuizAnswersMap>(initialAnswers);
  const [internalIndex, setInternalIndex] = useState<number>(() =>
    navigateToQuestion(initialQuestionIndex, totalQuestions)
  );
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);

  if (prevQuizId !== quiz.quiz_id) {
    setPrevQuizId(quiz.quiz_id);
    setInternalAnswers(initialAnswers);
    setInternalIndex(navigateToQuestion(initialQuestionIndex, totalQuestions));
    setElapsedSeconds(0);
  }

  useEffect(() => {
    const timer = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [quiz.quiz_id]);

  const effectiveAnswers = controlledAnswers ?? internalAnswers;
  const activeIndex = navigateToQuestion(
    controlledQuestionIndex ?? internalIndex,
    totalQuestions
  );
  const activeQuestion = totalQuestions > 0 ? quiz.questions[activeIndex] : null;
  const selectedOptionId = activeQuestion
    ? effectiveAnswers[activeQuestion.question_id]
    : undefined;

  const answeredCount = quiz.questions.filter((q) => Boolean(effectiveAnswers[q.question_id])).length;

  const handleSelectOption = (questionId: string, optionId: string): void => {
    const nextAnswers = selectQuizAnswer(effectiveAnswers, questionId, optionId);
    if (controlledAnswers === undefined) {
      setInternalAnswers(nextAnswers);
    }
    onAnswerChange?.(nextAnswers, questionId, optionId);
  };

  const handleGoToQuestion = (nextIdx: number): void => {
    const clamped = navigateToQuestion(nextIdx, totalQuestions);
    if (controlledQuestionIndex === undefined) {
      setInternalIndex(clamped);
    }
    onQuestionChange?.(clamped);
  };

  const handleSubmitExam = async (): Promise<void> => {
    if (!onSubmit || isSubmitting) return;
    const payload = formatExamAnswersForSubmit(quiz, effectiveAnswers);
    await onSubmit(payload, effectiveAnswers, elapsedSeconds);
  };

  const formattedTime = `${String(Math.floor(elapsedSeconds / 60)).padStart(2, '0')}:${String(
    elapsedSeconds % 60
  ).padStart(2, '0')}`;

  if (!activeQuestion) {
    return (
      <div className="quiz-exam-container" data-testid="quiz-exam-empty">
        <p style={{ margin: 0, color: '#64748b' }}>Đề thi chưa có câu hỏi nào.</p>
      </div>
    );
  }

  return (
    <div className="quiz-exam-container" data-testid="quiz-exam-view">
      {/* Header */}
      <div className="quiz-exam-header">
        <div>
          {onExit && (
            <button
              type="button"
              onClick={onExit}
              className="quiz-nav-btn"
              style={{ marginBottom: '10px', padding: '6px 12px', fontSize: '13px' }}
            >
              <ArrowLeft size={14} />
              Quay lại
            </button>
          )}
          <h2 className="quiz-exam-title">{quiz.title}</h2>
          <div className="quiz-exam-meta">
            <span>
              Đã chọn: <strong>{answeredCount}</strong>{` / ${totalQuestions} câu`}
            </span>
            {quiz.time_limit_minutes ? (
              <span>{`Giới hạn: ${quiz.time_limit_minutes} phút`}</span>
            ) : null}
          </div>
        </div>

        <div className="quiz-exam-badge" data-testid="quiz-exam-timer">
          <Clock size={15} />
          <span>{formattedTime}</span>
        </div>
      </div>

      {/* Main Content */}
      <div className="quiz-exam-layout">
        <div>
          {/* Active Question Card */}
          <div className="quiz-question-card" data-testid="exam-question-card">
            <span className="quiz-question-number">
              {`Câu ${activeIndex + 1} / ${totalQuestions}`}
            </span>
            <h3 className="quiz-question-text">{activeQuestion.question_text}</h3>

            <div className="quiz-options-list">
              {activeQuestion.options.map((option, optIdx) => {
                const letter = getOptionLetter(optIdx);
                const isSelected = selectedOptionId === option.option_id;
                return (
                  <button
                    key={option.option_id}
                    type="button"
                    data-testid={`exam-option-${letter}`}
                    aria-pressed={isSelected}
                    className={`quiz-option-btn${isSelected ? ' exam-option-selected' : ''}`}
                    onClick={() => handleSelectOption(activeQuestion.question_id, option.option_id)}
                  >
                    <span className="quiz-option-letter">{letter}</span>
                    <span>{option.content}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Navigation Footer */}
          <div className="quiz-exam-nav-footer">
            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                type="button"
                className="quiz-nav-btn"
                data-testid="btn-prev-question"
                disabled={activeIndex === 0}
                onClick={() => handleGoToQuestion(activeIndex - 1)}
              >
                <ChevronLeft size={16} />
                Câu trước
              </button>

              <button
                type="button"
                className="quiz-nav-btn"
                data-testid="btn-next-question"
                disabled={activeIndex >= totalQuestions - 1}
                onClick={() => handleGoToQuestion(activeIndex + 1)}
              >
                Câu tiếp theo
                <ChevronRight size={16} />
              </button>
            </div>

            <button
              type="button"
              className="quiz-submit-btn"
              data-testid="btn-submit-exam"
              disabled={isSubmitting}
              onClick={handleSubmitExam}
            >
              <Send size={15} />
              <span>{isSubmitting ? 'Đang nộp bài...' : 'Nộp bài'}</span>
            </button>
          </div>
        </div>

        {/* Question Palette Sidebar */}
        <aside className="quiz-palette-card" aria-label="Danh sách câu hỏi">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a' }}>
              Danh sách câu hỏi
            </span>
            <CheckCircle2 size={16} color="#22c55e" />
          </div>

          <div className="quiz-palette-grid">
            {quiz.questions.map((question, idx) => {
              const isAnswered = Boolean(effectiveAnswers[question.question_id]);
              const isActive = idx === activeIndex;
              const classNames = ['quiz-palette-item'];
              if (isAnswered) classNames.push('exam-nav-answered');
              if (isActive) classNames.push('exam-nav-active');

              return (
                <button
                  key={question.question_id}
                  type="button"
                  data-testid={`question-nav-${idx + 1}`}
                  className={classNames.join(' ')}
                  onClick={() => handleGoToQuestion(idx)}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        </aside>
      </div>
    </div>
  );
};

export default QuizExamView;
