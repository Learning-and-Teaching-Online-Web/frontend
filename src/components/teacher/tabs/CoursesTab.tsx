import React, { useState, useMemo } from 'react';
import { Plus, Edit2, Trash2, BookOpen, Search } from 'lucide-react';
import {
  countCoursesByType,
  getCourseTypeBadgeLabel,
  isVideoCourseType,
  normalizeCourseFilterType
} from '../../../utils/courseType';
import { paginateItems } from '../../../utils/pagination';
import { Pagination } from '../../Pagination';

const TEACHER_COURSES_PAGE_SIZE = 6;

interface CoursesTabProps {
  courses: any[];
  formatVND: (n: number) => string;
  openCreateCourseModal: () => void;
  openEditCourseModal: (course: any) => void;
  openLessonsModal: (course: any) => void;
  openDocumentsModal: (course: any) => void;
  handleDeleteCourse: (courseId: string, title: string) => void;
  isActionLocked?: (key?: string) => boolean;
}

export const CoursesTab: React.FC<CoursesTabProps> = ({
  courses,
  formatVND,
  openCreateCourseModal,
  openEditCourseModal,
  openLessonsModal,
  openDocumentsModal,
  handleDeleteCourse,
  isActionLocked
}) => {
  const [filterType, setFilterType] = useState<'all' | 'online' | 'video'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState<number>(1);

  const filteredCourses = useMemo(() => {
    return courses.filter(course => {
      // Type Filter
      if (filterType !== 'all' && normalizeCourseFilterType(course.type) !== filterType) return false;

      // Search Query Filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesTitle = course.title?.toLowerCase().includes(q);
        const matchesSubject = course.subject?.toLowerCase().includes(q);
        if (!matchesTitle && !matchesSubject) return false;
      }

      return true;
    });
  }, [courses, filterType, searchQuery]);

  const pagination = useMemo(
    () => paginateItems(filteredCourses, currentPage, TEACHER_COURSES_PAGE_SIZE),
    [filteredCourses, currentPage]
  );

  const handleFilterChange = (nextFilter: 'all' | 'online' | 'video'): void => {
    setFilterType(nextFilter);
    setCurrentPage(1);
  };

  const handleSearchChange = (value: string): void => {
    setSearchQuery(value);
    setCurrentPage(1);
  };

  return (
    <div className="section-card">
      <div className="section-header" style={{ flexWrap: 'wrap', gap: '12px' }}>
        <h2>Khóa học của tôi ({courses.length})</h2>
        <button className="btn-primary-db" onClick={openCreateCourseModal}>
          <Plus size={16} /> Tạo khóa học mới
        </button>
      </div>

      {/* Filter & Search Bar for Tutor Dashboard */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '12px',
        marginBottom: '20px',
        background: '#f8fafc',
        padding: '12px 16px',
        borderRadius: '10px',
        border: '1px solid #e2e8f0'
      }}>
        {/* Quick Type Filter Tabs */}
        <div style={{ display: 'flex', gap: '6px' }}>
          <button
            onClick={() => handleFilterChange('all')}
            style={{
              padding: '6px 14px',
              borderRadius: '6px',
              border: filterType === 'all' ? '1px solid #4f46e5' : '1px solid #cbd5e1',
              background: filterType === 'all' ? '#4f46e5' : '#fff',
              color: filterType === 'all' ? '#fff' : '#475569',
              fontWeight: 600,
              fontSize: '13px',
              cursor: 'pointer'
            }}
          >
            Tất cả ({courses.length})
          </button>
          <button
            onClick={() => handleFilterChange('online')}
            style={{
              padding: '6px 14px',
              borderRadius: '6px',
              border: filterType === 'online' ? '1px solid #4f46e5' : '1px solid #cbd5e1',
              background: filterType === 'online' ? '#4f46e5' : '#fff',
              color: filterType === 'online' ? '#fff' : '#475569',
              fontWeight: 600,
              fontSize: '13px',
              cursor: 'pointer'
            }}
          >
            🔴 Online Live ({countCoursesByType(courses, 'online')})
          </button>
          <button
            onClick={() => handleFilterChange('video')}
            style={{
              padding: '6px 14px',
              borderRadius: '6px',
              border: filterType === 'video' ? '1px solid #d97706' : '1px solid #cbd5e1',
              background: filterType === 'video' ? '#d97706' : '#fff',
              color: filterType === 'video' ? '#fff' : '#475569',
              fontWeight: 600,
              fontSize: '13px',
              cursor: 'pointer'
            }}
          >
            📹 Video bài giảng ({countCoursesByType(courses, 'video')})
          </button>
        </div>

        {/* Search Bar */}
        <div style={{ position: 'relative', width: '240px' }}>
          <input
            type="text"
            placeholder="Tìm khóa học của bạn..."
            value={searchQuery}
            onChange={(e) => handleSearchChange(e.target.value)}
            style={{
              width: '100%',
              padding: '6px 28px 6px 12px',
              fontSize: '13px',
              borderRadius: '6px',
              border: '1px solid #cbd5e1',
              outline: 'none'
            }}
          />
          <Search size={15} style={{ position: 'absolute', right: '8px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
        </div>
      </div>

      {/* Course Cards Grid */}
      <div className="course-db-grid">
        {pagination.items.map(course => {
          const isVideo = isVideoCourseType(course.type);
          const lessonsArr = Array.isArray(course.lessons) ? course.lessons : [];
          const lessonsCount = lessonsArr.length > 0
            ? lessonsArr.length
            : (course.documents?.length || 0);
          const pendingLessonsCount = lessonsArr.filter(
            (l: any) => l.approval_status === 'pending'
          ).length;
          const rejectedLessonsCount = lessonsArr.filter(
            (l: any) => l.approval_status === 'rejected'
          ).length;

          return (
            <div className="course-db-card" key={course.course_id}>
              <div className="course-db-thumb">
                <img src={course.thumbnail_url || 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=500&auto=format&fit=crop&q=60'} alt={course.title} />
                <div className="course-db-badge" style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  <span className={`badge badge-${course.status}`}>
                    {course.status === 'published' ? 'Đang tuyển sinh' : course.status === 'draft' ? 'Bản nháp' : 'Đã ẩn'}
                  </span>
                  <span style={{
                    padding: '3px 8px',
                    borderRadius: '12px',
                    fontSize: '11px',
                    fontWeight: 700,
                    color: '#fff',
                    background: isVideo ? 'linear-gradient(135deg, #f59e0b, #d97706)' : 'linear-gradient(135deg, #6366f1, #4f46e5)'
                  }}>
                    {getCourseTypeBadgeLabel(course.type)}
                  </span>
                </div>
              </div>

              <div className="course-db-body">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="course-db-subject">{course.subject}</span>
                  <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 500 }}>
                    {isVideo ? '📹 Tự học qua Video' : '🔴 Live trực tuyến theo lịch'}
                  </span>
                </div>
                <h3 className="course-db-title" title={course.title}>{course.title}</h3>
                <div className="course-db-price">{Number(course.price) === 0 ? 'Miễn phí' : formatVND(Number(course.price))}</div>
                {isVideo && (pendingLessonsCount > 0 || rejectedLessonsCount > 0) && (
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '4px', marginBottom: '4px' }}>
                    {pendingLessonsCount > 0 && (
                      <span style={{ fontSize: '11px', background: '#fffbeb', color: '#b45309', border: '1px solid #fde68a', borderRadius: '999px', padding: '1px 8px', fontWeight: 600 }}>
                        ⏳ {pendingLessonsCount} video chờ duyệt
                      </span>
                    )}
                    {rejectedLessonsCount > 0 && (
                      <span style={{ fontSize: '11px', background: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca', borderRadius: '999px', padding: '1px 8px', fontWeight: 600 }}>
                        ✕ {rejectedLessonsCount} video bị từ chối
                      </span>
                    )}
                  </div>
                )}

                <div className="course-db-meta" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                  <div>
                    <span style={{ marginRight: '8px' }}>Lớp: {course.level || 'Cơ bản'}</span>
                    <span>{course.studentsCount || 0} học viên</span>
                  </div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      className="btn-secondary-db"
                      style={{ padding: '5px 10px', fontSize: '12px', background: isVideo ? 'rgba(217, 119, 6, 0.1)' : 'rgba(99, 102, 241, 0.1)', color: isVideo ? '#d97706' : '#4f46e5', border: isVideo ? '1px solid rgba(217, 119, 6, 0.2)' : '1px solid rgba(99, 102, 241, 0.2)' }}
                      onClick={() => {
                        if (isVideo) {
                          openLessonsModal(course);
                        } else {
                          openDocumentsModal(course);
                        }
                      }}
                      title="Quản lý các bài giảng video & tài liệu"
                    >
                      <BookOpen size={13} /> {isVideo ? `Bài giảng (${lessonsCount})` : `Tài liệu (${course.documents?.length || 0})`}
                    </button>
                    <button
                      className="btn-secondary-db"
                      style={{ padding: '5px 10px', fontSize: '12px' }}
                      onClick={() => openEditCourseModal(course)}
                    >
                      <Edit2 size={13} /> Sửa
                    </button>
                    <button
                      className="btn-action-danger"
                      style={{ padding: '5px 10px', fontSize: '12px' }}
                      disabled={Boolean(isActionLocked?.(`delete-course-${course.course_id}`))}
                      onClick={() => handleDeleteCourse(course.course_id, course.title)}
                    >
                      <Trash2 size={13} />{' '}
                      {isActionLocked?.(`delete-course-${course.course_id}`) ? 'Đang xóa...' : 'Xóa'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
        {filteredCourses.length === 0 && (
          <div style={{ gridColumn: '1/-1', textAlign: 'center', padding: '40px', color: 'var(--text-light)' }}>
            Không tìm thấy khóa học nào phù hợp với bộ lọc.
          </div>
        )}
      </div>

      <Pagination
        currentPage={pagination.currentPage}
        totalPages={pagination.totalPages}
        onPageChange={setCurrentPage}
      />
    </div>
  );
};
