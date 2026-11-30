import React, { useState } from 'react';
import { Award, Plus, Sparkles } from 'lucide-react';
import type { EnrolledCourse, QuizAttempt } from '../../../data/mockStudentData';
import {
  GenerateQuizModal,
  type GenerateQuizFormData
} from '../GenerateQuizModal';
import '../../../styles/student/QuizzesTab.css';

export interface QuizzesTabProps {
  quizAttempts: QuizAttempt[];
  handleSimulateQuiz: (quizTitle: string, courseTitle: string) => void;
  formatDate: (isoString: string) => string;
  isLoading?: boolean;
  enrolledCourses?: EnrolledCourse[];
  onGenerateQuiz?: (data: GenerateQuizFormData) => Promise<void> | void;
}

export interface QuizGenerateButtonState {
  isDisabled: boolean;
  showSpinner: boolean;
  label: string;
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
  onGenerateQuiz
}) => {
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [internalLoading, setInternalLoading] = useState<boolean>(false);

  const effectiveLoading = Boolean(isLoading || internalLoading);
  const buttonState = getQuizGenerateButtonState(effectiveLoading);

  const handleOpenModal = (): void => {
    if (effectiveLoading) return;
    setIsModalOpen(true);
  };

  const handleModalGenerate = async (data: GenerateQuizFormData): Promise<void> => {
    if (!onGenerateQuiz) {
      setIsModalOpen(false);
      return;
    }

    setInternalLoading(true);
    try {
      await onGenerateQuiz(data);
      setIsModalOpen(false);
    } finally {
      setInternalLoading(false);
    }
  };

  return (
    <div>
      <div className="content-header">
        <h2>Kết quả bài trắc nghiệm</h2>
        <span style={{ fontSize: '14px', color: 'var(--text-muted)' }}>Lưu trữ kết quả đánh giá năng lực của học viên</span>
      </div>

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
