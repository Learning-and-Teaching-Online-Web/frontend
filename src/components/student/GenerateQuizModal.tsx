import React, { useState, useEffect } from 'react';
import { Sparkles, X, BookOpen, Layers, Hash, AlertCircle } from 'lucide-react';
import type { EnrolledCourse } from '../../data/mockStudentData';

export type QuizDifficulty = 'easy' | 'medium' | 'hard';

export interface GenerateQuizFormData {
  topic: string;
  difficulty: QuizDifficulty;
  numQuestions: number;
  courseId?: string;
  lessonId?: string;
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
  if (!topic) {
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
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      setTopic(initialTopic);
      setDifficulty('medium');
      setNumQuestions(5);
      setCourseId((prev) => initialCourseId || prev || courses[0]?.course_id || '');
      setLessonId(initialLessonId);
      setErrorMsg('');
    }
  }, [isOpen, initialTopic, initialCourseId, initialLessonId, courses]);

  if (!isOpen) return null;

  const effectiveLoading = isLoading || submitting;
  const activeLessonId =
    lessonId && (!initialCourseId || courseId === initialCourseId) ? lessonId : undefined;
  const formData: GenerateQuizFormData = {
    topic: topic.trim(),
    difficulty,
    numQuestions,
    courseId: courseId || undefined,
    ...(activeLessonId ? { lessonId: activeLessonId } : {})
  };
  const canSubmit = isGenerateQuizSubmitEnabled(formData, effectiveLoading);

  const handleTopicChange = (value: string) => {
    setTopic(value);
    if (value.trim()) {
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
          {activeLessonId && (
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
              ✨ Câu hỏi trắc nghiệm sẽ được tạo bám sát <strong>Tóm tắt AI</strong> của bài học:{' '}
              <strong>{initialLessonTitle || topic || 'Bài giảng đã chọn'}</strong>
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
              Chủ đề bài kiểm tra <span style={{ color: '#f87171' }}>*</span>
            </label>
            <input
              type="text"
              data-testid="input-quiz-topic"
              placeholder="VD: React Hooks, Giải tích Đạo hàm, Thì hiện tại hoàn thành..."
              value={topic}
              onChange={(e) => handleTopicChange(e.target.value)}
              onBlur={() => {
                if (!topic.trim()) setErrorMsg('Vui lòng nhập chủ đề bài kiểm tra');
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
