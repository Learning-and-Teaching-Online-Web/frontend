import React, { useEffect, useState } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import { adminApi } from '../../services/adminApi';
import { isDuplicateRequestError } from '../../services/axiosClient';
import { useActionLock } from '../../hooks/useActionLock';
import {
  Search,
  Eye,
  EyeOff,
  Trash2,
  X,
  BookOpen,
  ExternalLink,
  Video,
  CheckCircle2,
  XCircle,
  Sparkles,
  Clock
} from 'lucide-react';
import { toast } from 'react-toastify';

interface DocumentItem {
  doc_id: string;
  title: string;
  type: string;
  url: string;
  description?: string | null;
  created_at: string;
}

interface LessonSummaryOverview {
  overview?: string;
  key_points?: string[];
  keywords?: string[];
}

interface CourseLessonAdminItem {
  lesson_id: string;
  course_id: string;
  title: string;
  description?: string | null;
  video_url?: string | null;
  order_index?: number;
  approval_status: 'pending' | 'approved' | 'rejected';
  rejection_reason?: string | null;
  reviewed_at?: string | null;
  summary_status?: string;
  has_ai_summary?: boolean;
  ai_summary?: LessonSummaryOverview | null;
  created_at: string;
  course?: {
    course_id: string;
    title: string;
    status: string;
    price: number;
    subject: string;
    tutor_name: string;
    tutor_email: string;
  } | null;
}

interface CourseItem {
  course_id: string;
  title: string;
  subject: string;
  type?: 'online' | 'video' | 'offline';
  description?: string | null;
  price: string;
  level?: string | null;
  total_sessions?: number | null;
  session_duration_minutes?: number | null;
  thumbnail_url?: string | null;
  status: 'draft' | 'published' | 'hidden' | 'archived';
  documents?: DocumentItem[];
  lessons?: CourseLessonAdminItem[];
  tutor: {
    verified_status?: 'pending' | 'approved' | 'rejected';
    user: {
      full_name: string;
      email: string;
      avatar_url?: string | null;
    };
  };
  created_at: string;
}

function getYouTubeEmbedUrl(url?: string | null): string | null {
  if (!url) return null;
  if (url.includes('youtube.com/watch?v=')) {
    const videoId = url.split('v=')[1]?.split('&')[0];
    return videoId ? `https://www.youtube.com/embed/${videoId}` : null;
  }
  if (url.includes('youtu.be/')) {
    const videoId = url.split('youtu.be/')[1]?.split('?')[0];
    return videoId ? `https://www.youtube.com/embed/${videoId}` : null;
  }
  return null;
}

function getApprovalBadgeMeta(status?: string) {
  switch (status) {
    case 'approved':
      return { label: 'Đã duyệt', cls: 'success' };
    case 'rejected':
      return { label: 'Bị từ chối', cls: 'danger' };
    default:
      return { label: 'Chờ duyệt', cls: 'warning' };
  }
}

const CourseModeration: React.FC = () => {
  const [activeSubTab, setActiveSubTab] = useState<'courses' | 'lessons'>('courses');

  // Courses tab state
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [selectedCourse, setSelectedCourse] = useState<CourseItem | null>(null);

  // Video Lessons moderation tab state
  const [lessons, setLessons] = useState<CourseLessonAdminItem[]>([]);
  const [lessonTotal, setLessonTotal] = useState(0);
  const [lessonCounts, setLessonCounts] = useState({ pending: 0, approved: 0, rejected: 0 });
  const [lessonsLoading, setLessonsLoading] = useState(false);
  const [lessonPage, setLessonPage] = useState(1);
  const [lessonSearch, setLessonSearch] = useState('');
  const [lessonStatusFilter, setLessonStatusFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending');
  const [reviewModalLesson, setReviewModalLesson] = useState<CourseLessonAdminItem | null>(null);
  const [rejectionReasonDraft, setRejectionReasonDraft] = useState('');
  const [isReviewSubmitting, setIsReviewSubmitting] = useState(false);
  const { isLocked, runWithLock } = useActionLock();

  const fetchCourses = async () => {
    setLoading(true);
    try {
      const response = await adminApi.getCourses({
        search: search || undefined,
        status: status || undefined,
        page,
        limit: 10
      });
      if (response.success) {
        setCourses(response.courses);
        setTotal(response.total);
        if (selectedCourse) {
          const refreshed = response.courses.find(
            (c: CourseItem) => c.course_id === selectedCourse.course_id
          );
          if (refreshed) setSelectedCourse(refreshed);
        }
      } else {
        toast.error(response.error || 'Lấy danh sách khóa học thất bại.');
      }
    } catch {
      toast.error('Lỗi kết nối máy chủ.');
    } finally {
      setLoading(false);
    }
  };

  const fetchVideoLessons = async () => {
    setLessonsLoading(true);
    try {
      const response = await adminApi.getVideoLessons({
        approvalStatus: lessonStatusFilter === 'all' ? undefined : lessonStatusFilter,
        search: lessonSearch || undefined,
        page: lessonPage,
        limit: 10
      });
      if (response.success) {
        setLessons(response.lessons || []);
        setLessonTotal(response.total || 0);
        if (response.counts) {
          setLessonCounts(response.counts);
        }
      } else {
        toast.error(response.error || 'Lấy danh sách bài giảng video thất bại.');
      }
    } catch {
      toast.error('Lỗi kết nối máy chủ khi tải bài giảng video.');
    } finally {
      setLessonsLoading(false);
    }
  };

  useEffect(() => {
    fetchCourses();
  }, [page, status]);

  useEffect(() => {
    fetchVideoLessons();
  }, [lessonPage, lessonStatusFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchCourses();
  };

  const handleLessonSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLessonPage(1);
    fetchVideoLessons();
  };

  const handleChangeStatus = async (courseId: string, newStatus: 'draft' | 'published' | 'hidden' | 'archived') => {
    await runWithLock(`course-status-${courseId}`, async () => {
      try {
        const response = await adminApi.updateCourseStatus(courseId, newStatus);
        if (response.success) {
          toast.success('Đã cập nhật trạng thái khóa học thành công!');
          if (selectedCourse?.course_id === courseId) {
            setSelectedCourse({ ...selectedCourse, status: newStatus });
          }
          fetchCourses();
        } else {
          toast.error(response.error || 'Lỗi cập nhật trạng thái.');
        }
      } catch (error: any) {
        if (isDuplicateRequestError(error)) return;
        toast.error(error?.response?.data?.error || 'Lỗi kết nối máy chủ.');
      }
    });
  };

  const openLessonReviewModal = (lesson: CourseLessonAdminItem, parentCourse?: CourseItem) => {
    setReviewModalLesson({
      ...lesson,
      course: lesson.course || (parentCourse
        ? {
            course_id: parentCourse.course_id,
            title: parentCourse.title,
            status: parentCourse.status,
            price: Number(parentCourse.price),
            subject: parentCourse.subject,
            tutor_name:
              parentCourse.tutor?.user?.full_name ||
              parentCourse.tutor?.user?.email?.split('@')[0] ||
              'Gia sư',
            tutor_email: parentCourse.tutor?.user?.email || ''
          }
        : null)
    });
    setRejectionReasonDraft(lesson.rejection_reason || '');
  };

  const handleSubmitLessonReview = async (
    lessonId: string,
    decision: 'approved' | 'rejected',
    explicitReason?: string
  ) => {
    const reason = (explicitReason ?? rejectionReasonDraft).trim();
    if (decision === 'rejected' && !reason) {
      toast.error('Vui lòng nhập lý do từ chối để gia sư biết cần sửa video như thế nào.');
      return;
    }

    await runWithLock(`lesson-review-${lessonId}`, async () => {
      setIsReviewSubmitting(true);
      try {
        const res = await adminApi.reviewLesson(lessonId, decision, reason || undefined);
        if (res.success) {
          toast.success(
            res.message ||
              (decision === 'approved' ? 'Đã duyệt bài giảng video!' : 'Đã từ chối bài giảng video.')
          );
          if (res.course_reverted_to_draft) {
            toast.warning(
              'Khóa học Video đã tự động chuyển về Bản nháp do không còn bài giảng nào được duyệt.'
            );
          }
          setReviewModalLesson(null);
          setRejectionReasonDraft('');
          fetchVideoLessons();
          fetchCourses();
        } else {
          toast.error(res.error || 'Không thể cập nhật kiểm duyệt bài giảng.');
        }
      } catch (error: any) {
        if (isDuplicateRequestError(error)) return;
        toast.error(error?.response?.data?.error || 'Lỗi khi duyệt bài giảng video.');
      } finally {
        setIsReviewSubmitting(false);
      }
    });
  };

  const formatPrice = (value: string | number) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(Number(value));
  };

  const totalPages = Math.ceil(total / 10);
  const lessonTotalPages = Math.ceil(lessonTotal / 10);

  return (
    <AdminLayout title="Kiểm duyệt & Quản lý khóa học">
      {/* Sub-navigation between Courses and Video Lessons Queue */}
      <div style={{ display: 'flex', gap: '10px', marginBottom: '16px', flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={() => setActiveSubTab('courses')}
          className={`admin-btn ${activeSubTab === 'courses' ? 'primary' : 'secondary'}`}
          style={{ gap: '8px' }}
        >
          <BookOpen size={16} />
          <span>Danh sách khóa học ({total})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveSubTab('lessons')}
          className={`admin-btn ${activeSubTab === 'lessons' ? 'primary' : 'secondary'}`}
          style={{ gap: '8px' }}
        >
          <Video size={16} />
          <span>Duyệt Video bài giảng</span>
          {lessonCounts.pending > 0 && (
            <span
              style={{
                background: activeSubTab === 'lessons' ? '#fff' : '#f59e0b',
                color: activeSubTab === 'lessons' ? '#4f46e5' : '#fff',
                fontSize: '11px',
                fontWeight: 700,
                padding: '1px 7px',
                borderRadius: '999px'
              }}
            >
              {lessonCounts.pending} chờ duyệt
            </span>
          )}
        </button>
      </div>

      {activeSubTab === 'courses' ? (
        <div className="admin-card">
          {/* Filters and Search */}
          <form onSubmit={handleSearchSubmit} className="admin-filters-bar">
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <input
                type="text"
                placeholder="Tìm kiếm Tên khóa học hoặc Môn học..."
                className="admin-search-input"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <button
                type="submit"
                style={{ position: 'absolute', right: '12px', background: 'none', border: 'none', color: 'var(--admin-text-muted)', cursor: 'pointer' }}
              >
                <Search size={18} />
              </button>
            </div>

            <select
              className="admin-select-filter"
              value={status}
              onChange={(e) => { setStatus(e.target.value); setPage(1); }}
            >
              <option value="">Tất cả trạng thái</option>
              <option value="draft">Bản nháp</option>
              <option value="published">Đang hiển thị (Public)</option>
              <option value="hidden">Bị ẩn (Private)</option>
              <option value="archived">Lưu trữ</option>
            </select>
          </form>

          {/* Courses list table */}
          {loading ? (
            <div style={{ color: 'var(--admin-text-muted)' }}>Đang tải danh sách khóa học...</div>
          ) : (
            <div className="admin-table-container">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Tên khóa học</th>
                    <th>Hình thức / Môn</th>
                    <th>Gia sư giảng dạy</th>
                    <th>Học phí</th>
                    <th>Trạng thái</th>
                    <th style={{ textAlign: 'right' }}>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {courses && courses.length > 0 ? (
                    courses.map((course) => {
                      const isVideo = course.type === 'video';
                      const lessonsList = course.lessons || [];
                      const approvedCnt = lessonsList.filter((l) => l.approval_status === 'approved').length;
                      const pendingCnt = lessonsList.filter((l) => l.approval_status === 'pending').length;

                      return (
                        <tr key={course.course_id}>
                          <td style={{ fontWeight: 600, maxWidth: '240px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {course.title}
                          </td>
                          <td>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                              <span>{course.subject}</span>
                              <span style={{ fontSize: '11px', color: 'var(--admin-text-muted)' }}>
                                {isVideo
                                  ? `📹 Video (${approvedCnt}/${lessonsList.length} bài đã duyệt${pendingCnt > 0 ? `, ${pendingCnt} chờ` : ''})`
                                  : '🔴 Live Online'}
                              </span>
                            </div>
                          </td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                              <span style={{ fontWeight: 550 }}>{course.tutor?.user?.full_name || course.tutor?.user?.email?.split('@')[0] || 'Gia sư'}</span>
                              {course.tutor?.verified_status !== 'approved' && (
                                <span className="admin-badge warning" style={{ fontSize: '10px', padding: '2px 6px' }} title="Tài khoản Gia sư chưa được Admin duyệt">
                                  {course.tutor?.verified_status === 'pending' ? 'GS Chờ duyệt' : 'GS Chưa duyệt'}
                                </span>
                              )}
                            </div>
                            <span style={{ display: 'block', fontSize: '11px', color: 'var(--admin-text-muted)' }}>{course.tutor?.user?.email}</span>
                          </td>
                          <td>{formatPrice(course.price)}</td>
                          <td>
                            <span className={`admin-badge ${
                              course.status === 'published' ? 'success' :
                              course.status === 'hidden' ? 'danger' :
                              course.status === 'draft' ? 'secondary' : 'warning'
                            }`}>
                              {course.status === 'published' ? 'Công khai' :
                               course.status === 'hidden' ? 'Bị ẩn' :
                               course.status === 'draft' ? 'Bản nháp' : 'Lưu trữ'}
                            </span>
                          </td>
                          <td>
                            <div className="admin-actions-cell" style={{ justifyContent: 'flex-end', gap: '6px' }}>
                              <button
                                onClick={() => setSelectedCourse(course)}
                                className="admin-btn sm secondary"
                                title="Xem chi tiết khóa học"
                                style={{ minWidth: '72px', justifyContent: 'center' }}
                              >
                                <Eye size={14} />
                                <span>Xem</span>
                              </button>

                              {course.status === 'published' ? (
                                <button
                                  type="button"
                                  disabled={isLocked(`course-status-${course.course_id}`)}
                                  onClick={() => handleChangeStatus(course.course_id, 'hidden')}
                                  className="admin-btn sm danger"
                                  title="Ẩn khóa học"
                                  style={{ minWidth: '72px', justifyContent: 'center' }}
                                >
                                  <EyeOff size={14} />
                                  <span>{isLocked(`course-status-${course.course_id}`) ? '...' : 'Ẩn'}</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={isLocked(`course-status-${course.course_id}`)}
                                  onClick={() => handleChangeStatus(course.course_id, 'published')}
                                  className="admin-btn sm success"
                                  title="Duyệt công khai khóa học"
                                  style={{ minWidth: '72px', justifyContent: 'center' }}
                                >
                                  <Eye size={14} />
                                  <span>{isLocked(`course-status-${course.course_id}`) ? '...' : 'Hiện'}</span>
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={isLocked(`course-status-${course.course_id}`)}
                                onClick={() => handleChangeStatus(course.course_id, 'archived')}
                                className="admin-btn sm secondary"
                                title="Lưu trữ khóa học"
                                style={{ width: '30px', height: '30px', padding: 0, justifyContent: 'center' }}
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', color: 'var(--admin-text-muted)', padding: '30px' }}>
                        Không có khóa học nào được tìm thấy.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="admin-pagination">
              <button disabled={page === 1} onClick={() => setPage(p => Math.max(p - 1, 1))} className="admin-page-btn">
                Trang trước
              </button>
              <span className="admin-page-info">
                Trang {page} / {totalPages} (Tổng số {total} khóa học)
              </span>
              <button disabled={page === totalPages} onClick={() => setPage(p => Math.min(p + 1, totalPages))} className="admin-page-btn">
                Trang sau
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="admin-card">
          <form onSubmit={handleLessonSearchSubmit} className="admin-filters-bar">
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <input
                type="text"
                placeholder="Tìm tên bài giảng, khóa học hoặc gia sư..."
                className="admin-search-input"
                value={lessonSearch}
                onChange={(e) => setLessonSearch(e.target.value)}
              />
              <button
                type="submit"
                style={{ position: 'absolute', right: '12px', background: 'none', border: 'none', color: 'var(--admin-text-muted)', cursor: 'pointer' }}
              >
                <Search size={18} />
              </button>
            </div>

            <select
              className="admin-select-filter"
              value={lessonStatusFilter}
              onChange={(e) => {
                setLessonStatusFilter(e.target.value as 'pending' | 'approved' | 'rejected' | 'all');
                setLessonPage(1);
              }}
            >
              <option value="pending">Chờ duyệt ({lessonCounts.pending})</option>
              <option value="approved">Đã duyệt ({lessonCounts.approved})</option>
              <option value="rejected">Bị từ chối ({lessonCounts.rejected})</option>
              <option value="all">Tất cả ({lessonCounts.pending + lessonCounts.approved + lessonCounts.rejected})</option>
            </select>
          </form>

          {lessonsLoading ? (
            <div style={{ color: 'var(--admin-text-muted)' }}>Đang tải danh sách video bài giảng...</div>
          ) : (
            <div className="admin-table-container">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Bài giảng Video</th>
                    <th>Khóa học & Gia sư</th>
                    <th>Tóm tắt AI</th>
                    <th>Trạng thái duyệt</th>
                    <th style={{ textAlign: 'right' }}>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {lessons.length > 0 ? (
                    lessons.map((lesson) => {
                      const approvalMeta = getApprovalBadgeMeta(lesson.approval_status);
                      return (
                        <tr key={lesson.lesson_id}>
                          <td style={{ maxWidth: '260px' }}>
                            <div style={{ fontWeight: 600, color: '#0f172a' }}>{lesson.title}</div>
                            {lesson.description && (
                              <div style={{ fontSize: '12px', color: 'var(--admin-text-muted)', marginTop: '2px' }}>
                                {lesson.description}
                              </div>
                            )}
                            {lesson.rejection_reason && lesson.approval_status === 'rejected' && (
                              <div style={{ fontSize: '11.5px', color: '#dc2626', marginTop: '4px' }}>
                                Lý do từ chối: {lesson.rejection_reason}
                              </div>
                            )}
                          </td>
                          <td>
                            <div style={{ fontWeight: 600, fontSize: '13.5px' }}>
                              {lesson.course?.title || 'Khóa học'}
                            </div>
                            <div style={{ fontSize: '12px', color: 'var(--admin-text-muted)' }}>
                              {lesson.course?.tutor_name} ({lesson.course?.tutor_email})
                            </div>
                          </td>
                          <td>
                            {lesson.has_ai_summary ? (
                              <span className="admin-badge success" style={{ fontSize: '11px' }}>
                                <Sparkles size={11} /> Có tóm tắt AI
                              </span>
                            ) : lesson.summary_status === 'processing' ? (
                              <span className="admin-badge secondary" style={{ fontSize: '11px' }}>
                                <Clock size={11} /> Đang tóm tắt
                              </span>
                            ) : (
                              <span className="admin-badge secondary" style={{ fontSize: '11px' }}>
                                Chưa có
                              </span>
                            )}
                          </td>
                          <td>
                            <span className={`admin-badge ${approvalMeta.cls}`}>
                              {approvalMeta.label}
                            </span>
                          </td>
                          <td>
                            <div className="admin-actions-cell" style={{ justifyContent: 'flex-end', gap: '6px' }}>
                              <button
                                type="button"
                                onClick={() => openLessonReviewModal(lesson)}
                                className="admin-btn sm secondary"
                                title="Xem video và kiểm duyệt chi tiết"
                              >
                                <Eye size={14} />
                                <span>Xem & Duyệt</span>
                              </button>
                              {lesson.approval_status !== 'approved' && (
                                <button
                                  type="button"
                                  disabled={isReviewSubmitting}
                                  onClick={() => handleSubmitLessonReview(lesson.lesson_id, 'approved')}
                                  className="admin-btn sm success"
                                  title="Duyệt nhanh video bài giảng"
                                >
                                  <CheckCircle2 size={14} />
                                  <span>Duyệt</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={5} style={{ textAlign: 'center', color: 'var(--admin-text-muted)', padding: '30px' }}>
                        Không có bài giảng video nào ở trạng thái này.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {lessonTotalPages > 1 && (
            <div className="admin-pagination">
              <button
                disabled={lessonPage === 1}
                onClick={() => setLessonPage((p) => Math.max(p - 1, 1))}
                className="admin-page-btn"
              >
                Trang trước
              </button>
              <span className="admin-page-info">
                Trang {lessonPage} / {lessonTotalPages} (Tổng {lessonTotal} bài giảng)
              </span>
              <button
                disabled={lessonPage === lessonTotalPages}
                onClick={() => setLessonPage((p) => Math.min(p + 1, lessonTotalPages))}
                className="admin-page-btn"
              >
                Trang sau
              </button>
            </div>
          )}
        </div>
      )}

      {/* COURSE DETAIL MODAL */}
      {selectedCourse && (
        <div className="modal-overlay">
          <div className="modal-card" style={{ maxWidth: '760px', width: '95%', maxHeight: '88vh', display: 'flex', flexDirection: 'column', background: '#fff', borderRadius: '16px', padding: 0, overflow: 'hidden' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #e2e8f0', padding: '18px 24px', flexShrink: 0 }}>
              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 700 }}>Chi tiết Khóa học</h3>
              <button onClick={() => setSelectedCourse(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}>
                <X size={20} />
              </button>
            </div>

            <div style={{ padding: '20px 24px', overflowY: 'auto', flex: 1 }}>
              {/* Header info */}
              <div style={{ display: 'flex', gap: '16px', marginBottom: '20px' }}>
                <img
                  src={selectedCourse.thumbnail_url || 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=500'}
                  alt={selectedCourse.title}
                  style={{ width: '120px', height: '80px', borderRadius: '8px', objectFit: 'cover', border: '1px solid #e2e8f0' }}
                />
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '4px', flexWrap: 'wrap' }}>
                    <span className="admin-badge primary" style={{ fontSize: '11px' }}>{selectedCourse.subject}</span>
                    <span className="admin-badge secondary" style={{ fontSize: '11px' }}>
                      {selectedCourse.type === 'video' ? 'Khóa học Video' : 'Online Live'}
                    </span>
                    <span className={`admin-badge ${
                      selectedCourse.status === 'published' ? 'success' :
                      selectedCourse.status === 'hidden' ? 'danger' :
                      selectedCourse.status === 'draft' ? 'secondary' : 'warning'
                    }`}>
                      {selectedCourse.status === 'published' ? 'Công khai' :
                       selectedCourse.status === 'hidden' ? 'Bị ẩn' :
                       selectedCourse.status === 'draft' ? 'Bản nháp' : 'Lưu trữ'}
                    </span>
                  </div>
                  <h4 style={{ margin: '0 0 6px 0', fontSize: '18px', color: '#0f172a' }}>{selectedCourse.title}</h4>
                  <div style={{ fontSize: '16px', fontWeight: 700, color: '#4f46e5' }}>
                    {formatPrice(selectedCourse.price)}
                  </div>
                </div>
              </div>

              {/* Description & Overview */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px', background: '#f8fafc', padding: '14px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                <div>
                  <span style={{ fontSize: '12px', color: '#64748b', display: 'block' }}>Gia sư phụ trách</span>
                  <strong style={{ fontSize: '14px', color: '#0f172a' }}>{selectedCourse.tutor?.user?.full_name || selectedCourse.tutor?.user?.email?.split('@')[0] || 'Gia sư'} ({selectedCourse.tutor?.user?.email})</strong>
                </div>
                <div>
                  <span style={{ fontSize: '12px', color: '#64748b', display: 'block' }}>Tổng số buổi / Thời lượng</span>
                  <strong style={{ fontSize: '14px', color: '#0f172a' }}>{selectedCourse.total_sessions || 1} buổi ({selectedCourse.session_duration_minutes || 60} phút/buổi)</strong>
                </div>
              </div>

              {selectedCourse.description && (
                <div style={{ marginBottom: '20px' }}>
                  <span style={{ fontSize: '12px', color: '#64748b', display: 'block', textTransform: 'uppercase', fontWeight: 600, marginBottom: '4px' }}>Mô tả khóa học</span>
                  <div style={{ fontSize: '14px', padding: '12px', background: '#fff', borderRadius: '8px', border: '1px solid #e2e8f0', color: '#334155', lineHeight: '1.6' }}>
                    {selectedCourse.description}
                  </div>
                </div>
              )}

              {/* Video Lessons Section (for Video Courses) */}
              {selectedCourse.type === 'video' && (
                <div style={{ marginBottom: '20px' }}>
                  <span style={{ fontSize: '13px', color: '#0f172a', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
                    <Video size={16} style={{ color: '#d97706' }} /> Danh sách Bài giảng Video ({selectedCourse.lessons?.length || 0})
                  </span>
                  {selectedCourse.lessons && selectedCourse.lessons.length > 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '240px', overflowY: 'auto' }}>
                      {selectedCourse.lessons.map((les, idx) => {
                        const meta = getApprovalBadgeMeta(les.approval_status);
                        return (
                          <div key={les.lesson_id || idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', padding: '10px 14px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0', flexWrap: 'wrap' }}>
                            <div style={{ flex: 1, minWidth: '200px' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                <span style={{ fontWeight: 600, fontSize: '13.5px', color: '#0f172a' }}>
                                  Bài {idx + 1}: {les.title}
                                </span>
                                <span className={`admin-badge ${meta.cls}`} style={{ fontSize: '11px' }}>{meta.label}</span>
                              </div>
                              {les.rejection_reason && les.approval_status === 'rejected' && (
                                <div style={{ fontSize: '11.5px', color: '#dc2626', marginTop: '3px' }}>
                                  Lý do từ chối: {les.rejection_reason}
                                </div>
                              )}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <button
                                type="button"
                                onClick={() => openLessonReviewModal(les, selectedCourse)}
                                className="admin-btn sm secondary"
                              >
                                <Eye size={13} /> Xem & Duyệt
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div style={{ fontSize: '13px', color: '#64748b', fontStyle: 'italic', padding: '8px 0' }}>
                      Khóa học Video chưa có bài giảng nào. Cần có ít nhất 1 bài giảng được duyệt trước khi công khai.
                    </div>
                  )}
                </div>
              )}

              {/* Curriculum Documents */}
              <div style={{ marginBottom: '8px' }}>
                <span style={{ fontSize: '13px', color: '#0f172a', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
                  <BookOpen size={16} style={{ color: '#4f46e5' }} /> Tài liệu đính kèm ({selectedCourse.documents?.length || 0})
                </span>

                {selectedCourse.documents && selectedCourse.documents.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '180px', overflowY: 'auto' }}>
                    {selectedCourse.documents.map((doc, idx) => (
                      <div key={doc.doc_id || idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: '14px', color: '#0f172a' }}>{idx + 1}. {doc.title}</div>
                          {doc.description && <div style={{ fontSize: '12px', color: '#64748b' }}>{doc.description}</div>}
                        </div>
                        <a href={doc.url} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#4f46e5', fontSize: '13px', fontWeight: 600, textDecoration: 'none' }}>
                          Mở file/link <ExternalLink size={14} />
                        </a>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ fontSize: '13px', color: '#64748b', fontStyle: 'italic', padding: '6px 0' }}>Không có tài liệu đính kèm.</div>
                )}
              </div>
            </div>

            {/* Actions */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', padding: '14px 24px', borderTop: '1px solid #e2e8f0', flexShrink: 0, background: '#fff' }}>
              {selectedCourse.status === 'published' ? (
                <button onClick={() => handleChangeStatus(selectedCourse.course_id, 'hidden')} className="admin-btn sm danger">
                  <EyeOff size={14} /> Ẩn khóa học
                </button>
              ) : (
                <button onClick={() => handleChangeStatus(selectedCourse.course_id, 'published')} className="admin-btn sm success">
                  <Eye size={14} /> Duyệt công khai
                </button>
              )}
              <button onClick={() => setSelectedCourse(null)} className="admin-btn sm secondary">Đóng</button>
            </div>
          </div>
        </div>
      )}

      {/* VIDEO LESSON REVIEW MODAL */}
      {reviewModalLesson && (
        <div className="modal-overlay" style={{ zIndex: 1100 }}>
          <div className="modal-card" style={{ maxWidth: '760px', width: '95%', maxHeight: '90vh', display: 'flex', flexDirection: 'column', background: '#fff', borderRadius: '16px', padding: 0, overflow: 'hidden' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #e2e8f0', padding: '16px 22px', flexShrink: 0 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 700, color: '#0f172a' }}>
                  Kiểm duyệt Video bài giảng
                </h3>
                <span style={{ fontSize: '12.5px', color: '#64748b' }}>
                  {reviewModalLesson.course?.title} — {reviewModalLesson.course?.tutor_name}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setReviewModalLesson(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ padding: '18px 22px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>
                    {reviewModalLesson.title}
                  </div>
                  {reviewModalLesson.description && (
                    <div style={{ fontSize: '13px', color: '#475569', marginTop: '3px' }}>
                      {reviewModalLesson.description}
                    </div>
                  )}
                </div>
                <span className={`admin-badge ${getApprovalBadgeMeta(reviewModalLesson.approval_status).cls}`}>
                  {getApprovalBadgeMeta(reviewModalLesson.approval_status).label}
                </span>
              </div>

              {getYouTubeEmbedUrl(reviewModalLesson.video_url) ? (
                <div style={{ position: 'relative', paddingBottom: '52%', height: 0, overflow: 'hidden', borderRadius: '10px', background: '#000' }}>
                  <iframe
                    src={getYouTubeEmbedUrl(reviewModalLesson.video_url)!}
                    title={reviewModalLesson.title}
                    style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', border: 0 }}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              ) : reviewModalLesson.video_url ? (
                <div style={{ padding: '14px', background: '#f8fafc', borderRadius: '10px', border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                  <span style={{ fontSize: '13px', color: '#334155', wordBreak: 'break-all' }}>
                    Link video: {reviewModalLesson.video_url}
                  </span>
                  <a
                    href={reviewModalLesson.video_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="admin-btn sm primary"
                    style={{ flexShrink: 0, textDecoration: 'none' }}
                  >
                    Mở video <ExternalLink size={14} />
                  </a>
                </div>
              ) : null}

              {reviewModalLesson.ai_summary?.overview && (
                <div style={{ padding: '12px 14px', background: '#eef2ff', border: '1px solid #c7d2fe', borderRadius: '10px' }}>
                  <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#3730a3', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                    <Sparkles size={14} /> Tóm tắt AI để kiểm tra nhanh nội dung
                  </div>
                  <p style={{ margin: '0 0 8px 0', fontSize: '13px', color: '#1e1b4b', lineHeight: 1.5 }}>
                    {reviewModalLesson.ai_summary.overview}
                  </p>
                  {Array.isArray(reviewModalLesson.ai_summary.key_points) && reviewModalLesson.ai_summary.key_points.length > 0 && (
                    <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '12.5px', color: '#312e81' }}>
                      {reviewModalLesson.ai_summary.key_points.map((pt, idx) => (
                        <li key={idx}>{pt}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>
                  Lý do từ chối (bắt buộc nếu chọn Từ chối để gia sư sửa video khác)
                </label>
                <textarea
                  rows={3}
                  value={rejectionReasonDraft}
                  onChange={(e) => setRejectionReasonDraft(e.target.value)}
                  placeholder="VD: Âm thanh quá nhỏ, video chưa đúng chủ đề bài học hoặc chứa nội dung không phù hợp..."
                  style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13.5px', resize: 'vertical' }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', padding: '14px 22px', borderTop: '1px solid #e2e8f0', flexShrink: 0, background: '#fff' }}>
              <button
                type="button"
                onClick={() => setReviewModalLesson(null)}
                className="admin-btn sm secondary"
                disabled={isReviewSubmitting}
              >
                Đóng
              </button>
              <button
                type="button"
                disabled={isReviewSubmitting}
                onClick={() => handleSubmitLessonReview(reviewModalLesson.lesson_id, 'rejected')}
                className="admin-btn sm danger"
              >
                <XCircle size={14} /> Từ chối nội dung
              </button>
              <button
                type="button"
                disabled={isReviewSubmitting}
                onClick={() => handleSubmitLessonReview(reviewModalLesson.lesson_id, 'approved')}
                className="admin-btn sm success"
              >
                <CheckCircle2 size={14} /> Duyệt bài giảng
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};

export default CourseModeration;
