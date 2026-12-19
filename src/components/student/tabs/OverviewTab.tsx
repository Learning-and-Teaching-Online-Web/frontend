import React, { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  ClipboardList,
  Clock,
  Edit3,
  MapPin,
  PlayCircle,
  Radio,
  User,
  Video,
  Wallet
} from 'lucide-react';
import type {
  StudentProfile,
  EnrolledCourse,
  ClassSession,
  QuizAttempt
} from '../../../data/mockStudentData';
import type { StudentClassRequest } from './ClassRequestsTab';
import { StatCard } from '../ui/StatCard';
import { formatGradeLevel } from '../../../utils/formatters';
import { isVideoCourseType, resolveLearnCourseAction } from '../../../utils/courseType';
import { resolveScheduleStatusBadge } from '../../../utils/scheduleStatusHelpers';
import {
  buildOverviewUrgentItems,
  countUpcomingLiveSessions,
  formatStudentLocation,
  getOfflineClassBriefStatus,
  pickFeaturedOfflineClasses
} from '../../../utils/studentOverviewHelpers';
import '../../../styles/student/OverviewTab.css';

interface OverviewTabProps {
  profile: StudentProfile;
  enrolledCourses: EnrolledCourse[];
  classSessions: ClassSession[];
  quizAttempts: QuizAttempt[];
  classRequests?: StudentClassRequest[];
  walletBalance?: number;
  nextSession: ClassSession | undefined;
  upcomingSessionsCount?: number;
  avgQuizScore: string;
  formatDate: (isoString: string) => string;
  formatTime: (isoString: string) => string;
  onTabChange?: (tab: string) => void;
  onJoinRoom?: (scheduleId: string) => void;
}

const formatWalletVnd = (amount: number): string =>
  `${new Intl.NumberFormat('vi-VN').format(Math.round(amount || 0))}đ`;

export const OverviewTab: React.FC<OverviewTabProps> = ({
  profile,
  enrolledCourses,
  classSessions,
  quizAttempts,
  classRequests = [],
  walletBalance = 0,
  nextSession,
  upcomingSessionsCount,
  avgQuizScore,
  formatDate,
  formatTime,
  onTabChange,
  onJoinRoom
}) => {
  const navigate = useNavigate();

  const resolvedUpcomingCount =
    typeof upcomingSessionsCount === 'number'
      ? upcomingSessionsCount
      : countUpcomingLiveSessions(classSessions);

  const urgentItems = useMemo(
    () => buildOverviewUrgentItems(classRequests, enrolledCourses),
    [classRequests, enrolledCourses]
  );

  const featuredOfflineClasses = useMemo(
    () => pickFeaturedOfflineClasses(classRequests, 2),
    [classRequests]
  );

  const nextSessionBadge = useMemo(() => {
    if (!nextSession) return null;
    return resolveScheduleStatusBadge({
      status: nextSession.status,
      startTime: nextSession.startTime,
      endTime: nextSession.endTime,
      upcomingLabel: 'Sắp diễn ra'
    });
  }, [nextSession]);

  const handleJoinNextSession = () => {
    if (!nextSession) return;
    const scheduleId = nextSession.schedule_id || nextSession.session_id;
    if (onJoinRoom && scheduleId) {
      onJoinRoom(scheduleId);
    } else if (scheduleId) {
      navigate(`/classroom/${scheduleId}`);
    }
  };

  const handleOpenCourse = (course: EnrolledCourse) => {
    const action = resolveLearnCourseAction(course);
    if (action.canNavigate) {
      navigate(action.path);
      return;
    }
    if (onTabChange) {
      onTabChange('courses');
      return;
    }
    if (course.course_id) {
      navigate(`/courses/${course.course_id}`);
    }
  };

  return (
    <div className="overview-tab">
      <div className="content-header">
        <div>
          <h2>Xin chào, {profile.fullName || 'Học viên'}!</h2>
          <p className="overview-subtitle">
            Theo dõi nhanh tiến độ khóa học, lịch học trực tuyến, lớp gia sư Offline và số dư ví của bạn.
          </p>
        </div>
        <div className="overview-joined-at">
          Thành viên từ: {profile.joinedAt ? formatDate(profile.joinedAt) : '—'}
        </div>
      </div>

      {/* Urgent Action Banner (only shown when there are actionable items) */}
      {urgentItems.length > 0 && (
        <div className="overview-urgent-stack">
          {urgentItems.map((item) => (
            <div
              key={item.id}
              className={`overview-urgent-banner ${item.severity === 'warning' ? 'is-warning' : 'is-info'}`}
            >
              <div className="overview-urgent-content">
                <AlertCircle size={18} className="overview-urgent-icon" />
                <div>
                  <div className="overview-urgent-title">{item.title}</div>
                  <div className="overview-urgent-desc">{item.description}</div>
                </div>
              </div>
              {onTabChange && (
                <button
                  type="button"
                  className="overview-urgent-btn"
                  onClick={() => onTabChange(item.targetTab)}
                >
                  <span>{item.actionLabel}</span>
                  <ArrowRight size={14} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* 4 Real, Clickable KPI Cards */}
      <div className="stats-grid">
        <StatCard
          icon={<BookOpen size={22} />}
          colorClass="courses"
          label="Khóa học đang học"
          value={`${enrolledCourses.length} Khóa`}
          onClick={onTabChange ? () => onTabChange('courses') : undefined}
          title="Xem danh sách khóa học của tôi"
        />
        <StatCard
          icon={<Calendar size={22} />}
          colorClass="lessons"
          label="Buổi học sắp tới"
          value={`${resolvedUpcomingCount} Buổi`}
          onClick={onTabChange ? () => onTabChange('schedule') : undefined}
          title="Xem lịch học trực tuyến"
        />
        <StatCard
          icon={<Award size={22} />}
          colorClass="quiz"
          label="Điểm trắc nghiệm TB"
          value={avgQuizScore}
          onClick={onTabChange ? () => onTabChange('quizzes') : undefined}
          title="Xem lịch sử làm bài trắc nghiệm"
        />
        <StatCard
          icon={<Wallet size={22} />}
          colorClass="wallet"
          label="Số dư ví"
          value={formatWalletVnd(walletBalance)}
          onClick={onTabChange ? () => onTabChange('wallet') : undefined}
          title="Xem ví cá nhân và lịch sử giao dịch"
        />
      </div>

      <div className="dashboard-row">
        {/* Left Column: Live class, Recent Courses, and Offline Classes */}
        <div className="overview-main-col">
          {/* Next Live Session Card */}
          {nextSession && nextSessionBadge ? (
            <div className="live-session-card">
              <div className="live-card-top">
                <span className={`live-badge status-${nextSessionBadge.cssClass}`}>
                  {nextSessionBadge.label}
                </span>
                {nextSession.sessionTitle && (
                  <span className="live-session-subtitle">{nextSession.sessionTitle}</span>
                )}
              </div>
              <h3 className="live-title">{nextSession.courseTitle}</h3>
              <div className="live-tutor">
                <img src={nextSession.tutorAvatar} alt={nextSession.tutorName} />
                <span>
                  Gia sư: <strong>{nextSession.tutorName}</strong>
                </span>
              </div>
              <div className="live-time">
                <Clock size={16} />
                <span>
                  {formatDate(nextSession.startTime)} | {formatTime(nextSession.startTime)} -{' '}
                  {formatTime(nextSession.endTime)}
                </span>
              </div>
              <div className="live-actions">
                <button
                  type="button"
                  onClick={handleJoinNextSession}
                  className="btn-join-live"
                >
                  <Video size={18} />
                  {nextSessionBadge.lifecycleStatus === 'ongoing'
                    ? 'Vào phòng học ngay'
                    : 'Vào phòng học'}
                </button>
                {onTabChange && (
                  <button
                    type="button"
                    onClick={() => onTabChange('schedule')}
                    className="btn-live-secondary"
                  >
                    Xem toàn bộ lịch học
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="live-session-card live-session-empty">
              <div className="live-empty-inner">
                <Video size={26} className="live-empty-icon" />
                <div>
                  <div className="live-empty-title">Chưa có buổi học trực tuyến nào sắp diễn ra</div>
                  <p className="live-empty-desc">
                    Khi bạn đăng ký khóa học Online Live, buổi học tiếp theo sẽ hiển thị tại đây.
                  </p>
                </div>
              </div>
              <div className="live-empty-actions">
                {onTabChange && (
                  <button
                    type="button"
                    className="overview-link-pill"
                    onClick={() => onTabChange('schedule')}
                  >
                    Xem lịch học
                  </button>
                )}
                <Link to="/courses" className="overview-link-pill primary">
                  Khám phá khóa học
                </Link>
              </div>
            </div>
          )}

          {/* Recent Enrolled Courses */}
          <div className="overview-section-header">
            <h3 className="dashboard-section-title">
              <BookOpen size={20} style={{ color: 'var(--primary)' }} />
              Khóa học đang học gần đây
            </h3>
            {onTabChange && enrolledCourses.length > 0 && (
              <button
                type="button"
                className="overview-view-all-btn"
                onClick={() => onTabChange('courses')}
              >
                Xem tất cả <ArrowRight size={14} />
              </button>
            )}
          </div>

          {enrolledCourses.length > 0 ? (
            <div className="overview-course-list">
              {enrolledCourses.slice(0, 2).map((course) => {
                const isVideo = isVideoCourseType(course.type);
                const unitLabel = isVideo ? 'bài' : 'buổi';
                return (
                  <div
                    key={course.booking_id || course.course_id}
                    className="enrolled-course-card overview-course-item"
                    onClick={() => handleOpenCourse(course)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleOpenCourse(course);
                      }
                    }}
                  >
                    <img
                      src={course.thumbnail}
                      alt={course.title}
                      className="overview-course-thumb"
                    />
                    <div className="overview-course-body">
                      <div>
                        <div className="overview-course-meta-row">
                          <span className={`overview-course-type-badge ${isVideo ? 'video' : 'online'}`}>
                            {isVideo ? <PlayCircle size={12} /> : <Radio size={12} />}
                            {isVideo ? 'Khóa Video' : 'Online Live'}
                          </span>
                          {course.paymentStatus === 'unpaid' && (
                            <span className="overview-course-unpaid-badge">Chờ thanh toán</span>
                          )}
                        </div>
                        <h4 className="overview-course-title">{course.title}</h4>
                        <p className="overview-course-tutor">Gia sư: {course.instructor}</p>
                      </div>
                      <div className="enrolled-progress-section" style={{ marginBottom: 0 }}>
                        <div className="progress-header">
                          <span>
                            Tiến độ ({course.completedLessons}/{course.totalLessons} {unitLabel})
                          </span>
                          <span className="percentage">{Math.round(course.progress)}%</span>
                        </div>
                        <div className="progress-bar-bg">
                          <div
                            className="progress-bar-fill"
                            style={{ width: `${Math.min(100, Math.max(0, course.progress))}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="overview-empty-box">
              <span>Bạn chưa đăng ký khóa học Online/Video nào.</span>
              <Link to="/courses" className="overview-inline-link">
                Tìm khóa học ngay →
              </Link>
            </div>
          )}

          {/* Offline Classes Summary */}
          <div className="overview-section-header" style={{ marginTop: '26px' }}>
            <h3 className="dashboard-section-title">
              <ClipboardList size={20} style={{ color: 'var(--primary)' }} />
              Lớp gia sư Offline của tôi
            </h3>
            {onTabChange && classRequests.length > 0 && (
              <button
                type="button"
                className="overview-view-all-btn"
                onClick={() => onTabChange('class-requests')}
              >
                Xem tất cả ({classRequests.length}) <ArrowRight size={14} />
              </button>
            )}
          </div>

          {featuredOfflineClasses.length > 0 ? (
            <div className="overview-offline-list">
              {featuredOfflineClasses.map((item) => {
                const reqId = item.request_id || item.class_id || '';
                const code = (item.code || item.class_code || reqId.slice(0, 8)).replace(/^MS:\s*/i, '');
                const badge = getOfflineClassBriefStatus(item);
                const tutorName =
                  item.tutor_name ||
                  item.assigned_tutor?.full_name ||
                  item.selected_tutor?.full_name ||
                  null;
                return (
                  <div
                    key={reqId}
                    className="overview-offline-card"
                    onClick={() => onTabChange?.('class-requests')}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onTabChange?.('class-requests');
                      }
                    }}
                  >
                    <div className="overview-offline-top">
                      <div className="overview-offline-code-group">
                        <span className="overview-offline-code">MS: {code}</span>
                        <span className="overview-offline-subject">
                          {item.subject_name || 'Môn học'}
                          {item.grade_level ? ` • ${formatGradeLevel(item.grade_level)}` : ''}
                        </span>
                      </div>
                      <span
                        className="overview-offline-badge"
                        style={{ backgroundColor: badge.bg, color: badge.color }}
                      >
                        {badge.label}
                      </span>
                    </div>
                    <div className="overview-offline-meta">
                      <span>
                        <MapPin size={13} />
                        {[item.district, item.province].filter(Boolean).join(', ') ||
                          item.address_detail ||
                          'Chưa cập nhật địa chỉ'}
                      </span>
                      {tutorName && (
                        <span>
                          <User size={13} />
                          Gia sư: <strong>{tutorName}</strong>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="overview-empty-box">
              <span>Bạn chưa có yêu cầu hoặc lớp gia sư Offline nào.</span>
              <Link to="/tim-gia-su" className="overview-inline-link">
                Đăng tìm gia sư Offline →
              </Link>
            </div>
          )}
        </div>

        {/* Right Column: Recent Quizzes & Real Personal Study Profile */}
        <div className="overview-side-col">
          <div className="overview-section-header">
            <h3 className="dashboard-section-title">
              <Award size={20} style={{ color: 'var(--primary)' }} />
              Trắc nghiệm gần đây
            </h3>
            {onTabChange && quizAttempts.length > 0 && (
              <button
                type="button"
                className="overview-view-all-btn"
                onClick={() => onTabChange('quizzes')}
              >
                Xem tất cả <ArrowRight size={14} />
              </button>
            )}
          </div>

          {quizAttempts.length > 0 ? (
            <ul className="overview-quiz-list">
              {quizAttempts.slice(0, 4).map((attempt) => (
                <li key={attempt.attempt_id} className="overview-quiz-item">
                  <div className="overview-quiz-top">
                    <span className="overview-quiz-title" title={attempt.quizTitle}>
                      {attempt.quizTitle}
                    </span>
                    <span className={attempt.isPassed ? 'badge-pass' : 'badge-fail'}>
                      {attempt.score}/10
                    </span>
                  </div>
                  <div className="overview-quiz-meta">
                    <span className="overview-quiz-course" title={attempt.courseTitle}>
                      {attempt.courseTitle}
                    </span>
                    <span className="overview-quiz-date">{formatDate(attempt.completedAt)}</span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="overview-empty-box" style={{ marginBottom: '20px' }}>
              <span>Chưa thực hiện bài trắc nghiệm nào.</span>
              {onTabChange && (
                <button
                  type="button"
                  className="overview-inline-link as-button"
                  onClick={() => onTabChange('quizzes')}
                >
                  Làm bài ngay →
                </button>
              )}
            </div>
          )}

          {/* Real Student Profile Card */}
          <div className="overview-profile-card">
            <div className="overview-profile-header">
              <h4>Thông tin học tập cá nhân</h4>
              {onTabChange && (
                <button
                  type="button"
                  className="overview-profile-edit-btn"
                  onClick={() => onTabChange('profile')}
                >
                  <Edit3 size={13} />
                  Cập nhật hồ sơ
                </button>
              )}
            </div>

            <dl className="overview-profile-list">
              <div className="overview-profile-row">
                <dt>Mã học viên</dt>
                <dd>{profile.student_code || 'Chưa cấp'}</dd>
              </div>
              <div className="overview-profile-row">
                <dt>Khối lớp</dt>
                <dd>{formatGradeLevel(profile.grade_level, 'Chưa cập nhật')}</dd>
              </div>
              <div className="overview-profile-row">
                <dt>Học lực</dt>
                <dd>{profile.academic_level || 'Chưa cập nhật'}</dd>
              </div>
              <div className="overview-profile-row">
                <dt>Khu vực</dt>
                <dd>{formatStudentLocation(profile.district, profile.province)}</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
};
