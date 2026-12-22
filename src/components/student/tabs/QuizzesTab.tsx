import React, { useState, useEffect, useMemo } from 'react';
import { ChevronLeft, ChevronRight, Eye, Search, Sparkles, X } from 'lucide-react';
import { toast } from 'react-toastify';
import { DEFAULT_QUIZ_PAGE_SIZE, paginateItems } from '../../../utils/pagination';
import {
  countQuizAttemptResults,
  extractUniqueCourseTitles,
  filterQuizAttempts,
  type QuizResultFilter
} from '../../../utils/studentTabFilters';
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
  QuizResultModal,
  type JumpToVideoSourceParams,
  type QuizResultData
} from '../QuizResultModal';
import {
  quizApi,
  buildEnrichedSubmitResult,
  mapAttemptDetailToModalData,
  mapSubmitResultToModalData,
  type GeneratedQuizData
} from '../../../services/quizApi';
import { isDuplicateRequestError } from '../../../services/axiosClient';
import { useActionLock } from '../../../hooks/useActionLock';
import '../../../styles/student/QuizzesTab.css';

export interface QuizPrefillContext {
  courseId?: string;
  lessonId?: string;
  topic?: string;
}

export interface QuizzesTabProps {
  quizAttempts: QuizAttempt[];
  formatDate: (isoString: string) => string;
  isLoading?: boolean;
  enrolledCourses?: EnrolledCourse[];
  onGenerateQuiz?: (data: GenerateQuizFormData) => Promise<void> | void;
  onRefreshAttempts?: () => Promise<void> | void;
  prefillQuiz?: QuizPrefillContext | null;
  onConsumePrefill?: () => void;
  reopenQuizResult?: QuizResultData | null;
  onConsumeReopenQuizResult?: () => void;
  onJumpToVideo?: (params: JumpToVideoSourceParams) => void;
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
  formatDate,
  isLoading = false,
  enrolledCourses = [],
  onGenerateQuiz,
  onRefreshAttempts,
  prefillQuiz = null,
  onConsumePrefill,
  reopenQuizResult = null,
  onConsumeReopenQuizResult,
  onJumpToVideo
}) => {
  const hasInitialPrefill = Boolean(
    prefillQuiz?.lessonId || prefillQuiz?.topic || prefillQuiz?.courseId
  );
  const [isModalOpen, setIsModalOpen] = useState<boolean>(hasInitialPrefill);
  const [activePrefill, setActivePrefill] = useState<QuizPrefillContext | null>(
    hasInitialPrefill ? prefillQuiz : null
  );
  const [internalLoading, setInternalLoading] = useState<boolean>(false);
  const [activeQuiz, setActiveQuiz] = useState<GeneratedQuizData | null>(null);
  const [isSubmittingExam, setIsSubmittingExam] = useState<boolean>(false);
  const [resultModalOpen, setResultModalOpen] = useState<boolean>(false);
  const [resultModalData, setResultModalData] = useState<QuizResultData | null>(null);
  const [isLoadingResultDetail, setIsLoadingResultDetail] = useState<boolean>(false);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [resultFilter, setResultFilter] = useState<QuizResultFilter>('all');
  const [selectedCourse, setSelectedCourse] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const { runWithLock } = useActionLock();

  const courseOptions = useMemo(() => extractUniqueCourseTitles(quizAttempts), [quizAttempts]);
  const resultCounts = useMemo(
    () => countQuizAttemptResults(quizAttempts, selectedCourse),
    [quizAttempts, selectedCourse]
  );
  const filteredAttempts = useMemo(
    () =>
      filterQuizAttempts(quizAttempts, {
        resultFilter,
        courseTitle: selectedCourse,
        searchQuery
      }),
    [quizAttempts, resultFilter, selectedCourse, searchQuery]
  );

  const pagination = paginateItems(filteredAttempts, currentPage, DEFAULT_QUIZ_PAGE_SIZE);

  const handleResultFilterChange = (nextFilter: QuizResultFilter): void => {
    setResultFilter(nextFilter);
    setCurrentPage(1);
  };

  const handleCourseFilterChange = (nextCourse: string): void => {
    setSelectedCourse(nextCourse);
    setCurrentPage(1);
  };

  const handleSearchChange = (value: string): void => {
    setSearchQuery(value);
    setCurrentPage(1);
  };

  const handleResetFilters = (): void => {
    setResultFilter('all');
    setSelectedCourse('all');
    setSearchQuery('');
    setCurrentPage(1);
  };

  useEffect(() => {
    if (prefillQuiz?.lessonId || prefillQuiz?.topic || prefillQuiz?.courseId) {
      setActivePrefill(prefillQuiz);
      setIsModalOpen(true);
    }
  }, [prefillQuiz?.courseId, prefillQuiz?.lessonId, prefillQuiz?.topic, prefillQuiz]);

  useEffect(() => {
    if (reopenQuizResult) {
      setResultModalData(reopenQuizResult);
      setResultModalOpen(true);
      setIsLoadingResultDetail(false);
      onConsumeReopenQuizResult?.();
    }
  }, [reopenQuizResult, onConsumeReopenQuizResult]);

  const effectiveLoading = Boolean(isLoading || internalLoading);
  const buttonState = getQuizGenerateButtonState(effectiveLoading);

  const handleOpenModal = (): void => {
    if (effectiveLoading) return;
    setActivePrefill(null);
    setIsModalOpen(true);
  };

  const handleCloseModal = (): void => {
    setIsModalOpen(false);
    setActivePrefill(null);
    onConsumePrefill?.();
  };

  const handleModalGenerate = async (data: GenerateQuizFormData): Promise<void> => {
    await runWithLock('quiz-generate', async () => {
      if (onGenerateQuiz) {
        setInternalLoading(true);
        try {
          await onGenerateQuiz(data);
          setIsModalOpen(false);
          setActivePrefill(null);
          onConsumePrefill?.();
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
          ...(data.lessonId ? { lessonId: data.lessonId } : {}),
          ...(Array.isArray(data.lessonIds) && data.lessonIds.length > 0
            ? { lessonIds: data.lessonIds }
            : {}),
          ...(data.topic ? { topic: data.topic } : {}),
          difficulty: data.difficulty,
          numQuestions: data.numQuestions,
          courseTitle: selectedCourse?.title
        });

        if (response.success && response.data) {
          setResultModalOpen(false);
          setResultModalData(null);
          setActiveQuiz(response.data);
          setIsModalOpen(false);
          setActivePrefill(null);
          onConsumePrefill?.();
          toast.success(`Đã tạo đề thi "${response.data.title}" thành công!`);
        } else {
          toast.error(response.error || 'Không thể sinh đề thi AI lúc này.');
        }
      } catch (err: unknown) {
        if (isDuplicateRequestError(err)) return;
        toast.error(extractApiErrorMessage(err, 'Đã xảy ra lỗi khi sinh đề thi AI.'));
      } finally {
        setInternalLoading(false);
      }
    });
  };

  const handleExamSubmit = async (
    answersPayload: SubmitQuizAnswerPayload[],
    _answersMap: QuizAnswersMap,
    durationSeconds: number
  ): Promise<void> => {
    if (!activeQuiz) return;

    await runWithLock(`quiz-submit-${activeQuiz.quiz_id}`, async () => {
      setIsSubmittingExam(true);
      try {
        const response = await quizApi.submitQuiz(activeQuiz.quiz_id, {
          answers: answersPayload,
          durationSeconds
        });

        if (response.success && response.data) {
          const enriched = buildEnrichedSubmitResult(response.data, activeQuiz);
          setResultModalData(mapSubmitResultToModalData(enriched));
          setResultModalOpen(true);
          setActiveQuiz(null);
          toast.success(
            `Nộp bài thành công! Điểm số: ${enriched.score}/${enriched.total_points}`
          );
          await onRefreshAttempts?.();
          setCurrentPage(1);
        } else {
          toast.error(response.error || 'Không thể nộp bài kiểm tra.');
        }
      } catch (err: unknown) {
        if (isDuplicateRequestError(err)) return;
        toast.error(extractApiErrorMessage(err, 'Lỗi hệ thống khi nộp bài kiểm tra.'));
      } finally {
        setIsSubmittingExam(false);
      }
    });
  };

  const handleViewAttemptDetail = async (attemptId: string): Promise<void> => {
    if (attemptId.startsWith('attempt-')) {
      toast.info('Bài thi mô phỏng thử nghiệm không có chi tiết giải thích từ AI.');
      return;
    }

    setResultModalOpen(true);
    setIsLoadingResultDetail(true);
    setResultModalData(null);
    try {
      const response = await quizApi.getAttemptDetail(attemptId);
      if (response.success && response.data) {
        setResultModalData(mapAttemptDetailToModalData(response.data));
      } else {
        setResultModalOpen(false);
        toast.error(response.error || 'Không thể tải chi tiết bài kiểm tra.');
      }
    } catch (err: unknown) {
      setResultModalOpen(false);
      toast.error(extractApiErrorMessage(err, 'Không thể tải chi tiết bài kiểm tra.'));
    } finally {
      setIsLoadingResultDetail(false);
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

      {quizAttempts.length > 0 && (
        <div className="student-filter-toolbar" data-testid="student-quiz-filters">
          <div className="student-filter-pills">
            {[
              { key: 'all' as const, label: `Tất cả (${resultCounts.all})` },
              { key: 'passed' as const, label: `Đạt (${resultCounts.passed})` },
              { key: 'failed' as const, label: `Không đạt (${resultCounts.failed})` }
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                data-testid={`quiz-filter-${tab.key}`}
                className={`student-filter-pill ${resultFilter === tab.key ? 'active' : ''}`}
                onClick={() => handleResultFilterChange(tab.key)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="student-filter-controls">
            <div className="student-search-box">
              <Search size={15} className="student-search-icon" />
              <input
                type="text"
                className="student-search-input"
                data-testid="quiz-search-input"
                placeholder="Tìm theo tên bài trắc nghiệm hoặc khóa học..."
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Xóa từ khóa tìm kiếm"
                  className="student-search-clear"
                  onClick={() => handleSearchChange('')}
                >
                  <X size={12} />
                </button>
              )}
            </div>

            <select
              className="student-course-select"
              aria-label="Lọc theo khóa học"
              data-testid="quiz-course-select"
              value={selectedCourse}
              onChange={(e) => handleCourseFilterChange(e.target.value)}
            >
              <option value="all">{`Tất cả khóa học (${courseOptions.length})`}</option>
              {courseOptions.map((courseTitle) => (
                <option key={courseTitle} value={courseTitle}>
                  {courseTitle}
                </option>
              ))}
            </select>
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
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {pagination.items.map(attempt => (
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
                <td>
                  <button
                    type="button"
                    className="btn-meeting-link"
                    style={{ padding: '6px 12px', fontSize: '12px' }}
                    onClick={() => handleViewAttemptDetail(attempt.attempt_id)}
                  >
                    <Eye size={14} /> Xem chi tiết
                  </button>
                </td>
              </tr>
            ))}
            {quizAttempts.length === 0 && (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>Chưa thực hiện bài kiểm tra nào.</td>
              </tr>
            )}
            {quizAttempts.length > 0 && filteredAttempts.length === 0 && (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', padding: '24px 12px', color: 'var(--text-muted)' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
                    <span>Không tìm thấy kết quả phù hợp với bộ lọc hiện tại.</span>
                    <button
                      type="button"
                      className="student-filter-reset-btn"
                      data-testid="btn-reset-quiz-filters"
                      onClick={handleResetFilters}
                    >
                      Xóa bộ lọc
                    </button>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {pagination.totalItems > 0 && (
        <div className="quiz-pagination-bar">
          <span className="quiz-pagination-summary">
            Hiển thị {pagination.startIndex}-{pagination.endIndex} trong tổng số {pagination.totalItems} kết quả
          </span>
          {pagination.totalPages > 1 && (
            <nav
              className="pagination quiz-pagination-controls"
              aria-label="Phân trang kết quả trắc nghiệm"
              data-testid="quiz-attempts-pagination"
            >
              <button
                type="button"
                className="pagination-btn"
                aria-label="Trang trước"
                disabled={pagination.currentPage <= 1}
                onClick={() => setCurrentPage(Math.max(1, pagination.currentPage - 1))}
              >
                <ChevronLeft size={16} />
              </button>
              {Array.from({ length: pagination.totalPages }, (_, index) => {
                const pageNumber = index + 1;
                const isActive = pagination.currentPage === pageNumber;
                return (
                  <button
                    key={pageNumber}
                    type="button"
                    className={`pagination-btn ${isActive ? 'active' : ''}`}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => setCurrentPage(pageNumber)}
                  >
                    {pageNumber}
                  </button>
                );
              })}
              <button
                type="button"
                className="pagination-btn"
                aria-label="Trang sau"
                disabled={pagination.currentPage >= pagination.totalPages}
                onClick={() => setCurrentPage(Math.min(pagination.totalPages, pagination.currentPage + 1))}
              >
                <ChevronRight size={16} />
              </button>
            </nav>
          )}
        </div>
      )}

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

      <GenerateQuizModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        onGenerate={handleModalGenerate}
        courses={enrolledCourses}
        isLoading={effectiveLoading}
        initialTopic={activePrefill?.topic || ''}
        initialCourseId={activePrefill?.courseId || ''}
        initialLessonId={activePrefill?.lessonId || ''}
        initialLessonTitle={activePrefill?.topic || ''}
      />

      <QuizResultModal
        isOpen={resultModalOpen}
        onClose={() => setResultModalOpen(false)}
        result={resultModalData}
        isLoading={isLoadingResultDetail}
        onJumpToVideo={onJumpToVideo}
      />
    </div>
  );
};
