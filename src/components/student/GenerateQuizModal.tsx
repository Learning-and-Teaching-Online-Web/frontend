import React, { useState, useEffect } from 'react';
import { Sparkles, X, BookOpen, Layers, Hash, AlertCircle, Video, CheckSquare, Square } from 'lucide-react';
import type { EnrolledCourse } from '../../data/mockStudentData';
import { courseApi } from '../../services/courseApi';

export type QuizDifficulty = 'easy' | 'medium' | 'hard';

export interface CourseLessonOptionItem {
  lesson_id: string;
  title: string;
  order_index?: number;
  summary_status?: string;
  has_ai_summary?: boolean;
  has_transcript?: boolean;
  description?: string | null;
}

export interface GenerateQuizFormData {
  topic: string;
  difficulty: QuizDifficulty;
  numQuestions: number;
  courseId?: string;
  lessonId?: string;
  lessonIds?: string[];
}

export interface GenerateQuizValidationResult {
  valid: boolean;
  error?: string;
}

interface GenerateQuizModalProps {
  isOpen: boolean;
  onClose: () => void;
  onGenerate: (data: GenerateQuizFormData) => Promise<void> | void;
  courses?: EnrolledCourse[];
  isLoading?: boolean;
  initialTopic?: string;
  initialCourseId?: string;
  initialLessonId?: string;
  initialLessonTitle?: string;
}

const VALID_DIFFICULTIES: QuizDifficulty[] = ['easy', 'medium', 'hard'];
const QUESTION_COUNT_OPTIONS = [5, 10, 15, 20];

/**
 * Kiểm tra hợp lệ form tạo đề thi AI theo chuẩn FE-D07.
 */
export function validateGenerateQuizForm(
  data: Partial<GenerateQuizFormData>
): GenerateQuizValidationResult {
  const topic = (data.topic || '').trim();
  const hasSelectedLessons =
    (Array.isArray(data.lessonIds) && data.lessonIds.length > 0) ||
    Boolean(typeof data.lessonId === 'string' && data.lessonId.trim());

  if (!topic && !hasSelectedLessons) {
    return {
      valid: false,
      error: 'Vui lòng nhập chủ đề bài kiểm tra'
    };
  }

  if (!data.difficulty || !VALID_DIFFICULTIES.includes(data.difficulty)) {
    return {
      valid: false,
      error: 'Vui lòng chọn độ khó hợp lệ'
    };
  }

  const num = Number(data.numQuestions);
  if (!Number.isFinite(num) || num < 1 || num > 30) {
    return {
      valid: false,
      error: 'Số lượng câu hỏi phải từ 1 đến 30'
    };
  }

  return { valid: true };
}

/**
 * Xác định nút "Bắt đầu sinh đề" có được bật hay không.
 */
export function isGenerateQuizSubmitEnabled(
  data: Partial<GenerateQuizFormData>,
  isLoading = false
): boolean {
  if (isLoading) return false;
  return validateGenerateQuizForm(data).valid;
}

export const GenerateQuizModal: React.FC<GenerateQuizModalProps> = ({
  isOpen,
  onClose,
  onGenerate,
  courses = [],
  isLoading = false,
  initialTopic = '',
  initialCourseId = '',
  initialLessonId = '',
  initialLessonTitle = ''
}) => {
  const [topic, setTopic] = useState<string>(initialTopic);
  const [difficulty, setDifficulty] = useState<QuizDifficulty>('medium');
  const [numQuestions, setNumQuestions] = useState<number>(5);
  const [courseId, setCourseId] = useState<string>(initialCourseId || courses[0]?.course_id || '');
  const [lessonId, setLessonId] = useState<string>(initialLessonId);
  const [courseLessons, setCourseLessons] = useState<CourseLessonOptionItem[]>([]);
  const [selectedLessonIds, setSelectedLessonIds] = useState<string[]>(
    initialLessonId ? [initialLessonId] : []
  );
  const [loadingLessons, setLoadingLessons] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      setTopic(initialTopic);
      setDifficulty('medium');
      setNumQuestions(5);
      setCourseId((prev) => initialCourseId || prev || courses[0]?.course_id || '');
      setLessonId(initialLessonId);
      setSelectedLessonIds(initialLessonId ? [initialLessonId] : []);
      setErrorMsg('');
    }
  }, [isOpen, initialTopic, initialCourseId, initialLessonId, courses]);

  useEffect(() => {
    if (!isOpen || !courseId) {
      setCourseLessons([]);
      return;
    }

    let cancelled = false;
    setLoadingLessons(true);
    courseApi
      .getDetail(courseId)
      .then((res: any) => {
        if (cancelled) return;
        const rawLessons = Array.isArray(res?.data?.lessons) ? res.data.lessons : [];
        const mapped: CourseLessonOptionItem[] = rawLessons
          .map((l: any, idx: number) => ({
            lesson_id: String(l.lesson_id || l.id || ''),
            title: String(l.title || `Bài giảng ${idx + 1}`),
            order_index: typeof l.order_index === 'number' ? l.order_index : idx + 1,
            summary_status: typeof l.summary_status === 'string' ? l.summary_status : 'none',
            has_ai_summary: Boolean(l.has_ai_summary || l.ai_summary || l.summary_status === 'completed'),
            has_transcript: Boolean(l.has_transcript || (typeof l.transcript === 'string' && l.transcript.trim())),
            description: typeof l.description === 'string' ? l.description : null
          }))
          .filter((l: CourseLessonOptionItem) => Boolean(l.lesson_id));

        setCourseLessons(mapped);
        setSelectedLessonIds((prev) => {
          if (initialLessonId && (!initialCourseId || courseId === initialCourseId)) {
            return mapped.some((l) => l.lesson_id === initialLessonId) ? [initialLessonId] : prev;
          }
          const readyIds = mapped
            .filter((l) => l.has_ai_summary || l.has_transcript || Boolean(l.description?.trim()))
            .map((l) => l.lesson_id);
          return readyIds.length > 0 ? readyIds : mapped.map((l) => l.lesson_id);
        });
      })
      .catch(() => {
        if (!cancelled) {
          setCourseLessons([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingLessons(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, courseId, initialCourseId, initialLessonId]);

  if (!isOpen) return null;

  const effectiveLoading = isLoading || submitting;
  const activeLessonId =
    lessonId && (!initialCourseId || courseId === initialCourseId) ? lessonId : undefined;
  const effectiveLessonIds =
    selectedLessonIds.length > 0
      ? selectedLessonIds
      : activeLessonId
        ? [activeLessonId]
        : [];
  const hasSelectedLessons = effectiveLessonIds.length > 0;
  const formData: GenerateQuizFormData = {
    topic: topic.trim(),
    difficulty,
    numQuestions,
    courseId: courseId || undefined,
    ...(effectiveLessonIds.length === 1 ? { lessonId: effectiveLessonIds[0] } : {}),
    ...(effectiveLessonIds.length > 0 ? { lessonIds: effectiveLessonIds } : {})
  };
  const canSubmit = isGenerateQuizSubmitEnabled(formData, effectiveLoading);

  const toggleLessonSelection = (id: string) => {
    setSelectedLessonIds((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      if (next.length > 0 || topic.trim()) {
        setErrorMsg('');
      }
      return next;
    });
  };

  const handleToggleAllLessons = () => {
    const readyLessons = courseLessons.filter(
      (l) => l.has_ai_summary || l.has_transcript || Boolean(l.description?.trim())
    );
    const targetPool = readyLessons.length > 0 ? readyLessons : courseLessons;
    const allSelected =
      targetPool.length > 0 && targetPool.every((l) => selectedLessonIds.includes(l.lesson_id));
    if (allSelected) {
      setSelectedLessonIds([]);
    } else {
      setSelectedLessonIds(targetPool.map((l) => l.lesson_id));
      setErrorMsg('');
    }
  };

  const handleTopicChange = (value: string) => {
    setTopic(value);
    if (value.trim() || hasSelectedLessons) {
      setErrorMsg('');
    } else {
      setErrorMsg('Vui lòng nhập chủ đề bài kiểm tra');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateGenerateQuizForm(formData);
    if (!validation.valid) {
      setErrorMsg(validation.error || 'Vui lòng nhập chủ đề bài kiểm tra');
      return;
    }

    setErrorMsg('');
    setSubmitting(true);
    try {
      await onGenerate(formData);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.75)',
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
          border: '1px solid rgba(255, 255, 255, 0.1)',
          borderRadius: '20px',
          width: '100%',
          maxWidth: '520px',
          padding: '28px',
          color: '#f8fafc',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
          position: 'relative'
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            marginBottom: '20px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
            paddingBottom: '16px'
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
              <Sparkles size={20} color="#818cf8" />
              Tạo đề thi trắc nghiệm bằng AI
            </h3>
            <p style={{ margin: 0, fontSize: '13px', color: '#94a3b8' }}>
              Nhập chủ đề, độ khó và số câu hỏi để Gemini AI tự động biên soạn đề ôn luyện.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            style={{
              background: 'rgba(255, 255, 255, 0.05)',
              border: 'none',
              borderRadius: '50%',
              width: '32px',
              height: '32px',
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

        <form onSubmit={handleSubmit}>
          {/* Lesson AI Summary Context Banner [FE-SUM-02] */}
          {(activeLessonId || courseLessons.length > 0) && (
            <div
              data-testid="lesson-quiz-context-banner"
              style={{
                marginBottom: '16px',
                padding: '10px 14px',
                borderRadius: '10px',
                backgroundColor: 'rgba(99, 102, 241, 0.16)',
                border: '1px solid rgba(129, 140, 248, 0.45)',
                color: '#e0e7ff',
                fontSize: '13px',
                lineHeight: 1.5
              }}
            >
              {effectiveLessonIds.length > 0 ? (
                <>
                  ✨ Câu hỏi sẽ bám sát <strong>Nội dung video đầy đủ (Transcript)</strong> và{' '}
                  <strong>Tóm tắt AI</strong> của <strong>{effectiveLessonIds.length}</strong> bài giảng
                  video đã chọn, đồng thời chỉ rõ <strong>video nào, giây thứ mấy</strong> khi xem đáp án.
                </>
              ) : (
                <>
                  ✨ Câu hỏi trắc nghiệm sẽ được tạo bám sát <strong>Tóm tắt AI</strong> của bài học:{' '}
                  <strong>{initialLessonTitle || topic || 'Bài giảng đã chọn'}</strong>
                </>
              )}
            </div>
          )}

          {/* Optional Course Selection */}
          {(courses.length > 0 || initialCourseId) && (
            <div style={{ marginBottom: '18px' }}>
              <label
                style={{
                  fontSize: '13px',
                  color: '#cbd5e1',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  marginBottom: '8px'
                }}
              >
                <BookOpen size={15} color="#818cf8" />
                Khóa học liên quan
              </label>
              <select
                data-testid="select-quiz-course"
                value={courseId}
                onChange={(e) => {
                  const nextCourseId = e.target.value;
                  setCourseId(nextCourseId);
                  if (initialCourseId && nextCourseId !== initialCourseId) {
                    setLessonId('');
                  }
                }}
                style={{
                  width: '100%',
                  backgroundColor: 'rgba(15, 23, 42, 0.6)',
                  border: '1px solid rgba(255, 255, 255, 0.12)',
                  borderRadius: '10px',
                  padding: '10px 14px',
                  color: '#f8fafc',
                  fontSize: '14px',
                  outline: 'none'
                }}
              >
                {courses.map((c) => (
                  <option key={c.course_id} value={c.course_id} style={{ background: '#1e293b' }}>
                    {c.title}
                  </option>
                ))}
                {initialCourseId && !courses.some((c) => c.course_id === initialCourseId) && (
                  <option value={initialCourseId} style={{ background: '#1e293b' }}>
                    {initialTopic ? `Khóa học của bài: ${initialTopic}` : 'Khóa học hiện tại'}
                  </option>
                )}
              </select>
            </div>
          )}

          {/* Video Lessons Selection */}
          {courseId && (loadingLessons || courseLessons.length > 0) && (
            <div style={{ marginBottom: '18px' }} data-testid="lesson-selection-section">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '8px'
                }}
              >
                <label
                  style={{
                    fontSize: '13px',
                    color: '#cbd5e1',
                    fontWeight: 600,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <Video size={15} color="#818cf8" />
                  Bài giảng video làm nguồn câu hỏi ({selectedLessonIds.length}/{courseLessons.length})
                </label>
                {courseLessons.length > 1 && (
                  <button
                    type="button"
                    data-testid="btn-toggle-all-lessons"
                    onClick={handleToggleAllLessons}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: '#a5b4fc',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      padding: 0
                    }}
                  >
                    {selectedLessonIds.length === courseLessons.length ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
                  </button>
                )}
              </div>

              {loadingLessons ? (
                <div style={{ fontSize: '12.5px', color: '#94a3b8', padding: '8px 0' }}>
                  Đang tải danh sách bài giảng video...
                </div>
              ) : (
                <div
                  style={{
                    maxHeight: '150px',
                    overflowY: 'auto',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                    padding: '8px',
                    borderRadius: '10px',
                    backgroundColor: 'rgba(15, 23, 42, 0.5)',
                    border: '1px solid rgba(255, 255, 255, 0.1)'
                  }}
                >
                  {courseLessons.map((lesson, idx) => {
                    const checked = selectedLessonIds.includes(lesson.lesson_id);
                    return (
                      <button
                        key={lesson.lesson_id}
                        type="button"
                        data-testid={`lesson-checkbox-${lesson.lesson_id}`}
                        onClick={() => toggleLessonSelection(lesson.lesson_id)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '8px',
                          width: '100%',
                          textAlign: 'left',
                          padding: '7px 10px',
                          borderRadius: '8px',
                          border: checked
                            ? '1px solid rgba(129, 140, 248, 0.5)'
                            : '1px solid transparent',
                          backgroundColor: checked
                            ? 'rgba(99, 102, 241, 0.16)'
                            : 'rgba(255, 255, 255, 0.03)',
                          color: '#f8fafc',
                          fontSize: '13px',
                          cursor: 'pointer'
                        }}
                      >
                        <span style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                          {checked ? (
                            <CheckSquare size={15} color="#818cf8" style={{ flexShrink: 0 }} />
                          ) : (
                            <Square size={15} color="#64748b" style={{ flexShrink: 0 }} />
                          )}
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {/^\s*bài\s+\d+/i.test(lesson.title)
                              ? lesson.title
                              : `Bài ${lesson.order_index ?? idx + 1}: ${lesson.title}`}
                          </span>
                        </span>
                        <span
                          style={{
                            fontSize: '11px',
                            padding: '2px 7px',
                            borderRadius: '999px',
                            flexShrink: 0,
                            backgroundColor: lesson.has_transcript
                              ? 'rgba(34, 197, 94, 0.15)'
                              : lesson.has_ai_summary
                                ? 'rgba(56, 189, 248, 0.15)'
                                : 'rgba(245, 158, 11, 0.15)',
                            color: lesson.has_transcript
                              ? '#86efac'
                              : lesson.has_ai_summary
                                ? '#7dd3fc'
                                : '#fcd34d'
                          }}
                        >
                          {lesson.has_transcript
                            ? 'Đầy đủ nội dung video'
                            : lesson.has_ai_summary
                              ? 'Chỉ có Tóm tắt AI'
                              : 'Chưa trích xuất nội dung'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Topic */}
          <div style={{ marginBottom: '18px' }}>
            <label
              style={{
                fontSize: '13px',
                color: '#cbd5e1',
                fontWeight: 600,
                display: 'block',
                marginBottom: '8px'
              }}
            >
              {hasSelectedLessons
                ? 'Chủ đề / Trọng tâm thêm (tùy chọn)'
                : 'Chủ đề bài kiểm tra '}
              {!hasSelectedLessons && <span style={{ color: '#f87171' }}>*</span>}
            </label>
            <input
              type="text"
              data-testid="input-quiz-topic"
              placeholder={
                hasSelectedLessons
                  ? 'Để trống nếu muốn hỏi toàn bộ nội dung bài giảng đã chọn...'
                  : 'VD: React Hooks, Giải tích Đạo hàm, Thì hiện tại hoàn thành...'
              }
              value={topic}
              onChange={(e) => handleTopicChange(e.target.value)}
              onBlur={() => {
                if (!topic.trim() && !hasSelectedLessons) {
                  setErrorMsg('Vui lòng nhập chủ đề bài kiểm tra');
                }
              }}
              style={{
                width: '100%',
                backgroundColor: 'rgba(15, 23, 42, 0.6)',
                border: errorMsg
                  ? '1px solid #f87171'
                  : '1px solid rgba(255, 255, 255, 0.12)',
                borderRadius: '10px',
                padding: '11px 14px',
                color: '#f8fafc',
                fontSize: '14px',
                outline: 'none',
                boxSizing: 'border-box'
              }}
            />
            {errorMsg && (
              <div
                data-testid="quiz-form-error"
                style={{
                  marginTop: '6px',
                  fontSize: '12px',
                  color: '#fca5a5',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px'
                }}
              >
                <AlertCircle size={13} />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>

          {/* Difficulty */}
          <div style={{ marginBottom: '18px' }}>
            <label
              style={{
                fontSize: '13px',
                color: '#cbd5e1',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                marginBottom: '8px'
              }}
            >
              <Layers size={15} color="#818cf8" />
              Độ khó
            </label>
            <select
              data-testid="select-quiz-difficulty"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as QuizDifficulty)}
              style={{
                width: '100%',
                backgroundColor: 'rgba(15, 23, 42, 0.6)',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                borderRadius: '10px',
                padding: '10px 14px',
                color: '#f8fafc',
                fontSize: '14px',
                outline: 'none'
              }}
            >
              <option value="easy" style={{ background: '#1e293b' }}>
                Dễ (Cơ bản)
              </option>
              <option value="medium" style={{ background: '#1e293b' }}>
                Trung bình (Vận dụng)
              </option>
              <option value="hard" style={{ background: '#1e293b' }}>
                Khó (Nâng cao)
              </option>
            </select>
          </div>

          {/* Number of Questions */}
          <div style={{ marginBottom: '24px' }}>
            <label
              style={{
                fontSize: '13px',
                color: '#cbd5e1',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                marginBottom: '8px'
              }}
            >
              <Hash size={15} color="#818cf8" />
              Số lượng câu hỏi
            </label>
            <select
              data-testid="select-quiz-num-questions"
              value={numQuestions}
              onChange={(e) => setNumQuestions(Number(e.target.value))}
              style={{
                width: '100%',
                backgroundColor: 'rgba(15, 23, 42, 0.6)',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                borderRadius: '10px',
                padding: '10px 14px',
                color: '#f8fafc',
                fontSize: '14px',
                outline: 'none'
              }}
            >
              {QUESTION_COUNT_OPTIONS.map((count) => (
                <option key={count} value={count} style={{ background: '#1e293b' }}>
                  {count} câu hỏi
                </option>
              ))}
            </select>
          </div>

          {/* Actions */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: '10px 18px',
                borderRadius: '10px',
                background: 'rgba(255, 255, 255, 0.08)',
                color: '#94a3b8',
                border: 'none',
                fontSize: '14px',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              Hủy bỏ
            </button>

            <button
              type="submit"
              disabled={!canSubmit}
              data-testid="btn-start-generate-quiz"
              style={{
                padding: '10px 22px',
                borderRadius: '10px',
                background: !canSubmit
                  ? 'rgba(99, 102, 241, 0.3)'
                  : 'linear-gradient(135deg, #6366f1, #4f46e5)',
                color: '#ffffff',
                border: 'none',
                fontSize: '14px',
                fontWeight: 600,
                cursor: !canSubmit ? 'not-allowed' : 'pointer',
                opacity: !canSubmit ? 0.5 : 1,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                boxShadow: !canSubmit ? 'none' : '0 4px 12px rgba(99, 102, 241, 0.35)'
              }}
            >
              <Sparkles size={16} />
              <span>{effectiveLoading ? 'Đang sinh đề...' : 'Bắt đầu sinh đề'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default GenerateQuizModal;
