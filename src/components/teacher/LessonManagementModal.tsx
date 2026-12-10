import React, { useEffect, useState } from 'react';
import {
  X,
  Plus,
  Video,
  BookOpen,
  Trash2,
  ExternalLink,
  Edit2,
  Check,
  Sparkles,
  RefreshCw,
  Upload,
  AlertCircle,
  Loader2,
  FileText,
  Target,
  Eye
} from 'lucide-react';
import { toast } from 'react-toastify';
import { courseApi, type SharedLessonQuizSummary } from '../../services/courseApi';
import { quizApi, type SharedLessonQuizDetail } from '../../services/quizApi';
import { LessonQuizPreviewModal } from './LessonQuizPreviewModal';
import type {
  CourseLessonItem,
  LessonApprovalStatus,
  LessonSummaryStatus
} from '../../types/lessonSummary.types';
import { isVideoCourseType } from '../../utils/courseType';

export interface LessonCourseSummaryTarget {
  course_id: string;
  title: string;
  type?: string;
}

export interface LessonSummaryBadgeInfo {
  status: LessonSummaryStatus;
  label: string;
  bg: string;
  color: string;
  border: string;
}

export interface LessonApprovalBadgeInfo {
  status: LessonApprovalStatus;
  label: string;
  bg: string;
  color: string;
  border: string;
}

export function getLessonApprovalBadgeInfo(
  lesson: Pick<CourseLessonItem, 'approval_status'>
): LessonApprovalBadgeInfo {
  const status: LessonApprovalStatus = lesson.approval_status || 'pending';

  switch (status) {
    case 'approved':
      return {
        status: 'approved',
        label: '✓ Đã duyệt',
        bg: '#ecfdf5',
        color: '#047857',
        border: '#a7f3d0'
      };
    case 'rejected':
      return {
        status: 'rejected',
        label: '✕ Bị từ chối',
        bg: '#fef2f2',
        color: '#b91c1c',
        border: '#fecaca'
      };
    default:
      return {
        status: 'pending',
        label: '⏳ Chờ Admin duyệt',
        bg: '#fffbeb',
        color: '#b45309',
        border: '#fde68a'
      };
  }
}

/**
 * Chuẩn hóa badge hiển thị trạng thái tóm tắt AI của từng bài giảng video [FE-SUM-01].
 */
export function getLessonSummaryBadgeInfo(
  lesson: Pick<CourseLessonItem, 'summary_status' | 'has_ai_summary'>
): LessonSummaryBadgeInfo {
  const status: LessonSummaryStatus =
    lesson.summary_status || (lesson.has_ai_summary ? 'completed' : 'none');

  switch (status) {
    case 'processing':
      return {
        status: 'processing',
        label: 'Đang tóm tắt AI...',
        bg: '#eff6ff',
        color: '#1d4ed8',
        border: '#bfdbfe'
      };
    case 'completed':
      return {
        status: 'completed',
        label: 'Đã có tóm tắt AI',
        bg: '#ecfdf5',
        color: '#047857',
        border: '#a7f3d0'
      };
    case 'failed':
      return {
        status: 'failed',
        label: 'Thất bại',
        bg: '#fef2f2',
        color: '#b91c1c',
        border: '#fecaca'
      };
    default:
      return {
        status: 'none',
        label: 'Chưa tóm tắt AI',
        bg: '#f8fafc',
        color: '#475569',
        border: '#cbd5e1'
      };
  }
}

interface LessonManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedCourse: LessonCourseSummaryTarget | null;
  lessons: CourseLessonItem[];
  newLessonTitle: string;
  setNewLessonTitle: (v: string) => void;
  newLessonUrl: string;
  setNewLessonUrl: (v: string) => void;
  newLessonDesc: string;
  setNewLessonDesc: (v: string) => void;
  newLessonAutoSummarize?: boolean;
  setNewLessonAutoSummarize?: (v: boolean) => void;
  newLessonTempFile?: File | null;
  setNewLessonTempFile?: (file: File | null) => void;
  isSubmittingLesson?: boolean;
  editingLesson?: CourseLessonItem | null;
  onEditLesson?: (les: CourseLessonItem) => void;
  onCancelEdit?: () => void;
  handleAddLessonSubmit: (e: React.FormEvent) => Promise<void>;
  handleDeleteLesson: (id: string, title: string) => Promise<void>;
  activeSummaryLesson?: CourseLessonItem | null;
  isLoadingSummary?: boolean;
  isSavingSummary?: boolean;
  regeneratingLessonId?: string | null;
  summaryOverviewDraft?: string;
  setSummaryOverviewDraft?: (v: string) => void;
  summaryKeyPointsDraft?: string;
  setSummaryKeyPointsDraft?: (v: string) => void;
  summaryKeywordsDraft?: string;
  setSummaryKeywordsDraft?: (v: string) => void;
  summaryTranscriptDraft?: string;
  setSummaryTranscriptDraft?: (v: string) => void;
  summaryRegenerateFile?: File | null;
  setSummaryRegenerateFile?: (file: File | null) => void;
  onOpenLessonSummary?: (les: CourseLessonItem) => Promise<void> | void;
  onCloseLessonSummary?: () => void;
  onRegenerateLessonSummary?: (
    les: CourseLessonItem,
    customFile?: File | null
  ) => Promise<void> | void;
  onSaveLessonSummary?: (e: React.FormEvent) => Promise<void>;
}

function formatFileSizeMb(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const LessonManagementModal: React.FC<LessonManagementModalProps> = ({
  isOpen,
  onClose,
  selectedCourse,
  lessons,
  newLessonTitle,
  setNewLessonTitle,
  newLessonUrl,
  setNewLessonUrl,
  newLessonDesc,
  setNewLessonDesc,
  newLessonAutoSummarize = true,
  setNewLessonAutoSummarize,
  newLessonTempFile = null,
  setNewLessonTempFile,
  isSubmittingLesson = false,
  editingLesson,
  onEditLesson,
  onCancelEdit,
  handleAddLessonSubmit,
  handleDeleteLesson,
  activeSummaryLesson = null,
  isLoadingSummary = false,
  isSavingSummary = false,
  regeneratingLessonId = null,
  summaryOverviewDraft = '',
  setSummaryOverviewDraft,
  summaryKeyPointsDraft = '',
  setSummaryKeyPointsDraft,
  summaryKeywordsDraft = '',
  setSummaryKeywordsDraft,
  summaryTranscriptDraft = '',
  setSummaryTranscriptDraft,
  summaryRegenerateFile = null,
  setSummaryRegenerateFile,
  onOpenLessonSummary,
  onCloseLessonSummary,
  onRegenerateLessonSummary,
  onSaveLessonSummary
}) => {
  const [sharedQuizzesById, setSharedQuizzesById] = useState<
    Record<string, SharedLessonQuizSummary>
  >({});
  const [regeneratingQuizLessonId, setRegeneratingQuizLessonId] = useState<string | null>(null);
  const [previewQuizTarget, setPreviewQuizTarget] = useState<{
    lessonId: string;
    lessonTitle: string;
    quiz: SharedLessonQuizDetail | null;
  } | null>(null);
  const [isLoadingPreviewQuiz, setIsLoadingPreviewQuiz] = useState<boolean>(false);

  useEffect(() => {
    let isMounted = true;
    const targetCourseId = selectedCourse?.course_id;
    if (!isOpen || !targetCourseId) {
      return;
    }

    courseApi
      .getCourseLessonQuizzes(targetCourseId)
      .then((res) => {
        if (isMounted && res?.success && res.data) {
          setSharedQuizzesById(res.data);
        }
      })
      .catch(() => {
        // Ignore silent fetch errors
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen, selectedCourse?.course_id, lessons.length]);

  const handleRegenerateSharedQuiz = async (les: CourseLessonItem) => {
    const lessonId = les.lesson_id || '';
    if (!lessonId || regeneratingQuizLessonId === lessonId) return;
    setRegeneratingQuizLessonId(lessonId);
    try {
      const res = await quizApi.regenerateLessonQuiz(lessonId);
      if (res?.success && res.data) {
        setSharedQuizzesById((prev) => ({
          ...prev,
          [lessonId]: {
            quiz_id: res.data.quiz_id,
            lesson_id: lessonId,
            title: res.data.title,
            passing_score: res.data.passing_score ?? 5,
            question_count: res.data.questions?.length ?? 5,
            generated_by_ai: true,
            created_at: new Date().toISOString()
          }
        }));
        if (previewQuizTarget && previewQuizTarget.lessonId === lessonId) {
          setPreviewQuizTarget({
            lessonId,
            lessonTitle: les.title,
            quiz: res.data
          });
        }
        toast.success(`Đã tạo đề Quiz chung cho "${les.title}"!`);
      } else {
        toast.error(res?.error || 'Không thể sinh đề Quiz cho bài giảng này.');
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Lỗi khi tạo đề Quiz chung cho bài giảng.');
    } finally {
      setRegeneratingQuizLessonId(null);
    }
  };

  const handleOpenPreviewSharedQuiz = async (les: CourseLessonItem) => {
    const lessonId = les.lesson_id || '';
    if (!lessonId) return;
    setPreviewQuizTarget({
      lessonId,
      lessonTitle: les.title,
      quiz: null
    });
    setIsLoadingPreviewQuiz(true);
    try {
      const res = await quizApi.getOrGenerateLessonQuiz(lessonId);
      if (res?.success && res.data) {
        setPreviewQuizTarget({
          lessonId,
          lessonTitle: les.title,
          quiz: res.data
        });
        setSharedQuizzesById((prev) => ({
          ...prev,
          [lessonId]: {
            quiz_id: res.data.quiz_id,
            lesson_id: lessonId,
            title: res.data.title,
            passing_score: res.data.passing_score ?? 5,
            question_count: res.data.questions?.length ?? 5,
            generated_by_ai: Boolean(res.data.generated_by_ai),
            created_at: prev[lessonId]?.created_at || new Date().toISOString()
          }
        }));
      } else {
        toast.error(res?.error || 'Không thể tải đề Quiz chung của bài giảng.');
        setPreviewQuizTarget(null);
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Không thể tải đề Quiz chung của bài giảng.');
      setPreviewQuizTarget(null);
    } finally {
      setIsLoadingPreviewQuiz(false);
    }
  };

  if (!isOpen || !selectedCourse) return null;

  const isAnyProcessing = lessons.some((lesson) => lesson.summary_status === 'processing');

  const renderLessonMutationForm = (isEditMode: boolean) => (
    <div style={{
      background: isEditMode ? '#f5f3ff' : 'var(--bg-dashboard)',
      padding: '16px 20px',
      borderRadius: isEditMode ? '10px' : '12px',
      border: isEditMode ? '1px solid #c4b5fd' : '1px solid var(--border-light)',
      marginTop: isEditMode ? '4px' : undefined,
      transition: 'all 0.2s ease'
    }}>
      <h4 style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text-dark)', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
        {isEditMode && editingLesson ? (
          <>
            <Edit2 size={16} style={{ color: '#7c3aed' }} /> Chỉnh sửa bài giảng: <span style={{ color: '#6d28d9' }}>{editingLesson.title}</span>
          </>
        ) : (
          <>
            <Plus size={16} style={{ color: '#4f46e5' }} /> Thêm bài giảng Video mới
          </>
        )}
      </h4>

      <form onSubmit={handleAddLessonSubmit}>
        <div className="form-group-db">
          <label>Tên bài giảng / Tiêu đề bài học *</label>
          <input
            type="text"
            required
            placeholder="VD: Bài 1: Tổng quan & Cú pháp cơ bản..."
            value={newLessonTitle}
            onChange={(e) => setNewLessonTitle(e.target.value)}
          />
        </div>

        <div className="form-group-db">
          <label>Đường dẫn Video bài giảng (Youtube Embed / Cloud URL) *</label>
          <input
            type="url"
            required
            placeholder="https://www.youtube.com/watch?v=..."
            value={newLessonUrl}
            onChange={(e) => setNewLessonUrl(e.target.value)}
          />
          {isEditMode && editingLesson && (
            <div style={{ fontSize: '12px', color: '#6d28d9', marginTop: '5px' }}>
              Lưu ý: Nếu thay đổi đường dẫn video khác (hoặc sửa bài bị từ chối), bài giảng sẽ chuyển về trạng thái <strong>Chờ Admin duyệt lại</strong> trước khi học viên có thể xem.
            </div>
          )}
        </div>

        <div className="form-group-db">
          <label>Mô tả tóm tắt nội dung bài học</label>
          <textarea
            rows={2}
            placeholder="Nhập ghi chú hoặc kiến thức trọng tâm bài học..."
            value={newLessonDesc}
            onChange={(e) => setNewLessonDesc(e.target.value)}
          />
        </div>

        {/* AI Auto-Summarize Checkbox & Temp File Picker */}
        <div style={{
          background: '#eef2ff',
          border: '1px solid #c7d2fe',
          borderRadius: '10px',
          padding: '12px 14px',
          marginBottom: '12px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px'
        }}>
          <label style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '13.5px',
            fontWeight: 600,
            color: '#312e81',
            cursor: 'pointer',
            margin: 0
          }}>
            <input
              type="checkbox"
              checked={newLessonAutoSummarize}
              onChange={(e) => setNewLessonAutoSummarize?.(e.target.checked)}
            />
            <Sparkles size={15} style={{ color: '#4f46e5' }} />
            <span>Tự động tóm tắt nội dung buổi học bằng AI</span>
          </label>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label style={{ fontSize: '12.5px', fontWeight: 500, color: '#3730a3', display: 'flex', alignItems: 'center', gap: '6px', margin: 0 }}>
              <Upload size={14} /> Đính kèm file video/audio tạm để AI đọc (dùng cho YouTube Unlisted/Private — không tốn bộ nhớ Supabase)
            </label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <input
                type="file"
                accept="video/*,audio/*,.mp4,.mov,.webm,.mkv,.mp3,.wav,.m4a,.ogg"
                onChange={(e) => {
                  const file = e.target.files?.[0] || null;
                  setNewLessonTempFile?.(file);
                }}
                style={{ fontSize: '12.5px' }}
              />
              {newLessonTempFile && (
                <span style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '12px',
                  background: '#ffffff',
                  border: '1px solid #a5b4fc',
                  color: '#3730a3',
                  padding: '3px 8px',
                  borderRadius: '6px'
                }}>
                  {newLessonTempFile.name} ({formatFileSizeMb(newLessonTempFile.size)})
                  <button
                    type="button"
                    onClick={() => setNewLessonTempFile?.(null)}
                    style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#dc2626', fontWeight: 700, padding: 0 }}
                    title="Gỡ file đính kèm"
                  >
                    ×
                  </button>
                </span>
              )}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '10px' }}>
          {isEditMode && onCancelEdit && (
            <button
              type="button"
              className="btn-secondary-db"
              onClick={onCancelEdit}
              style={{ padding: '6px 14px', fontSize: '13px' }}
            >
              Hủy chỉnh sửa
            </button>
          )}
          <button
            type="submit"
            className="btn-primary-db"
            disabled={isSubmittingLesson}
            style={isEditMode ? { background: 'linear-gradient(135deg, #7c3aed, #6d28d9)' } : {}}
          >
            {isSubmittingLesson ? (
              <>
                <Loader2 size={16} className="spin-icon" /> Đang lưu...
              </>
            ) : isEditMode ? (
              <>
                <Check size={16} /> Cập nhật bài giảng
              </>
            ) : (
              <>
                <Plus size={16} /> Đăng bài giảng
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );

  return (
    <div className="modal-overlay">
      <div className="modal-card" style={{ maxWidth: '880px', width: '95%' }}>
        <div className="modal-header">
          <div>
            <h3>Quản lý Bài giảng Video</h3>
            <span style={{ fontSize: '13px', color: 'var(--text-light)', fontWeight: 500 }}>
              Khóa học: <strong>{selectedCourse.title}</strong> ({isVideoCourseType(selectedCourse.type) ? 'Video tự học' : 'Online Live'})
            </span>
          </div>
          <button onClick={onClose} className="btn-close"><X size={20} /></button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', maxHeight: '76vh', overflowY: 'auto', paddingRight: '4px' }}>
          {isVideoCourseType(selectedCourse.type) && (
            <div style={{
              background: '#fffbeb',
              border: '1px solid #fde68a',
              borderRadius: '10px',
              padding: '10px 14px',
              fontSize: '12.5px',
              color: '#92400e',
              lineHeight: 1.5
            }}>
              <strong>Kiểm duyệt nội dung:</strong> Mọi video bài giảng mới đăng hoặc thay đổi đường dẫn video đều cần <strong>Admin phê duyệt</strong> trước khi học viên mua khóa có thể xem. Khóa học Video cần có ít nhất 1 bài giảng được duyệt để mở bán công khai.
            </div>
          )}
          {/* SECTION 1: FORM ADD LESSON (edit form renders inline under the active lesson card) */}
          {editingLesson ? (
            <div style={{
              background: '#f5f3ff',
              border: '1px solid #ddd6fe',
              borderRadius: '10px',
              padding: '10px 16px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '12px',
              flexWrap: 'wrap'
            }}>
              <span style={{ fontSize: '13px', color: '#5b21b6', fontWeight: 500 }}>
                Đang chỉnh sửa bài giảng <strong>{editingLesson.title}</strong> ngay bên dưới trong danh sách.
              </span>
              {onCancelEdit && (
                <button
                  type="button"
                  className="btn-secondary-db"
                  onClick={onCancelEdit}
                  style={{ padding: '5px 12px', fontSize: '12.5px' }}
                >
                  <Plus size={14} /> Thêm bài giảng mới
                </button>
              )}
            </div>
          ) : (
            renderLessonMutationForm(false)
          )}

          {/* SECTION 2: LESSONS LIST (with inline summary editor per lesson) */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', gap: '10px', flexWrap: 'wrap' }}>
              <h4 style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text-dark)', margin: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
                <BookOpen size={16} style={{ color: '#4f46e5' }} /> Danh sách bài giảng ({lessons.length})
              </h4>
              {isAnyProcessing && (
                <span style={{ fontSize: '12px', color: '#1d4ed8', fontWeight: 500 }}>
                  ⏳ Đang tự động kiểm tra tiến độ AI mỗi 5 giây...
                </span>
              )}
            </div>

            {lessons.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {lessons.map((les, idx) => {
                  const id = les.lesson_id;
                  const isBeingEdited = Boolean(editingLesson && editingLesson.lesson_id === id);
                  const isSummaryOpen = Boolean(activeSummaryLesson && activeSummaryLesson.lesson_id === id);
                  const badge = getLessonSummaryBadgeInfo(les);
                  const approvalBadge = getLessonApprovalBadgeInfo(les);
                  const isRegenerating = regeneratingLessonId === id || badge.status === 'processing';

                  return (
                    <div key={id || idx} style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                      padding: '12px 16px',
                      background: isBeingEdited ? '#f5f3ff' : isSummaryOpen ? '#f8faff' : 'white',
                      border: isBeingEdited
                        ? '1.5px solid #8b5cf6'
                        : isSummaryOpen
                          ? '1.5px solid #6366f1'
                          : '1px solid var(--border-main)',
                      borderRadius: '10px',
                      transition: 'all 0.2s ease'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: '220px' }}>
                          <div style={{
                            width: '36px',
                            height: '36px',
                            borderRadius: '8px',
                            background: '#eff6ff',
                            color: '#2563eb',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0
                          }}>
                            <Video size={18} />
                          </div>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                              <span style={{ fontWeight: 600, fontSize: '14px', color: 'var(--text-dark)' }}>
                                Bài {idx + 1}: {les.title}
                              </span>
                              {isBeingEdited && (
                                <span style={{ fontSize: '11px', background: '#7c3aed', color: '#fff', padding: '2px 6px', borderRadius: '4px', fontWeight: 500 }}>
                                  Đang sửa
                                </span>
                              )}
                              <span
                                className={`lesson-approval-badge ${approvalBadge.status}`}
                                style={{
                                  fontSize: '11.5px',
                                  fontWeight: 600,
                                  background: approvalBadge.bg,
                                  color: approvalBadge.color,
                                  border: `1px solid ${approvalBadge.border}`,
                                  padding: '2px 8px',
                                  borderRadius: '999px'
                                }}
                              >
                                {approvalBadge.label}
                              </span>
                              <span
                                className={`lesson-summary-badge ${badge.status}`}
                                style={{
                                  fontSize: '11.5px',
                                  fontWeight: 600,
                                  background: badge.bg,
                                  color: badge.color,
                                  border: `1px solid ${badge.border}`,
                                  padding: '2px 8px',
                                  borderRadius: '999px'
                                }}
                              >
                                {badge.label}
                              </span>
                              {approvalBadge.status === 'approved' && (
                                <span
                                  style={{
                                    fontSize: '11.5px',
                                    fontWeight: 600,
                                    background: sharedQuizzesById[id] ? '#f5f3ff' : '#f8fafc',
                                    color: sharedQuizzesById[id] ? '#6d28d9' : '#64748b',
                                    border: sharedQuizzesById[id] ? '1px solid #ddd6fe' : '1px solid #cbd5e1',
                                    padding: '2px 8px',
                                    borderRadius: '999px'
                                  }}
                                >
                                  {sharedQuizzesById[id]
                                    ? `🎯 Quiz chung (${sharedQuizzesById[id].question_count} câu)`
                                    : 'Chưa có Quiz chung'}
                                </span>
                              )}
                            </div>
                            {les.description && (
                              <div style={{ fontSize: '12px', color: 'var(--text-light)', marginTop: '2px' }}>
                                {les.description}
                              </div>
                            )}
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', flexShrink: 0 }}>
                          <button
                            type="button"
                            onClick={() => (isSummaryOpen ? onCloseLessonSummary?.() : onOpenLessonSummary?.(les))}
                            className="btn-secondary-db"
                            style={{
                              padding: '5px 10px',
                              fontSize: '12px',
                              background: isSummaryOpen ? '#4f46e5' : '#eef2ff',
                              color: isSummaryOpen ? '#ffffff' : '#4338ca',
                              border: isSummaryOpen ? '1px solid #4f46e5' : '1px solid #c7d2fe',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px'
                            }}
                            title="Xem hoặc chỉnh sửa tóm tắt AI"
                          >
                            <Sparkles size={13} /> {isSummaryOpen ? 'Ẩn tóm tắt' : 'Xem / Sửa tóm tắt'}
                          </button>
                          <button
                            type="button"
                            disabled={isRegenerating}
                            onClick={() => onRegenerateLessonSummary?.(les)}
                            className="btn-secondary-db"
                            style={{
                              padding: '5px 10px',
                              fontSize: '12px',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              opacity: isRegenerating ? 0.6 : 1
                            }}
                            title="Yêu cầu AI tạo lại tóm tắt cho bài học này"
                          >
                            <RefreshCw size={13} /> Tạo lại tóm tắt
                          </button>
                          {approvalBadge.status === 'approved' && (
                            <>
                              <button
                                type="button"
                                onClick={() => void handleOpenPreviewSharedQuiz(les)}
                                className="btn-secondary-db"
                                data-testid={`btn-tutor-preview-quiz-${id}`}
                                style={{
                                  padding: '5px 10px',
                                  fontSize: '12px',
                                  background: '#eef2ff',
                                  color: '#4338ca',
                                  border: '1px solid #c7d2fe',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px'
                                }}
                                title="Xem nội dung câu hỏi & đáp án của Quiz chung"
                              >
                                <Eye size={13} /> Xem Quiz
                              </button>
                              <button
                                type="button"
                                disabled={regeneratingQuizLessonId === id}
                                onClick={() => void handleRegenerateSharedQuiz(les)}
                                className="btn-secondary-db"
                                style={{
                                  padding: '5px 10px',
                                  fontSize: '12px',
                                  background: '#faf5ff',
                                  color: '#6d28d9',
                                  border: '1px solid #ddd6fe',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                  opacity: regeneratingQuizLessonId === id ? 0.6 : 1
                                }}
                                title="Tạo hoặc làm mới đề Quiz dùng chung cho tất cả học viên ở bài này"
                              >
                                <Target size={13} />{' '}
                                {regeneratingQuizLessonId === id
                                  ? 'Đang sinh Quiz...'
                                  : sharedQuizzesById[id]
                                    ? 'Tạo lại Quiz'
                                    : 'Sinh Quiz chung'}
                              </button>
                            </>
                          )}
                          {les.video_url && (
                            <a
                              href={les.video_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{
                                fontSize: '12px',
                                color: '#4f46e5',
                                fontWeight: 600,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                textDecoration: 'none',
                                background: 'rgba(99, 102, 241, 0.08)',
                                padding: '5px 10px',
                                borderRadius: '6px'
                              }}
                            >
                              Xem Video <ExternalLink size={13} />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => (isBeingEdited ? onCancelEdit?.() : onEditLesson?.(les))}
                            className="btn-secondary-db"
                            style={{
                              padding: '5px 10px',
                              fontSize: '12px',
                              background: isBeingEdited ? '#7c3aed' : 'rgba(99, 102, 241, 0.1)',
                              color: isBeingEdited ? '#ffffff' : '#4f46e5',
                              border: isBeingEdited ? '1px solid #7c3aed' : '1px solid rgba(99, 102, 241, 0.2)'
                            }}
                            title={isBeingEdited ? 'Đóng form chỉnh sửa' : 'Sửa bài giảng này'}
                          >
                            <Edit2 size={13} /> {isBeingEdited ? 'Đóng sửa' : 'Sửa'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteLesson(id, les.title)}
                            className="btn-action-danger"
                            style={{ padding: '5px 10px', fontSize: '12px' }}
                            title="Xóa bài giảng này"
                          >
                            <Trash2 size={13} /> Xóa
                          </button>
                        </div>
                      </div>

                      {approvalBadge.status === 'rejected' && les.rejection_reason && (
                        <div style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          fontSize: '12px',
                          color: '#991b1b',
                          background: '#fef2f2',
                          border: '1px solid #fecaca',
                          padding: '7px 10px',
                          borderRadius: '6px'
                        }}>
                          <AlertCircle size={14} style={{ flexShrink: 0 }} />
                          <span><strong>Lý do Admin từ chối:</strong> {les.rejection_reason}</span>
                        </div>
                      )}

                      {badge.status === 'failed' && les.summary_error && (
                        <div style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          fontSize: '12px',
                          color: '#b91c1c',
                          background: '#fef2f2',
                          padding: '6px 10px',
                          borderRadius: '6px'
                        }}>
                          <AlertCircle size={14} />
                          <span>{les.summary_error}</span>
                        </div>
                      )}

                      {isBeingEdited && (
                        <div className="lesson-inline-edit-form">
                          {renderLessonMutationForm(true)}
                        </div>
                      )}

                      {isSummaryOpen && activeSummaryLesson && (
                        <div
                          className="lesson-inline-summary-editor"
                          style={{
                            marginTop: '4px',
                            background: '#ffffff',
                            border: '1px solid #c7d2fe',
                            borderRadius: '10px',
                            padding: '16px 18px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '12px'
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <Sparkles size={17} style={{ color: '#4f46e5' }} />
                              <h4 style={{ margin: 0, fontSize: '14.5px', fontWeight: 700, color: '#1e1b4b' }}>
                                {`Xem / Sửa tóm tắt AI: ${activeSummaryLesson.title}`}
                              </h4>
                            </div>
                            <button
                              type="button"
                              onClick={onCloseLessonSummary}
                              className="btn-secondary-db"
                              style={{ padding: '4px 10px', fontSize: '12px' }}
                            >
                              Đóng panel
                            </button>
                          </div>

                          {isLoadingSummary ? (
                            <div style={{ padding: '18px', textAlign: 'center', color: '#4f46e5', fontSize: '13.5px' }}>
                              Đang tải dữ liệu tóm tắt AI...
                            </div>
                          ) : (
                            <form onSubmit={onSaveLessonSummary} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                              {activeSummaryLesson.summary_status === 'processing' && (
                                <div style={{ padding: '8px 12px', borderRadius: '8px', background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1d4ed8', fontSize: '13px' }}>
                                  ⏳ AI đang trích xuất văn bản & tóm tắt video ở nền. Bảng trạng thái sẽ tự cập nhật mỗi 5 giây.
                                </div>
                              )}

                              {activeSummaryLesson.summary_status === 'failed' && activeSummaryLesson.summary_error && (
                                <div style={{ padding: '8px 12px', borderRadius: '8px', background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', fontSize: '13px' }}>
                                  <strong>Lý do lỗi AI:</strong> {activeSummaryLesson.summary_error}
                                </div>
                              )}

                              <div className="form-group-db">
                                <label>Tóm tắt tổng quan buổi học (Overview) *</label>
                                <textarea
                                  rows={3}
                                  value={summaryOverviewDraft}
                                  onChange={(e) => setSummaryOverviewDraft?.(e.target.value)}
                                  placeholder="Nhập đoạn tóm tắt tổng quan nội dung bài giảng..."
                                />
                              </div>

                              <div className="form-group-db">
                                <label>Kiến thức trọng tâm (mỗi dòng 1 ý)</label>
                                <textarea
                                  rows={4}
                                  value={summaryKeyPointsDraft}
                                  onChange={(e) => setSummaryKeyPointsDraft?.(e.target.value)}
                                  placeholder="VD:&#10;Định nghĩa đạo hàm tại một điểm&#10;Công thức đạo hàm hàm hợp"
                                />
                              </div>

                              <div className="form-group-db">
                                <label>Từ khóa chuyên môn (phân cách bằng dấu phẩy)</label>
                                <input
                                  type="text"
                                  value={summaryKeywordsDraft}
                                  onChange={(e) => setSummaryKeywordsDraft?.(e.target.value)}
                                  placeholder="VD: đạo hàm, tiếp tuyến, hàm hợp"
                                />
                              </div>

                              <div className="form-group-db">
                                <label style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                  <FileText size={14} /> Văn bản bài giảng trích xuất (Transcript)
                                </label>
                                <textarea
                                  rows={5}
                                  value={summaryTranscriptDraft}
                                  onChange={(e) => setSummaryTranscriptDraft?.(e.target.value)}
                                  placeholder="Transcript nội dung video..."
                                />
                              </div>

                              <div style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                gap: '10px',
                                flexWrap: 'wrap',
                                paddingTop: '6px',
                                borderTop: '1px solid #e2e8f0'
                              }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                  <input
                                    type="file"
                                    accept="video/*,audio/*,.mp4,.mov,.webm,.mkv,.mp3,.wav,.m4a,.ogg"
                                    onChange={(e) => setSummaryRegenerateFile?.(e.target.files?.[0] || null)}
                                    style={{ fontSize: '12px' }}
                                    title="Đính kèm file mới nếu cần tạo lại tóm tắt từ file"
                                  />
                                  <button
                                    type="button"
                                    className="btn-secondary-db"
                                    disabled={regeneratingLessonId === activeSummaryLesson.lesson_id}
                                    onClick={() =>
                                      onRegenerateLessonSummary?.(activeSummaryLesson, summaryRegenerateFile)
                                    }
                                    style={{ padding: '6px 12px', fontSize: '12.5px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                                  >
                                    <RefreshCw size={13} /> Tạo lại tóm tắt
                                  </button>
                                </div>

                                <button
                                  type="submit"
                                  className="btn-primary-db"
                                  disabled={isSavingSummary}
                                  style={{ padding: '7px 14px', fontSize: '13px' }}
                                >
                                  {isSavingSummary ? 'Đang lưu...' : 'Lưu chỉnh sửa tóm tắt'}
                                </button>
                              </div>
                            </form>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: '24px', background: 'var(--bg-dashboard)', borderRadius: '10px', color: 'var(--text-light)', fontSize: '13px' }}>
                Chưa có bài giảng video nào trong khóa này. Hãy điền đường dẫn Video bài giảng ở trên để tải bài học đầu tiên!
              </div>
            )}
          </div>
        </div>

        <div className="modal-actions" style={{ marginTop: '16px' }}>
          <button type="button" className="btn-secondary-db" onClick={onClose}>Đóng</button>
        </div>
      </div>

      <LessonQuizPreviewModal
        isOpen={Boolean(previewQuizTarget)}
        onClose={() => setPreviewQuizTarget(null)}
        lessonTitle={previewQuizTarget?.lessonTitle}
        quiz={previewQuizTarget?.quiz ?? null}
        isLoading={isLoadingPreviewQuiz}
        isRegenerating={
          Boolean(previewQuizTarget?.lessonId) &&
          regeneratingQuizLessonId === previewQuizTarget?.lessonId
        }
        onRegenerate={
          previewQuizTarget
            ? () => {
                const targetLesson = lessons.find(
                  (item) => (item.lesson_id || '') === previewQuizTarget.lessonId
                );
                if (targetLesson) {
                  void handleRegenerateSharedQuiz(targetLesson);
                }
              }
            : undefined
        }
      />
    </div>
  );
};
