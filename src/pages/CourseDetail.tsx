import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Clock, Users, BookOpen, HelpCircle, Star, Award, Trash2, AlertCircle, CheckCircle2, Video, FileText, ExternalLink, PlayCircle, X, Heart, Sparkles, Target, MessageSquare, ShieldCheck } from 'lucide-react';
import { toast } from 'react-toastify';
import {
  courseApi,
  mapBackendCourseToFrontend,
  type LessonProgressDetail,
  type SharedLessonQuizSummary,
  type StudentCourseScheduleAttendanceItem
} from '../services/courseApi';
import {
  quizApi,
  buildEnrichedSubmitResult,
  mapSubmitResultToModalData,
  type GeneratedQuizData,
  type SharedLessonQuizDetail
} from '../services/quizApi';
import { LessonQuizPreviewModal } from '../components/teacher/LessonQuizPreviewModal';
import { bookingApi } from '../services/bookingApi';
import { paymentApi } from '../services/paymentApi';
import { favoriteApi } from '../services/favoriteApi';
import { isDuplicateRequestError } from '../services/axiosClient';
import { useActionLock } from '../hooks/useActionLock';
import authStorage from '../utils/authStorage';
import {
  LessonAiSummaryCard,
  canAccessLessonAiContent,
  hasLessonReadyAiSummary
} from '../components/student/LessonAiSummaryCard';
import { LessonVideoPlayer } from '../components/student/LessonVideoPlayer';
import {
  QuizExamView,
  type QuizAnswersMap,
  type SubmitQuizAnswerPayload
} from '../components/student/QuizExamView';
import {
  QuizResultModal,
  type JumpToVideoSourceParams,
  type QuizResultData
} from '../components/student/QuizResultModal';
import type { LessonSummaryDetailData } from '../types/lessonSummary.types';
import { getCourseTypeDetailLabel, isVideoCourseType } from '../utils/courseType';
import {
  extractYouTubeVideoId,
  getLessonCompletionBadges,
  isDirectHtml5VideoUrl
} from '../utils/lessonCompletionHelpers';
import {
  getCompletedSessionAttendanceBadge,
  getCourseDetailPermissions,
  getCourseScheduleStatusBadge,
  resolveCourseDetailTab,
  splitCourseComments,
  type CourseDetailTab
} from '../utils/courseDetailHelpers';
import '../styles/CourseDetail.css';

const CourseDetail: React.FC = () => {
  const { courseId } = useParams<{ courseId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const lessonIdParam = searchParams.get('lessonId');
  const timeParam = searchParams.get('t');
  const [activeTab, setActiveTab] = useState<CourseDetailTab>(() => resolveCourseDetailTab(tabParam));
  const { isLocked, runWithLock } = useActionLock();
  const [returnToQuizContext, setReturnToQuizContext] = useState<{
    returnPath?: string;
    result: QuizResultData;
    isLocal?: boolean;
  } | null>(() => {
    const state = location.state as {
      returnToQuizResult?: { returnPath: string; result: QuizResultData };
    } | null;
    if (state?.returnToQuizResult?.result) {
      return {
        returnPath: state.returnToQuizResult.returnPath,
        result: state.returnToQuizResult.result,
        isLocal: false
      };
    }
    return null;
  });

  useEffect(() => {
    const state = location.state as {
      returnToQuizResult?: { returnPath: string; result: QuizResultData };
    } | null;
    if (state?.returnToQuizResult?.result) {
      setReturnToQuizContext({
        returnPath: state.returnToQuizResult.returnPath,
        result: state.returnToQuizResult.result,
        isLocal: false
      });
    }
  }, [location.state]);
  const autoScrolledTabKeyRef = useRef<string | null>(null);
  const autoOpenedLessonKeyRef = useRef<string | null>(null);
  const [course, setCourse] = useState<any>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [selectedLessonModal, setSelectedLessonModal] = useState<any | null>(null);
  const [isFavoriteTutor, setIsFavoriteTutor] = useState<boolean>(false);
  const [myBooking, setMyBooking] = useState<any | null>(null);
  const [isPayingZaloPay, setIsPayingZaloPay] = useState<boolean>(false);
  const [zalopayEnabled, setZalopayEnabled] = useState<boolean>(true);
  const [lessonSummariesById, setLessonSummariesById] = useState<Record<string, LessonSummaryDetailData>>({});
  const [loadingSummaryIds, setLoadingSummaryIds] = useState<Record<string, boolean>>({});
  const [summaryErrorById, setSummaryErrorById] = useState<Record<string, string>>({});
  const [expandedSummaryLessonIds, setExpandedSummaryLessonIds] = useState<Record<string, boolean>>({});
  const [completedLessonIds, setCompletedLessonIds] = useState<string[]>([]);
  const [lessonProgressById, setLessonProgressById] = useState<Record<string, LessonProgressDetail>>({});
  const [lessonQuizzesById, setLessonQuizzesById] = useState<Record<string, SharedLessonQuizSummary>>({});
  const [liveModalWatchStats, setLiveModalWatchStats] = useState<{
    lessonId: string;
    watchedSeconds: number;
    durationSeconds: number;
  } | null>(null);
  const [activeLessonQuiz, setActiveLessonQuiz] = useState<{
    lessonId: string;
    lessonTitle: string;
    quiz: GeneratedQuizData;
  } | null>(null);
  const [loadingQuizLessonId, setLoadingQuizLessonId] = useState<string | null>(null);
  const [isSubmittingLessonQuiz, setIsSubmittingLessonQuiz] = useState<boolean>(false);
  const [lessonQuizResult, setLessonQuizResult] = useState<QuizResultData | null>(null);
  const [lessonQuizResultOpen, setLessonQuizResultOpen] = useState<boolean>(false);
  const [teacherPreviewQuiz, setTeacherPreviewQuiz] = useState<{
    lessonId: string;
    lessonTitle: string;
    quiz: SharedLessonQuizDetail | null;
  } | null>(null);
  const [isLoadingTeacherPreviewQuiz, setIsLoadingTeacherPreviewQuiz] = useState<boolean>(false);
  const [isRegeneratingTeacherQuiz, setIsRegeneratingTeacherQuiz] = useState<boolean>(false);
  const [myAttendances, setMyAttendances] = useState<
    Record<string, StudentCourseScheduleAttendanceItem>
  >({});

  // Auth states
  const isAuthenticated = authStorage.isAuthenticated();
  const userName = authStorage.getUserName() || '';

  // Comments & Reviews states
  const [commentsList, setCommentsList] = useState<any[]>([]);
  const [isLoadingComments, setIsLoadingComments] = useState<boolean>(false);
  const [qaText, setQaText] = useState('');
  const [isSubmittingQa, setIsSubmittingQa] = useState(false);
  const [qaErrorMsg, setQaErrorMsg] = useState<string | null>(null);
  const [qaSuccessMsg, setQaSuccessMsg] = useState<string | null>(null);
  const [commentText, setCommentText] = useState('');
  const [selectedRating, setSelectedRating] = useState<number>(5);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Enrollment check state
  const [isCheckingEnrollment, setIsCheckingEnrollment] = useState<boolean>(false);

  const userRole = authStorage.getUserRole();
  const isAuthor = userRole === 'tutor' && course?.instructor === authStorage.getUserName();
  const isAdmin = userRole === 'admin';
  const isPaid =
    myBooking?.payment_status === 'paid' ||
    myBooking?.status === 'confirmed' ||
    myBooking?.status === 'completed';
  const isStudentProgressEligible = userRole === 'student' && (Boolean(course?.isFree) || isPaid);
  const hasLessonAccess = canAccessLessonAiContent({
    isFree: Boolean(course?.isFree),
    isPaid,
    isAuthor,
    isAdmin
  });
  useEffect(() => {
    if (!lessonIdParam || !course || !hasLessonAccess) return;
    const key = `${course.course_id}:${lessonIdParam}:${timeParam || '0'}`;
    if (autoOpenedLessonKeyRef.current === key) return;

    const curriculumList = Array.isArray(course.curriculum) ? course.curriculum : [];
    const targetLesson = curriculumList.find(
      (item: any) => String(item.id || item.lesson_id || '') === lessonIdParam
    );
    if (!targetLesson) return;

    autoOpenedLessonKeyRef.current = key;
    const parsedTime = timeParam && Number.isFinite(Number(timeParam)) ? Math.max(0, Math.floor(Number(timeParam))) : 0;
    setActiveTab('curriculum');
    setSelectedLessonModal({
      ...targetLesson,
      initialTimeSeconds: parsedTime
    });
  }, [course, lessonIdParam, timeParam, hasLessonAccess]);

  const { qaComments, reviewComments, averageRating } = splitCourseComments(
    commentsList,
    course?.rating || 0
  );
  const permissions = getCourseDetailPermissions({
    isAuthenticated,
    userRole,
    isAuthor,
    isFree: Boolean(course?.isFree),
    courseType: course?.type,
    tutorAccountStatus: course?.tutorAccountStatus,
    myBooking
  });

  const applyProgressPayload = (data?: {
    completed_lesson_ids?: string[];
    lesson_progress_map?: Record<string, LessonProgressDetail>;
  } | null) => {
    if (!data) return;
    if (Array.isArray(data.completed_lesson_ids)) {
      setCompletedLessonIds(data.completed_lesson_ids);
    }
    if (data.lesson_progress_map && typeof data.lesson_progress_map === 'object') {
      setLessonProgressById(data.lesson_progress_map);
    }
  };

  const refreshCourseProgress = async () => {
    if (!courseId || authStorage.getUserRole() !== 'student') return;
    try {
      const progressRes = await courseApi.getProgress(courseId);
      if (progressRes?.success && progressRes.data) {
        applyProgressPayload(progressRes.data);
      }
    } catch (progressErr) {
      console.error('Error refreshing course progress:', progressErr);
    }
  };

  const handleReportWatchProgress = async (
    lessonId: string,
    watchedSeconds: number,
    durationSeconds: number
  ) => {
    if (!courseId || !lessonId || !isStudentProgressEligible) return;
    const prevDetail = lessonProgressById[lessonId];
    const wasVideoQualified = Boolean(prevDetail?.video_qualified);
    const wasCompleted = Boolean(prevDetail?.is_completed);

    try {
      const res = await courseApi.reportWatchProgress(courseId, lessonId, {
        watched_seconds: watchedSeconds,
        duration_seconds: durationSeconds
      });
      if (res?.success && res.data) {
        applyProgressPayload(res.data);
        const updatedDetail =
          res.data.lesson_progress ?? res.data.lesson_progress_map?.[lessonId];
        if (!wasCompleted && updatedDetail?.is_completed) {
          toast.success('Chúc mừng! Bạn đã hoàn thành bài học (đủ 80% video & đạt Quiz)!');
        } else if (!wasVideoQualified && updatedDetail?.video_qualified) {
          toast.info('Bạn đã xem đủ 80% thời lượng video! Hãy làm bài Quiz của buổi học để hoàn thành.');
        }
      }
    } catch (err) {
      console.error('Error reporting video watch progress:', err);
    }
  };

  const fetchLessonSummary = async (lessonId: string) => {
    if (!courseId || !lessonId || lessonSummariesById[lessonId] || loadingSummaryIds[lessonId]) {
      return;
    }

    setLoadingSummaryIds((prev) => ({ ...prev, [lessonId]: true }));
    setSummaryErrorById((prev) => {
      const next = { ...prev };
      delete next[lessonId];
      return next;
    });

    try {
      const res = await courseApi.getLessonSummary(courseId, lessonId);
      if (res.success && res.data) {
        setLessonSummariesById((prev) => ({ ...prev, [lessonId]: res.data! }));
      } else {
        setSummaryErrorById((prev) => ({
          ...prev,
          [lessonId]: res.error || 'Không thể tải tóm tắt bài học từ AI.'
        }));
      }
    } catch (err: unknown) {
      const errObj = err as { response?: { data?: { error?: string } }; message?: string };
      const msg =
        errObj.response?.data?.error ||
        errObj.message ||
        'Không thể tải tóm tắt bài học từ AI.';
      setSummaryErrorById((prev) => ({ ...prev, [lessonId]: msg }));
    } finally {
      setLoadingSummaryIds((prev) => ({ ...prev, [lessonId]: false }));
    }
  };

  const handleToggleLessonSummary = async (lessonItem: any) => {
    if (!hasLessonAccess) {
      toast.error('Bạn cần đăng ký mua khóa học để xem Tóm tắt buổi học từ AI!');
      return;
    }

    const lessonId = String(lessonItem.id || '');
    const willExpand = !expandedSummaryLessonIds[lessonId];
    setExpandedSummaryLessonIds((prev) => ({ ...prev, [lessonId]: willExpand }));
    if (willExpand) {
      await fetchLessonSummary(lessonId);
    }
  };

  const handleOpenLessonModal = (lessonItem: any) => {
    if (!hasLessonAccess) {
      toast.error('Bạn cần phải đăng ký mua khóa học và thanh toán thành công mới có quyền xem video bài giảng này!');
      return;
    }
    setSelectedLessonModal(lessonItem);
    const lessonId = String(lessonItem.id || '');
    if (lessonId && (hasLessonReadyAiSummary(lessonItem) || lessonItem.summary_status === 'processing')) {
      void fetchLessonSummary(lessonId);
    }
  };

  const handleNavigateToLessonQuiz = async (lessonItem: any) => {
    if (!hasLessonAccess) {
      toast.error('Bạn cần đăng ký mua khóa học để làm bài Quiz theo bài học!');
      return;
    }
    const targetLessonId = String(lessonItem?.id || lessonItem?.lesson_id || '');
    if (!targetLessonId) return;

    if (!isStudentProgressEligible) {
      toast.info('Chỉ tài khoản học viên đã đăng ký mới cần làm Quiz hoàn thành buổi học.');
      return;
    }

    try {
      setLoadingQuizLessonId(targetLessonId);
      const res = await quizApi.getOrGenerateLessonQuiz(targetLessonId);
      if (res?.success && res.data) {
        setSelectedLessonModal(null);
        setReturnToQuizContext(null);
        setActiveLessonQuiz({
          lessonId: targetLessonId,
          lessonTitle: lessonItem?.title || res.data.title,
          quiz: res.data as GeneratedQuizData
        });
      } else {
        toast.error(res?.error || 'Không thể tải bài Quiz của buổi học.');
      }
    } catch (err: any) {
      toast.error(
        err?.response?.data?.error || 'Không thể tải bài Quiz của buổi học lúc này.'
      );
    } finally {
      setLoadingQuizLessonId(null);
    }
  };

  const handleSubmitSharedLessonQuiz = async (
    answersPayload: SubmitQuizAnswerPayload[],
    _answersMap: QuizAnswersMap,
    durationSeconds: number
  ) => {
    if (!activeLessonQuiz) return;
    setIsSubmittingLessonQuiz(true);
    try {
      const response = await quizApi.submitQuiz(activeLessonQuiz.quiz.quiz_id, {
        answers: answersPayload,
        durationSeconds
      });

      if (response?.success && response.data) {
        const enriched = buildEnrichedSubmitResult(response.data, activeLessonQuiz.quiz);
        setLessonQuizResult(mapSubmitResultToModalData(enriched));
        setLessonQuizResultOpen(true);
        const lessonTitle = activeLessonQuiz.lessonTitle;
        setActiveLessonQuiz(null);
        await refreshCourseProgress();

        if (enriched.is_passed) {
          toast.success(`Chúc mừng! Bạn đã đạt Quiz "${lessonTitle}" (${enriched.score}/10 điểm).`);
        } else {
          toast.warning(
            `Bạn đạt ${enriched.score}/10 điểm (chưa đạt ${enriched.passing_score}/10). Hãy ôn lại và làm lại Quiz để hoàn thành buổi học!`
          );
        }
      } else {
        toast.error(response?.error || 'Không thể nộp bài kiểm tra.');
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Lỗi hệ thống khi nộp bài kiểm tra.');
    } finally {
      setIsSubmittingLessonQuiz(false);
    }
  };

  const fetchCourseComments = async (cId: string) => {
    try {
      setIsLoadingComments(true);
      const res = await courseApi.getComments(cId);
      if (res && res.success && Array.isArray(res.data)) {
        setCommentsList(res.data);
      }
    } catch (err) {
      console.error('Error fetching course comments:', err);
    } finally {
      setIsLoadingComments(false);
    }
  };

  // Check current student enrollment status for course access & reviews
  const checkEnrollmentStatus = async (_courseType: string) => {
    if (!isAuthenticated) return;
    const currentRole = authStorage.getUserRole();
    if (currentRole !== 'student') {
      setMyBooking(null);
      return;
    }
    try {
      setIsCheckingEnrollment(true);
      const bookingsRes = await bookingApi.getMyBookings();
      if (bookingsRes && bookingsRes.success && Array.isArray(bookingsRes.data)) {
        const activeBooking = bookingsRes.data.find(
          (b: any) =>
            b.course?.course_id === courseId &&
            b.status !== 'cancelled' &&
            b.status !== 'refunded' &&
            b.payment_status !== 'refunded'
        );
        const latestBooking =
          activeBooking || bookingsRes.data.find((b: any) => b.course?.course_id === courseId);
        setMyBooking(latestBooking || null);
      }
    } catch (err) {
      console.error('Error checking enrollment:', err);
    } finally {
      setIsCheckingEnrollment(false);
    }
  };

  useEffect(() => {
    let active = true;
    paymentApi
      .getConfig()
      .then((res) => {
        if (active && res.success && res.data) {
          setZalopayEnabled(res.data.zalopayEnabled);
        }
      })
      .catch(() => {
        // Keep default enabled state if config check fails
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const fetchCourseDetail = async () => {
      if (!courseId) return;
      try {
        setIsLoading(true);
        const res = await courseApi.getDetail(courseId);
        if (res && res.success && res.data) {
          const mapped = mapBackendCourseToFrontend(res.data);
          setCourse(mapped);

          if (mapped.tutor_id && isAuthenticated && authStorage.getUserRole() !== 'tutor' && authStorage.getUserRole() !== 'admin') {
            try {
              const favRes = await favoriteApi.getMyFavorites();
              if (favRes && favRes.success && Array.isArray(favRes.data)) {
                const isFav = favRes.data.some((f: any) => f.tutor?.tutor_id === mapped.tutor_id);
                setIsFavoriteTutor(isFav);
              }
            } catch (favErr) {
              console.error('Error fetching favorites:', favErr);
            }
          }

          // Check enrollment status after course is loaded
          if (isAuthenticated) {
            await checkEnrollmentStatus(res.data.type || 'online');
            try {
              const quizzesPromise = courseApi.getCourseLessonQuizzes(courseId);
              if (authStorage.getUserRole() === 'student') {
                const [progressRes, quizzesRes] = await Promise.allSettled([
                  courseApi.getProgress(courseId),
                  quizzesPromise
                ]);
                if (
                  progressRes.status === 'fulfilled' &&
                  progressRes.value?.success &&
                  progressRes.value.data
                ) {
                  applyProgressPayload(progressRes.value.data);
                }
                if (
                  quizzesRes.status === 'fulfilled' &&
                  quizzesRes.value?.success &&
                  quizzesRes.value.data
                ) {
                  setLessonQuizzesById(quizzesRes.value.data);
                }
              } else {
                const quizzesRes = await quizzesPromise;
                if (quizzesRes?.success && quizzesRes.data) {
                  setLessonQuizzesById(quizzesRes.data);
                }
              }
            } catch (progressErr) {
              console.error('Error fetching course progress:', progressErr);
            }
          }
        } else {
          setCourse(null);
        }
      } catch (err) {
        console.error('Error fetching course detail:', err);
        setCourse(null);
      } finally {
        setIsLoading(false);
      }
    };

    fetchCourseDetail();
    if (courseId) {
      fetchCourseComments(courseId);
    }
  }, [courseId, isAuthenticated]);

  useEffect(() => {
    setActiveTab(resolveCourseDetailTab(tabParam));
  }, [courseId, tabParam]);

  useEffect(() => {
    if (tabParam !== 'curriculum' || isLoading || !course) return;
    const scrollKey = `${courseId || ''}:${tabParam}`;
    if (autoScrolledTabKeyRef.current === scrollKey) return;
    autoScrolledTabKeyRef.current = scrollKey;

    requestAnimationFrame(() => {
      document.getElementById('course-detail-tabs')?.scrollIntoView({ behavior: 'smooth' });
    });
  }, [courseId, tabParam, isLoading, course]);

  useEffect(() => {
    let isMounted = true;
    if (!courseId || course?.type !== 'online' || permissions.sidebarMode !== 'student_enrolled') {
      setMyAttendances({});
      return;
    }

    const fetchMyAttendance = async () => {
      try {
        const res = await courseApi.getMyAttendance(courseId);
        if (isMounted && res?.success && res.data?.attendances) {
          setMyAttendances(res.data.attendances);
        }
      } catch (err) {
        console.error('Error fetching course student attendance:', err);
      }
    };

    void fetchMyAttendance();

    return () => {
      isMounted = false;
    };
  }, [courseId, course?.type, permissions.sidebarMode]);

  const handleToggleFavoriteTutor = async () => {
    if (!isAuthenticated) {
      toast.warning('Bạn cần đăng nhập tài khoản Học viên để yêu thích gia sư.');
      return;
    }
    const currentRole = authStorage.getUserRole();
    if (currentRole === 'tutor' || currentRole === 'admin') {
      toast.error('Chỉ tài khoản Học viên mới có quyền yêu thích gia sư.');
      return;
    }
    if (!course || !course.tutor_id) return;

    await runWithLock('course-favorite-tutor', async () => {
      try {
        const res = await favoriteApi.toggleFavorite(course.tutor_id!);
        if (res && res.success) {
          setIsFavoriteTutor(!isFavoriteTutor);
          if (!isFavoriteTutor) {
            toast.success(`Đã thêm ${course.instructor} vào danh sách gia sư yêu thích! ❤️`);
          } else {
            toast.info(`Đã xóa ${course.instructor} khỏi danh sách yêu thích.`);
          }
        } else {
          toast.error(res?.error || 'Không thể thay đổi trạng thái yêu thích.');
        }
      } catch (err: any) {
        if (isDuplicateRequestError(err)) return;
        console.error('Error toggling favorite tutor:', err);
        toast.error(err.response?.data?.error || 'Có lỗi xảy ra khi lưu gia sư yêu thích.');
      }
    });
  };

  const handleStartNow = async () => {
    if (!isAuthenticated) {
      toast.warning('Bạn cần đăng nhập để đăng ký khóa học. Đang chuyển hướng...');
      setTimeout(() => navigate('/auth'), 2000);
      return;
    }

    const userRole = authStorage.getUserRole();
    if (userRole === 'admin') {
      toast.error('Tài khoản Quản trị viên (Admin) không thể đăng ký khóa học.');
      return;
    }
    if (userRole === 'tutor') {
      toast.error('Tài khoản Gia sư không thể đăng ký khóa học. Vui lòng sử dụng tài khoản Học viên.');
      return;
    }

    if (!courseId || !course) return;

    if (course.tutorAccountStatus && course.tutorAccountStatus !== 'active') {
      toast.error('Tài khoản gia sư của khóa học này hiện đang tạm khóa.');
      return;
    }

    await runWithLock('course-enroll-pay', async () => {
      const isRefundedOrCancelledBooking = Boolean(
        myBooking &&
          (myBooking.status === 'refunded' ||
            myBooking.payment_status === 'refunded' ||
            myBooking.status === 'cancelled')
      );

      // Trường hợp 1: Đã đăng ký nhưng chưa thanh toán -> Tiến hành thanh toán bằng ví học viên
      if (myBooking && !isRefundedOrCancelledBooking && myBooking.payment_status !== 'paid') {
        try {
          toast.info('Đang thực hiện thanh toán qua ví học viên...');
          const res = await bookingApi.payBooking(myBooking.booking_id);
          if (res && res.success) {
            toast.success('Thanh toán khóa học thành công! Bạn hiện đã có quyền xem video bài giảng.');
            setMyBooking((prev: any) => ({
              ...prev,
              payment_status: 'paid',
              status: 'confirmed'
            }));
            await checkEnrollmentStatus(course.type);
          } else {
            toast.error(res.error || 'Thanh toán thất bại.');
          }
        } catch (err: any) {
          if (isDuplicateRequestError(err)) return;
          console.error('Error paying for course:', err);
          const msg = err.response?.data?.error || err.message || 'Thanh toán thất bại do lỗi hệ thống.';
          toast.error(msg);
        }
        return;
      }

      // Trường hợp 2: Đã đăng ký và thanh toán thành công
      if (myBooking && !isRefundedOrCancelledBooking && myBooking.payment_status === 'paid') {
        return;
      }

      // Trường hợp 3: Chưa đăng ký -> Tạo đơn đặt lớp (Booking) ở trạng thái unpaid/pending
      const schedules = course.schedules || [];
      const availableSchedule = schedules.find((s: any) => s.status !== 'completed');

      try {
        toast.info('Đang xử lý đăng ký khóa học...');
        const res = await bookingApi.create({
          courseId: courseId,
          scheduleId: availableSchedule?.schedule_id,
          notes: course.isFree ? 'Đăng ký học miễn phí từ NovaLearn' : 'Đăng ký khóa học trả phí từ NovaLearn'
        });

        if (res && res.success) {
          if (course.isFree) {
            toast.success('Đăng ký khóa học miễn phí thành công! Đang chuyển đến bảng điều khiển...');
            setTimeout(() => navigate('/student/dashboard'), 1500);
          } else {
            toast.success('Đăng ký thành công! Bạn có thể chọn "Thanh toán bằng Ví" hoặc "Thanh toán qua ZaloPay" ngay bên dưới.');
            setMyBooking({
              booking_id: res.data?.booking_id || res.data?.id,
              payment_status: 'unpaid',
              status: 'pending'
            });
          }
        } else {
          toast.error(res.error || 'Có lỗi xảy ra khi đăng ký khóa học.');
        }
      } catch (err: any) {
        if (isDuplicateRequestError(err)) return;
        console.error('Error booking course:', err);
        const msg = err.response?.data?.error || err.message || 'Có lỗi xảy ra khi kết nối hệ thống.';
        toast.error(msg);
      }
    });
  };

  const handlePayWithZaloPay = async () => {
    if (!myBooking?.booking_id) return;
    await runWithLock('course-enroll-pay', async () => {
      try {
        setIsPayingZaloPay(true);
        toast.info('Đang khởi tạo giao dịch ZaloPay...');
        const res = await paymentApi.createZaloPayOrder({
          purpose: 'course_booking',
          bookingId: myBooking.booking_id,
        });
        if (res.success && res.data?.orderUrl) {
          window.location.href = res.data.orderUrl;
          return;
        }
        toast.error(res.error || 'Không thể khởi tạo giao dịch ZaloPay.');
      } catch (err: unknown) {
        if (isDuplicateRequestError(err)) return;
        const msg =
          typeof err === 'object' && err !== null && 'response' in err
            ? (err as { response?: { data?: { error?: string } } }).response?.data?.error
            : undefined;
        toast.error(msg || 'Không thể kết nối tới cổng thanh toán ZaloPay.');
      } finally {
        setIsPayingZaloPay(false);
      }
    });
  };

  const handleQaCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setQaErrorMsg(null);
    setQaSuccessMsg(null);

    if (!permissions.canPostQuestion) {
      setQaErrorMsg('Chỉ tài khoản Học viên mới có thể để lại bình luận.');
      return;
    }

    if (!qaText.trim()) {
      setQaErrorMsg('Vui lòng nhập nội dung bình luận hoặc câu hỏi.');
      return;
    }

    await runWithLock('course-qa-submit', async () => {
      try {
        setIsSubmittingQa(true);
        const res = await courseApi.createComment(courseId!, qaText.trim());
        if (res && res.success) {
          setQaSuccessMsg('Đã gửi bình luận của bạn!');
          setQaText('');
          fetchCourseComments(courseId!);
        } else {
          setQaErrorMsg(res?.error || 'Có lỗi xảy ra khi gửi bình luận.');
        }
      } catch (err: any) {
        if (isDuplicateRequestError(err)) return;
        console.error('Error submitting course Q&A comment:', err);
        setQaErrorMsg(err.response?.data?.error || 'Có lỗi xảy ra khi gửi bình luận.');
      } finally {
        setIsSubmittingQa(false);
      }
    });
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!permissions.canSubmitReview) {
      setErrorMsg(permissions.reviewBlockedReason || 'Bạn chưa đủ điều kiện gửi đánh giá.');
      return;
    }

    if (!commentText.trim()) {
      setErrorMsg('Vui lòng nhập nội dung đánh giá.');
      return;
    }

    await runWithLock('course-review-submit', async () => {
      try {
        setIsSubmitting(true);
        const res = await courseApi.createComment(courseId!, commentText.trim(), selectedRating);
        if (res && res.success) {
          setSuccessMsg('Đăng đánh giá thành công!');
          setCommentText('');
          fetchCourseComments(courseId!);
        } else {
          setErrorMsg(res?.error || 'Có lỗi xảy ra khi gửi đánh giá.');
        }
      } catch (err: any) {
        if (isDuplicateRequestError(err)) return;
        console.error('Error submitting course review:', err);
        const msg = err.response?.data?.error || 'Có lỗi xảy ra khi gửi đánh giá.';
        setErrorMsg(msg);
      } finally {
        setIsSubmitting(false);
      }
    });
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!window.confirm('Bạn có chắc muốn xóa bình luận này không?')) return;
    await runWithLock(`delete-comment-${commentId}`, async () => {
      try {
        const res = await courseApi.deleteComment(commentId);
        if (res && res.success) {
          setCommentsList(prev => prev.filter(c => c.comment_id !== commentId));
          toast.success('Xóa bình luận thành công');
        }
      } catch (err: any) {
        if (isDuplicateRequestError(err)) return;
        console.error('Error deleting course comment:', err);
        toast.error(err.response?.data?.error || 'Không thể xóa bình luận.');
      }
    });
  };

  const renderStars = (rating: number) => {
    return (
      <div className="stars-row" style={{ display: 'inline-flex', gap: '2px', color: '#ffb800' }}>
        {[...Array(5)].map((_, i) => (
          <Star
            key={i}
            size={14}
            fill={i < rating ? "#ffb800" : "none"}
            color={i < rating ? "#ffb800" : "#cbd5e1"}
          />
        ))}
      </div>
    );
  };

  if (isLoading) {
    return (
      <div className="container" style={{ padding: '80px 0', textAlign: 'center', color: 'var(--primary)', fontWeight: 600 }}>
        Đang tải thông tin chi tiết khóa học...
      </div>
    );
  }

  if (!course) {
    return (
      <div className="container" style={{ padding: '80px 0', textAlign: 'center' }}>
        <h2>Không tìm thấy khóa học</h2>
        <Link to="/courses" className="submit-comment-btn" style={{ display: 'inline-block', marginTop: '20px', textDecoration: 'none' }}>
          Quay lại danh sách
        </Link>
      </div>
    );
  }

  return (
    <div className="detail-view">
      {/* 1. Breadcrumbs */}
      <div className="breadcrumbs">
        <div className="container breadcrumbs-container">
          <Link to="/">Trang chủ</Link>
          <span className="breadcrumbs-separator">/</span>
          <Link to="/courses">Khóa học</Link>
          <span className="breadcrumbs-separator">/</span>
          <span className="breadcrumbs-current" style={{ maxWidth: '300px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {course.title}
          </span>
        </div>
      </div>

      {/* 2. Hero Dark Banner */}
      <div className="detail-hero-banner">
        <div className="container detail-hero-layout">
          <div className="detail-hero-left">
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '8px' }}>
              <span className="detail-category-tag">{course.subject}</span>
              <span className="detail-category-tag" style={{
                background: isVideoCourseType(course.type) ? '#fef3c7' : '#e0e7ff',
                color: isVideoCourseType(course.type) ? '#d97706' : '#4338ca'
              }}>
                {getCourseTypeDetailLabel(course.type)}
              </span>
            </div>
            <div className="detail-tutor-meta">
              bởi <span style={{ fontWeight: 600 }}>{course.instructor}</span>
            </div>
            <h1 className="detail-title">{course.title}</h1>

            <div className="detail-meta-list">
              {course.type === 'online' && course.start_date && (
                <div className="detail-meta-item">
                  <Clock size={16} color="var(--primary)" />
                  <span>Khai giảng: {new Date(course.start_date).toLocaleDateString('vi-VN')}</span>
                </div>
              )}
              {course.type === 'online' && course.end_date && (
                <div className="detail-meta-item">
                  <Clock size={16} color="#ef4444" />
                  <span>Bế giảng: {new Date(course.end_date).toLocaleDateString('vi-VN')}</span>
                </div>
              )}
              <div className="detail-meta-item">
                <Clock size={16} color="var(--primary)" />
                <span>{course.duration}</span>
              </div>
              <div className="detail-meta-item">
                <Users size={16} />
                <span>{course.studentsCount} Học viên</span>
              </div>
              <div className="detail-meta-item">
                <Award size={16} />
                <span>{course.level}</span>
              </div>
              <div className="detail-meta-item">
                <BookOpen size={16} />
                <span>{course.lessonsCount} Bài học</span>
              </div>
              <div className="detail-meta-item">
                <HelpCircle size={16} />
                <span>{course.quizzesCount} Bài kiểm tra</span>
              </div>
            </div>

            {/* Hero Price + Role-Aware CTA Bar */}
            <div className="detail-hero-cta-row">
              <div className="detail-hero-price-pill">
                <span className="detail-hero-price-label">Học phí trọn khóa</span>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
                  {course.isFree ? (
                    <span className="detail-hero-price-value" style={{ color: '#34d399' }}>Miễn phí</span>
                  ) : (
                    <span className="detail-hero-price-value">
                      {new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(course.price)}
                    </span>
                  )}
                  {course.oldPrice && (
                    <span style={{ fontSize: '14px', color: '#94a3b8', textDecoration: 'line-through' }}>
                      {new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(course.oldPrice)}
                    </span>
                  )}
                </div>
              </div>

              {permissions.sidebarMode === 'owner_tutor' ? (
                <button
                  type="button"
                  className="start-now-btn detail-hero-cta-btn"
                  style={{ background: 'linear-gradient(135deg, #6366f1, #4f46e5)', boxShadow: '0 6px 14px -3px rgba(79, 70, 229, 0.4)' }}
                  onClick={() => navigate('/teacher/dashboard')}
                >
                  Quản lý khóa học của bạn
                </button>
              ) : permissions.sidebarMode === 'viewer_tutor' ? (
                <div className="detail-hero-role-note">
                  <ShieldCheck size={16} style={{ color: '#818cf8', flexShrink: 0 }} />
                  <span>Đang xem bằng tài khoản <strong>Gia sư</strong> (chỉ Học viên mới đăng ký khóa học).</span>
                </div>
              ) : permissions.sidebarMode === 'admin' ? (
                <button
                  type="button"
                  className="start-now-btn detail-hero-cta-btn"
                  style={{ background: 'linear-gradient(135deg, #475569, #334155)', boxShadow: 'none' }}
                  onClick={() => navigate('/admin/courses')}
                >
                  <ShieldCheck size={16} /> Kiểm duyệt khóa học (Admin)
                </button>
              ) : permissions.sidebarMode === 'tutor_suspended' ? (
                <div
                  className="detail-hero-role-note"
                  style={{
                    borderColor: 'rgba(248, 113, 113, 0.45)',
                    background: 'rgba(127, 29, 29, 0.35)'
                  }}
                >
                  <ShieldCheck size={16} style={{ color: '#fca5a5', flexShrink: 0 }} />
                  <span>
                    {myBooking?.status === 'refunded' || myBooking?.payment_status === 'refunded'
                      ? 'Đơn đăng ký khóa học của bạn đã được hoàn tiền. Khóa học hiện tạm ngừng nhận đăng ký.'
                      : 'Tài khoản gia sư đang tạm khóa — khóa học hiện tạm ngừng nhận đăng ký.'}
                  </span>
                </div>
              ) : permissions.sidebarMode === 'student_enrolled' ? (
                <button
                  type="button"
                  className="start-now-btn detail-hero-cta-btn"
                  style={{ background: 'linear-gradient(135deg, #10b981, #059669)', boxShadow: '0 6px 14px -3px rgba(16, 185, 129, 0.4)' }}
                  onClick={() => {
                    setActiveTab('curriculum');
                    document.getElementById('course-detail-tabs')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                >
                  <PlayCircle size={18} /> Vào học ngay ✓
                </button>
              ) : permissions.sidebarMode === 'student_pending_payment' && !course.isFree ? (
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                  <button
                    type="button"
                    className="start-now-btn detail-hero-cta-btn"
                    onClick={handleStartNow}
                    disabled={isPayingZaloPay || isLocked('course-enroll-pay')}
                  >
                    {isLocked('course-enroll-pay') && !isPayingZaloPay
                      ? 'Đang xử lý thanh toán...'
                      : `💳 Thanh toán bằng Ví (${new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(course.price)})`}
                  </button>
                  {zalopayEnabled && (
                    <button
                      type="button"
                      className="start-now-btn detail-hero-cta-btn"
                      disabled={isPayingZaloPay || isLocked('course-enroll-pay')}
                      onClick={() => void handlePayWithZaloPay()}
                      style={{
                        background: 'linear-gradient(135deg, #0068ff, #004ecc)',
                        boxShadow: '0 6px 14px -3px rgba(0, 104, 255, 0.4)'
                      }}
                    >
                      {isPayingZaloPay
                        ? 'Đang chuyển sang ZaloPay...'
                        : `Thanh toán qua ZaloPay (${new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(course.price)})`}
                    </button>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  className="start-now-btn detail-hero-cta-btn"
                  disabled={isLocked('course-enroll-pay')}
                  onClick={handleStartNow}
                  style={
                    course.isFree
                      ? { background: 'linear-gradient(135deg, #10b981, #059669)', boxShadow: '0 6px 14px -3px rgba(16, 185, 129, 0.4)' }
                      : undefined
                  }
                >
                  {isLocked('course-enroll-pay')
                    ? 'Đang xử lý...'
                    : course.isFree
                      ? '🎓 Đăng ký trọn gói miễn phí'
                      : '💳 Đăng ký khóa học ngay'}
                </button>
              )}
            </div>
          </div>

          {/* Hero Right: Course Thumbnail Preview */}
          <div className="detail-hero-right">
            <div className="detail-hero-thumb-card">
              <img src={course.thumbnail} alt={course.title} className="detail-hero-thumb-img" />
              {permissions.sidebarMode === 'student_enrolled' && (
                <span
                  style={{
                    position: 'absolute',
                    top: '12px',
                    right: '12px',
                    background: 'rgba(16, 185, 129, 0.94)',
                    color: '#ffffff',
                    fontSize: '12px',
                    fontWeight: 700,
                    padding: '5px 12px',
                    borderRadius: '999px',
                    boxShadow: '0 4px 10px rgba(0, 0, 0, 0.25)'
                  }}
                >
                  ✓ Đã sở hữu khóa học
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 4. Main Body Content */}
      <div className="container">
        <div className="detail-content-layout">

          <div className="detail-main-left">
            {/* Tabs Header */}
            <div id="course-detail-tabs" className="tabs-container">
              <button
                className={`tab-button ${activeTab === 'overview' ? 'active' : ''}`}
                onClick={() => setActiveTab('overview')}
              >
                Tổng quan
              </button>
              <button
                className={`tab-button ${activeTab === 'curriculum' ? 'active' : ''}`}
                onClick={() => setActiveTab('curriculum')}
              >
                Chương trình học & Lịch trình
              </button>
              <button
                className={`tab-button ${activeTab === 'instructor' ? 'active' : ''}`}
                onClick={() => setActiveTab('instructor')}
              >
                Gia sư
              </button>
              <button
                className={`tab-button ${activeTab === 'faqs' ? 'active' : ''}`}
                onClick={() => setActiveTab('faqs')}
              >
                Hỏi đáp ({qaComments.length})
              </button>
              <button
                className={`tab-button ${activeTab === 'reviews' ? 'active' : ''}`}
                onClick={() => setActiveTab('reviews')}
              >
                Đánh giá ({reviewComments.length})
              </button>
            </div>

            {/* Tab Contents */}
            <div className="tab-content">
              {activeTab === 'overview' && (
                <div>
                  {isVideoCourseType(course.type) && (
                    <div style={{ padding: '12px 16px', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '10px', marginBottom: '16px', color: '#92400e', fontSize: '14px', lineHeight: 1.5 }}>
                      <strong>📹 Khóa học Video tự học:</strong> Bạn có thể truy cập toàn bộ Video bài giảng và Tài liệu học tập bên dưới để tự học mọi lúc mọi nơi theo tiến độ cá nhân.
                    </div>
                  )}
                  {!isVideoCourseType(course.type) && (
                    <div style={{ padding: '12px 16px', background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '10px', marginBottom: '16px', color: '#1e40af', fontSize: '14px', lineHeight: 1.5 }}>
                      <strong>🔴 Lớp Online Live:</strong> Học viên tham gia tương tác trực tuyến trực tiếp với Gia sư theo thời gian biểu hẹn trước.
                    </div>
                  )}
                  <p style={{ whiteSpace: 'pre-line', lineHeight: 1.7 }}>{course.description || 'Chưa có mô tả chi tiết cho khóa học này.'}</p>

                  <div className="detail-overview-highlights">
                    <div className="detail-overview-card">
                      <BookOpen size={20} />
                      <div>
                        <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Nội dung học tập</div>
                        <div style={{ fontSize: '14.5px', fontWeight: 700, color: '#0f172a', marginTop: '2px' }}>
                          {isVideoCourseType(course.type)
                            ? `${course.lessonsCount} bài giảng video`
                            : `${course.duration}`}
                        </div>
                      </div>
                    </div>
                    <div className="detail-overview-card">
                      <Award size={20} />
                      <div>
                        <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Trình độ yêu cầu</div>
                        <div style={{ fontSize: '14.5px', fontWeight: 700, color: '#0f172a', marginTop: '2px' }}>
                          {course.level}
                        </div>
                      </div>
                    </div>
                    <div className="detail-overview-card">
                      <HelpCircle size={20} />
                      <div>
                        <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Kiểm tra & Luyện tập</div>
                        <div style={{ fontSize: '14.5px', fontWeight: 700, color: '#0f172a', marginTop: '2px' }}>
                          {course.quizzesCount} bài kiểm tra
                        </div>
                      </div>
                    </div>
                    <div className="detail-overview-card">
                      {isVideoCourseType(course.type) ? <Sparkles size={20} /> : <Users size={20} />}
                      <div>
                        <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Hình thức hỗ trợ</div>
                        <div style={{ fontSize: '14.5px', fontWeight: 700, color: '#0f172a', marginTop: '2px' }}>
                          {isVideoCourseType(course.type)
                            ? 'Tóm tắt AI & Quiz theo bài'
                            : 'Tương tác Live & Điểm danh'}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'curriculum' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>

                  {/* Lịch học cho khóa Online */}
                  {course.type === 'online' && (
                    <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '12px', border: '1px solid var(--border)' }}>
                      <h4 style={{ fontSize: '16px', color: '#1e293b', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Clock size={18} color="var(--primary)" /> Lịch trình giảng dạy trực tuyến (Live)
                      </h4>
                      {course.course_days && course.course_days.length > 0 && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'rgba(79, 70, 229, 0.08)', padding: '10px 14px', borderRadius: '8px', color: '#4f46e5', fontWeight: 600, fontSize: '13px', marginBottom: '14px', border: '1px solid rgba(79, 70, 229, 0.2)' }}>
                          <Clock size={16} /> Lịch học cố định hàng tuần: {course.course_days.map((cd: any) => {
                            const dayMap: Record<string, string> = { mon: 'Thứ 2', tue: 'Thứ 3', wed: 'Thứ 4', thu: 'Thứ 5', fri: 'Thứ 6', sat: 'Thứ 7', sun: 'Chủ Nhật' };
                            const val = cd.day_of_week || cd;
                            return dayMap[val] || val;
                          }).join(', ')}
                        </div>
                      )}
                      {course.schedules && course.schedules.length > 0 ? (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '10px' }}>
                          {course.schedules.map((sch: any, idx: number) => {
                            const statusBadge = getCourseScheduleStatusBadge(sch.status, {
                              startTime: sch.start_time,
                              endTime: sch.end_time
                            });
                            const attendanceRecord = sch.schedule_id
                              ? myAttendances[sch.schedule_id]
                              : undefined;
                            const attendanceBadge = getCompletedSessionAttendanceBadge({
                              sessionStatus: sch.status,
                              isStudentEnrolled: permissions.sidebarMode === 'student_enrolled',
                              attendanceStatus: attendanceRecord?.status ?? null
                            });

                            return (
                              <div key={sch.schedule_id || idx} style={{ background: '#fff', padding: '12px', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '13px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '8px' }}>
                                <div>
                                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                                    <div style={{ fontWeight: 600, color: '#334155' }}>
                                      Buổi {idx + 1}: {new Date(sch.start_time).toLocaleDateString('vi-VN')}
                                    </div>
                                    <span
                                      data-testid="schedule-session-status-badge"
                                      style={{
                                        fontSize: '11px',
                                        fontWeight: 600,
                                        padding: '2px 8px',
                                        borderRadius: '999px',
                                        background: statusBadge.bg,
                                        color: statusBadge.color,
                                        border: `1px solid ${statusBadge.border}`,
                                        whiteSpace: 'nowrap'
                                      }}
                                    >
                                      {statusBadge.label}
                                    </span>
                                  </div>
                                  <div style={{ color: 'var(--primary)', marginTop: '4px', fontWeight: 500 }}>
                                    {new Date(sch.start_time).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })} - {new Date(sch.end_time).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                                  </div>
                                </div>

                                {attendanceBadge && (
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', paddingTop: '6px', borderTop: '1px dashed #e2e8f0' }}>
                                    <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 500 }}>
                                      Điểm danh:
                                    </span>
                                    <span
                                      data-testid="schedule-attendance-badge"
                                      className={attendanceBadge.className}
                                      style={{
                                        fontSize: '11px',
                                        fontWeight: 600,
                                        padding: '2px 8px',
                                        borderRadius: '999px',
                                        background: attendanceBadge.bg,
                                        color: attendanceBadge.color,
                                        border: `1px solid ${attendanceBadge.border}`,
                                        whiteSpace: 'nowrap'
                                      }}
                                    >
                                      {attendanceBadge.label}
                                    </span>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <p style={{ color: 'var(--text-muted)', fontSize: '14px', margin: 0 }}>Gia sư sẽ bổ sung khung giờ học trực tuyến chi tiết trước ngày khai giảng.</p>
                      )}
                    </div>
                  )}

                  {/* Bài giảng Video / Giáo trình */}
                  <div>
                    <h4 style={{ fontSize: '18px', borderBottom: '1px solid var(--border)', paddingBottom: '8px', marginBottom: '12px' }}>
                      Danh sách Bài giảng & Tài liệu học tập ({course.curriculum?.length || 0} bài)
                    </h4>
                    {isStudentProgressEligible && course.curriculum && course.curriculum.length > 0 && (
                      (() => {
                        const approvedCurriculum = course.curriculum.filter(
                          (item: any) => !item.approval_status || item.approval_status === 'approved'
                        );
                        const totalLessons = approvedCurriculum.length;
                        const doneCount = approvedCurriculum.filter((item: any) =>
                          completedLessonIds.includes(String(item.id || ''))
                        ).length;
                        const percent = totalLessons > 0 ? Math.round((doneCount / totalLessons) * 100) : 0;
                        return (
                          <div
                            style={{
                              background: '#f8fafc',
                              border: '1px solid var(--border)',
                              borderRadius: '10px',
                              padding: '12px 16px',
                              marginBottom: '14px'
                            }}
                          >
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                fontSize: '13px',
                                fontWeight: 600,
                                marginBottom: '8px',
                                color: '#1e293b'
                              }}
                            >
                              <span>Tiến độ hoàn thành: {doneCount}/{totalLessons} bài giảng</span>
                              <span style={{ color: 'var(--primary)' }}>{percent}%</span>
                            </div>
                            <div style={{ height: '7px', background: '#e2e8f0', borderRadius: '999px', overflow: 'hidden' }}>
                              <div
                                style={{
                                  width: `${percent}%`,
                                  height: '100%',
                                  background: 'linear-gradient(90deg, #ff7a3d, #10b981)',
                                  transition: 'width 0.25s ease'
                                }}
                              />
                            </div>
                          </div>
                        );
                      })()
                    )}
                    {course.curriculum && course.curriculum.length > 0 ? (
                      course.curriculum.map((item: any, i: number) => {
                        const lessonId = String(item.id || item.lesson_id || '');
                        const canPlayInlineVideo = Boolean(
                          extractYouTubeVideoId(item.url) || isDirectHtml5VideoUrl(item.url)
                        );
                        const approvalStatus = item.approval_status || 'approved';
                        const isLessonApproved = approvalStatus === 'approved';
                        const canViewThisLesson = isAuthor || isAdmin || isLessonApproved;
                        const hasReadySummary = hasLessonReadyAiSummary(item);
                        const isExpandedSummary = Boolean(expandedSummaryLessonIds[item.id]);
                        const serverDetail = lessonProgressById[lessonId];
                        const liveStat =
                          liveModalWatchStats && liveModalWatchStats.lessonId === lessonId
                            ? liveModalWatchStats
                            : null;
                        const mergedDetail: LessonProgressDetail | undefined =
                          liveStat && liveStat.durationSeconds > 0
                            ? {
                                lesson_id: lessonId,
                                watched_seconds: Math.max(
                                  serverDetail?.watched_seconds ?? 0,
                                  liveStat.watchedSeconds
                                ),
                                video_duration_seconds: Math.max(
                                  serverDetail?.video_duration_seconds ?? 0,
                                  liveStat.durationSeconds
                                ),
                                video_progress_percent: Math.max(
                                  serverDetail?.video_progress_percent ?? 0,
                                  Math.min(
                                    100,
                                    Math.round(
                                      (liveStat.watchedSeconds / liveStat.durationSeconds) * 10000
                                    ) / 100
                                  )
                                ),
                                video_qualified:
                                  Boolean(serverDetail?.video_qualified) ||
                                  (liveStat.watchedSeconds / liveStat.durationSeconds) * 100 >= 80,
                                quiz_passed: Boolean(serverDetail?.quiz_passed),
                                is_completed: Boolean(serverDetail?.is_completed)
                              }
                            : serverDetail;
                        const completionBadges = getLessonCompletionBadges(
                          mergedDetail ||
                            (completedLessonIds.includes(lessonId)
                              ? {
                                  lesson_id: lessonId,
                                  video_qualified: true,
                                  video_progress_percent: 100,
                                  quiz_passed: true,
                                  is_completed: true
                                }
                              : null)
                        );
                        const sharedQuizInfo = lessonQuizzesById[lessonId];
                        const isLoadingQuiz = loadingQuizLessonId === lessonId;
                        return (
                          <div
                            key={item.id || i}
                            style={{
                              padding: '14px 18px',
                              background: 'var(--bg-light)',
                              borderRadius: 'var(--radius-md)',
                              border: '1px solid var(--border)',
                              marginBottom: '10px'
                            }}
                          >
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                gap: '12px',
                                flexWrap: 'wrap'
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: '220px' }}>
                                <div style={{
                                  width: '38px',
                                  height: '38px',
                                  borderRadius: '8px',
                                  background: item.type === 'video' ? '#eff6ff' : item.type === 'pdf' ? '#fef2f2' : '#f0fdf4',
                                  color: item.type === 'video' ? '#2563eb' : item.type === 'pdf' ? '#dc2626' : '#16a34a',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  flexShrink: 0
                                }}>
                                  {item.type === 'video' ? <Video size={20} /> : item.type === 'pdf' ? <FileText size={20} /> : <BookOpen size={20} />}
                                </div>
                                <div>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                    <span style={{ fontWeight: 600, fontSize: '15px', color: 'var(--text-main)' }}>
                                      Bài {i + 1}: {item.title}
                                    </span>
                                    {!hasLessonAccess && hasReadySummary && (
                                      <button
                                        type="button"
                                        onClick={() => toast.info('Đăng ký khóa học để xem Tóm tắt buổi học từ AI và luyện tập Quiz!')}
                                        style={{
                                          fontSize: '11.5px',
                                          fontWeight: 600,
                                          background: '#eef2ff',
                                          color: '#4338ca',
                                          border: '1px solid #c7d2fe',
                                          padding: '2px 8px',
                                          borderRadius: '999px',
                                          cursor: 'pointer'
                                        }}
                                      >
                                        ✨ Có tóm tắt buổi học từ AI
                                      </button>
                                    )}
                                    {item.summary_status === 'processing' && (
                                      <span style={{
                                        fontSize: '11.5px',
                                        background: '#eff6ff',
                                        color: '#1d4ed8',
                                        padding: '2px 8px',
                                        borderRadius: '999px',
                                        fontWeight: 500
                                      }}>
                                        ⏳ AI đang tóm tắt
                                      </span>
                                    )}
                                  </div>
                                  {item.description && (
                                    <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '2px' }}>
                                      {item.description}
                                    </div>
                                  )}
                                </div>
                              </div>

                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                {!isLessonApproved && (
                                  <span
                                    style={{
                                      fontSize: '12px',
                                      fontWeight: 600,
                                      padding: '5px 10px',
                                      borderRadius: '6px',
                                      background: approvalStatus === 'rejected' ? '#fef2f2' : '#fffbeb',
                                      color: approvalStatus === 'rejected' ? '#b91c1c' : '#b45309',
                                      border: approvalStatus === 'rejected' ? '1px solid #fecaca' : '1px solid #fde68a'
                                    }}
                                  >
                                    {approvalStatus === 'rejected'
                                      ? '⚠️ Video đang chờ gia sư cập nhật'
                                      : '⏳ Video đang chờ Admin duyệt'}
                                  </span>
                                )}

                                {isStudentProgressEligible && isLessonApproved && (
                                  <div
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '6px',
                                      flexWrap: 'wrap'
                                    }}
                                  >
                                    <span
                                      data-testid="lesson-video-condition-badge"
                                      style={{
                                        fontSize: '12px',
                                        fontWeight: 600,
                                        padding: '5px 10px',
                                        borderRadius: '999px',
                                        background: completionBadges.videoQualified ? '#ecfdf5' : '#f8fafc',
                                        color: completionBadges.videoQualified ? '#047857' : '#475569',
                                        border: completionBadges.videoQualified
                                          ? '1px solid #a7f3d0'
                                          : '1px solid #cbd5e1'
                                      }}
                                    >
                                      {completionBadges.videoLabel}
                                    </span>
                                    <span
                                      data-testid="lesson-quiz-condition-badge"
                                      style={{
                                        fontSize: '12px',
                                        fontWeight: 600,
                                        padding: '5px 10px',
                                        borderRadius: '999px',
                                        background: completionBadges.quizPassed ? '#ecfdf5' : '#fffbeb',
                                        color: completionBadges.quizPassed ? '#047857' : '#b45309',
                                        border: completionBadges.quizPassed
                                          ? '1px solid #a7f3d0'
                                          : '1px solid #fde68a'
                                      }}
                                    >
                                      {completionBadges.quizLabel}
                                    </span>
                                    {completionBadges.isCompleted && (
                                      <span
                                        data-testid="lesson-completed-badge"
                                        style={{
                                          fontSize: '12px',
                                          fontWeight: 700,
                                          padding: '5px 10px',
                                          borderRadius: '999px',
                                          background: '#dcfce7',
                                          color: '#15803d',
                                          border: '1px solid #86efac',
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '4px'
                                        }}
                                      >
                                        <CheckCircle2 size={13} /> Đã hoàn thành
                                      </span>
                                    )}
                                  </div>
                                )}

                                {hasLessonAccess && canViewThisLesson && (hasReadySummary || item.summary_status === 'processing') && (
                                  <button
                                    type="button"
                                    onClick={() => handleToggleLessonSummary(item)}
                                    style={{
                                      border: isExpandedSummary ? '1px solid #4f46e5' : '1px solid #c7d2fe',
                                      background: isExpandedSummary ? '#4f46e5' : '#eef2ff',
                                      color: isExpandedSummary ? '#ffffff' : '#3730a3',
                                      fontSize: '13px',
                                      fontWeight: 600,
                                      padding: '6px 12px',
                                      borderRadius: '6px',
                                      cursor: 'pointer',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '5px'
                                    }}
                                  >
                                    <Sparkles size={14} /> {isExpandedSummary ? 'Ẩn tóm tắt AI' : '✨ Tóm tắt AI'}
                                  </button>
                                )}

                                {isStudentProgressEligible && isLessonApproved && (
                                  <button
                                    type="button"
                                    disabled={isLoadingQuiz}
                                    onClick={() => void handleNavigateToLessonQuiz(item)}
                                    data-testid={`btn-lesson-shared-quiz-${lessonId}`}
                                    title={
                                      sharedQuizInfo
                                        ? `${sharedQuizInfo.title} (${sharedQuizInfo.question_count} câu)`
                                        : 'Làm bài Quiz chung để hoàn thành buổi học'
                                    }
                                    style={{
                                      border: 'none',
                                      background: completionBadges.quizPassed
                                        ? 'linear-gradient(135deg, #059669, #10b981)'
                                        : 'linear-gradient(135deg, #4f46e5, #7c3aed)',
                                      color: '#fff',
                                      fontSize: '13px',
                                      fontWeight: 600,
                                      padding: '6px 12px',
                                      borderRadius: '6px',
                                      cursor: isLoadingQuiz ? 'wait' : 'pointer',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '5px',
                                      opacity: isLoadingQuiz ? 0.7 : 1
                                    }}
                                  >
                                    <Target size={14} />
                                    {isLoadingQuiz
                                      ? 'Đang tải đề Quiz...'
                                      : completionBadges.quizPassed
                                        ? 'Làm lại Quiz'
                                        : 'Làm Quiz bài học'}
                                  </button>
                                )}

                                {(isAuthor || isAdmin) && isLessonApproved && (
                                  <button
                                    type="button"
                                    disabled={isLoadingTeacherPreviewQuiz || isLocked(`preview-quiz-${lessonId}`)}
                                    onClick={() => {
                                      void runWithLock(`preview-quiz-${lessonId}`, async () => {
                                        setTeacherPreviewQuiz({
                                          lessonId,
                                          lessonTitle: item.title,
                                          quiz: null
                                        });
                                        setIsLoadingTeacherPreviewQuiz(true);
                                        try {
                                          const qRes = await quizApi.getOrGenerateLessonQuiz(lessonId);
                                          if (qRes?.success && qRes.data) {
                                            setTeacherPreviewQuiz({
                                              lessonId,
                                              lessonTitle: item.title,
                                              quiz: qRes.data
                                            });
                                            setLessonQuizzesById((prev) => ({
                                              ...prev,
                                              [lessonId]: {
                                                quiz_id: qRes.data.quiz_id,
                                                lesson_id: lessonId,
                                                title: qRes.data.title,
                                                passing_score: qRes.data.passing_score ?? 5,
                                                question_count: qRes.data.questions?.length ?? 5,
                                                generated_by_ai: Boolean(qRes.data.generated_by_ai),
                                                created_at: prev[lessonId]?.created_at || new Date().toISOString()
                                              }
                                            }));
                                          } else {
                                            toast.error(qRes?.error || 'Không thể tải Quiz chung.');
                                            setTeacherPreviewQuiz(null);
                                          }
                                        } catch (err: any) {
                                          if (isDuplicateRequestError(err)) return;
                                          toast.error(err?.response?.data?.error || 'Không thể tải Quiz chung.');
                                          setTeacherPreviewQuiz(null);
                                        } finally {
                                          setIsLoadingTeacherPreviewQuiz(false);
                                        }
                                      });
                                    }}
                                    style={{
                                      border: '1px solid #ddd6fe',
                                      background: '#faf5ff',
                                      color: '#6d28d9',
                                      fontSize: '13px',
                                      fontWeight: 600,
                                      padding: '6px 12px',
                                      borderRadius: '6px',
                                      cursor: 'pointer',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '5px'
                                    }}
                                  >
                                    <Target size={14} />{' '}
                                    {sharedQuizInfo
                                      ? `Xem Quiz chung (${sharedQuizInfo.question_count} câu)`
                                      : 'Xem / Sinh Quiz chung'}
                                  </button>
                                )}

                                {permissions.canShowWatchVideoButton && canViewThisLesson && item.url && item.url !== '#' ? (
                                  canPlayInlineVideo ? (
                                    <button
                                      onClick={() => handleOpenLessonModal(item)}
                                      style={{
                                        border: 'none',
                                        background: 'var(--primary)',
                                        color: '#fff',
                                        fontSize: '13px',
                                        fontWeight: 600,
                                        padding: '6px 14px',
                                        borderRadius: '6px',
                                        cursor: 'pointer',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '6px'
                                      }}
                                    >
                                      <PlayCircle size={15} /> Xem Video
                                    </button>
                                  ) : (
                                    <a
                                      href={item.url}
                                      onClick={(e) => {
                                        if (!hasLessonAccess) {
                                          e.preventDefault();
                                          toast.error('Bạn cần phải đăng ký mua khóa học và thanh toán thành công mới có quyền truy cập tài liệu này!');
                                        }
                                      }}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      style={{
                                        fontSize: '13px',
                                        color: 'var(--primary)',
                                        fontWeight: 600,
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '4px',
                                        textDecoration: 'none',
                                        background: 'rgba(99, 102, 241, 0.1)',
                                        padding: '6px 12px',
                                        borderRadius: '6px'
                                      }}
                                    >
                                      {item.type === 'pdf' ? 'Tải PDF' : 'Mở liên kết'} <ExternalLink size={14} />
                                    </a>
                                  )
                                ) : permissions.canShowWatchVideoButton && canViewThisLesson && !hasLessonAccess ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      toast.error('Bạn cần phải đăng ký mua khóa học và thanh toán thành công mới có quyền xem video bài giảng này!')
                                    }
                                    style={{
                                      border: '1px solid #cbd5e1',
                                      background: '#f8fafc',
                                      color: '#475569',
                                      fontSize: '13px',
                                      fontWeight: 600,
                                      padding: '6px 12px',
                                      borderRadius: '6px',
                                      cursor: 'pointer',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '6px'
                                    }}
                                  >
                                    🔒 Mua khóa học để xem
                                  </button>
                                ) : null}
                              </div>
                            </div>

                            {hasLessonAccess && canViewThisLesson && isExpandedSummary && (
                              <LessonAiSummaryCard
                                lessonTitle={item.title}
                                summaryDetail={lessonSummariesById[item.id] || null}
                                summaryStatus={item.summary_status}
                                isLoading={Boolean(loadingSummaryIds[item.id])}
                                errorMessage={summaryErrorById[item.id] || null}
                                onPracticeQuiz={() => handleNavigateToLessonQuiz(item)}
                                onClose={() =>
                                  setExpandedSummaryLessonIds((prev) => ({ ...prev, [item.id]: false }))
                                }
                              />
                            )}
                          </div>
                        );
                      })
                    ) : (
                      <p style={{ color: 'var(--text-muted)', padding: '20px 0' }}>
                        Gia sư chưa tải bài giảng nào lên cho khóa học này.
                      </p>
                    )}
                  </div>

                </div>
              )}


              {activeTab === 'instructor' && (
                <div style={{ display: 'flex', gap: '24px', alignItems: 'flex-start', padding: '8px 0' }}>
                  <div style={{ flexShrink: 0 }}>
                    {course.instructorAvatar ? (
                      <img
                        src={course.instructorAvatar}
                        alt={course.instructor}
                        style={{ width: '90px', height: '90px', borderRadius: '50%', objectFit: 'cover', border: '3px solid var(--primary)' }}
                      />
                    ) : (
                      <div style={{ width: '90px', height: '90px', borderRadius: '50%', backgroundColor: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '32px', fontWeight: 'bold', color: '#fff' }}>
                        {course.instructor.charAt(0).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <div>
                    <h4 style={{ fontSize: '20px', marginBottom: '4px' }}>{course.instructor}</h4>
                    {course.instructorSpecialization && (
                      <p style={{ color: 'var(--primary)', fontSize: '14px', fontWeight: 600, marginBottom: '8px' }}>
                        {course.instructorSpecialization}
                      </p>
                    )}
                    <p style={{ color: 'var(--text-muted)', fontSize: '14px', lineHeight: '1.6' }}>
                      {course.instructorBio || `Giáo viên chuyên nghiệp có nhiều năm kinh nghiệm giảng dạy lĩnh vực ${course.subject}.`}
                    </p>
                    {authStorage.getUserRole() !== 'tutor' && authStorage.getUserRole() !== 'admin' && (
                      <button
                        type="button"
                        disabled={isLocked('course-favorite-tutor')}
                        onClick={handleToggleFavoriteTutor}
                        style={{
                          marginTop: '12px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          padding: '6px 14px',
                          borderRadius: '6px',
                          border: '1px solid var(--border)',
                          background: isFavoriteTutor ? '#fef2f2' : '#fff',
                          color: isFavoriteTutor ? '#ef4444' : 'var(--text-main)',
                          fontWeight: 600,
                          fontSize: '13px',
                          cursor: isLocked('course-favorite-tutor') ? 'not-allowed' : 'pointer',
                          opacity: isLocked('course-favorite-tutor') ? 0.65 : 1
                        }}
                      >
                        <Heart size={16} fill={isFavoriteTutor ? '#ef4444' : 'none'} color={isFavoriteTutor ? '#ef4444' : '#64748b'} />
                        {isFavoriteTutor ? 'Đã yêu thích gia sư' : 'Yêu thích gia sư'}
                      </button>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'faqs' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', background: '#f8fafc', padding: '18px 20px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                    <div>
                      <h4 style={{ fontSize: '15.5px', marginBottom: '4px', color: '#0f172a' }}>Khóa học này dành cho ai?</h4>
                      <p style={{ color: 'var(--text-muted)', margin: 0, fontSize: '14px' }}>Khóa học phù hợp với mọi học viên từ cơ bản đến nâng cao muốn nắm vững kiến thức bài bản.</p>
                    </div>
                    <div>
                      <h4 style={{ fontSize: '15.5px', marginBottom: '4px', color: '#0f172a' }}>Học viên được hỗ trợ gì trong quá trình học?</h4>
                      <p style={{ color: 'var(--text-muted)', margin: 0, fontSize: '14px' }}>Học viên có thể xem video/tham gia lớp Live theo lộ trình, luyện tập Quiz AI và đặt câu hỏi trao đổi ngay bên dưới.</p>
                    </div>
                  </div>

                  {/* Thảo luận & Bình luận hỏi đáp */}
                  <div>
                    <h3 className="comments-title" style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '18px', marginBottom: '16px' }}>
                      <MessageSquare size={18} color="var(--primary)" /> Bình luận & Hỏi đáp ({qaComments.length})
                    </h3>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginBottom: '24px' }}>
                      {isLoadingComments ? (
                        <p style={{ color: 'var(--text-muted)' }}>Đang tải bình luận...</p>
                      ) : qaComments.length === 0 ? (
                        <p style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>Chưa có bình luận hỏi đáp nào cho khóa học này.</p>
                      ) : (
                        qaComments.map((comm: any) => (
                          <div key={comm.comment_id} style={{ padding: '14px 16px', background: 'var(--bg-light)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <img
                                  src={comm.user?.avatar_url || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150'}
                                  alt={comm.user?.full_name}
                                  style={{ width: '34px', height: '34px', borderRadius: '50%', objectFit: 'cover' }}
                                />
                                <div>
                                  <div style={{ fontWeight: 600, fontSize: '14.5px' }}>
                                    {comm.user?.full_name || comm.user?.email?.split('@')[0] || 'Học viên'}
                                  </div>
                                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                                    {new Date(comm.created_at).toLocaleDateString('vi-VN')}
                                  </div>
                                </div>
                              </div>
                            </div>
                            <p style={{ margin: '6px 0 0 0', fontSize: '14px', lineHeight: '1.55', color: 'var(--text-main)' }}>{comm.content}</p>
                            {userRole === 'admin' && (
                              <button
                                type="button"
                                disabled={isLocked(`delete-comment-${comm.comment_id}`)}
                                onClick={() => handleDeleteComment(comm.comment_id)}
                                style={{ border: 'none', background: 'none', color: '#ef4444', fontSize: '12px', cursor: isLocked(`delete-comment-${comm.comment_id}`) ? 'not-allowed' : 'pointer', opacity: isLocked(`delete-comment-${comm.comment_id}`) ? 0.5 : 1, marginTop: '8px', padding: 0, display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                              >
                                <Trash2 size={12} /> {isLocked(`delete-comment-${comm.comment_id}`) ? 'Đang xóa...' : 'Xóa bình luận'}
                              </button>
                            )}
                          </div>
                        ))
                      )}
                    </div>

                    {/* Chỉ hiển thị form Để lại bình luận nếu role là Học viên */}
                    {permissions.canPostQuestion && (
                      <div style={{ borderTop: '1px solid var(--border)', paddingTop: '20px' }}>
                        <h4 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '8px', color: 'var(--text-dark)' }}>
                          Để lại bình luận
                        </h4>
                        <p style={{ fontSize: '13.5px', color: 'var(--text-muted)', marginBottom: '14px' }}>
                          Bình luận với tài khoản Học viên: <strong style={{ color: 'var(--primary)' }}>{userName}</strong>
                        </p>

                        {qaErrorMsg && (
                          <div style={{ padding: '12px', background: '#fef2f2', color: '#dc2626', borderRadius: 'var(--radius-sm)', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px' }}>
                            <AlertCircle size={18} />
                            <span>{qaErrorMsg}</span>
                          </div>
                        )}

                        {qaSuccessMsg && (
                          <div style={{ padding: '12px', background: '#ecfdf5', color: '#059669', borderRadius: 'var(--radius-sm)', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px' }}>
                            <CheckCircle2 size={18} />
                            <span>{qaSuccessMsg}</span>
                          </div>
                        )}

                        <form className="comment-form" onSubmit={handleQaCommentSubmit}>
                          <div className="form-group">
                            <label className="form-label" htmlFor="course-qa-text">Nội dung câu hỏi / bình luận*</label>
                            <textarea
                              id="course-qa-text"
                              className="form-input form-textarea"
                              required
                              rows={3}
                              placeholder="Đặt câu hỏi hoặc chia sẻ thắc mắc về khóa học..."
                              value={qaText}
                              onChange={(e) => setQaText(e.target.value)}
                            />
                          </div>
                          <button type="submit" className="submit-comment-btn" disabled={isSubmittingQa}>
                            {isSubmittingQa ? 'Đang gửi...' : 'Gửi bình luận'}
                          </button>
                        </form>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'reviews' && (
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '15px', marginBottom: '24px' }}>
                    <span style={{ fontSize: '36px', fontWeight: 'bold' }}>
                      {reviewComments.length > 0 ? averageRating.toFixed(1) : '0.0'}
                    </span>
                    <div>
                      {renderStars(reviewComments.length > 0 ? Math.round(averageRating) : 0)}
                      <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                        Đánh giá trung bình ({reviewComments.length} lượt đánh giá)
                      </div>
                    </div>
                  </div>

                  {/* List of reviews */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    {isLoadingComments ? (
                      <p style={{ color: 'var(--text-muted)' }}>Đang tải đánh giá...</p>
                    ) : reviewComments.length === 0 ? (
                      <p style={{ color: 'var(--text-muted)' }}>Chưa có đánh giá nào cho khóa học này.</p>
                    ) : (
                      reviewComments.map((comm: any) => (
                        <div key={comm.comment_id} style={{ padding: '16px', background: 'var(--bg-light)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                              <img
                                src={comm.user?.avatar_url || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150'}
                                alt={comm.user?.full_name}
                                style={{ width: '36px', height: '36px', borderRadius: '50%', objectFit: 'cover' }}
                              />
                              <div>
                                <div style={{ fontWeight: 600, fontSize: '15px' }}>{comm.user?.full_name || comm.user?.email?.split('@')[0] || 'Học viên'}</div>
                                <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                                  {new Date(comm.created_at).toLocaleDateString('vi-VN')}
                                </div>
                              </div>
                            </div>
                            {comm.rating && renderStars(comm.rating)}
                          </div>
                          <p style={{ margin: '8px 0 0 0', fontSize: '14px', lineHeight: '1.5', color: 'var(--text-main)' }}>{comm.content}</p>
                          {userRole === 'admin' && (
                            <button
                              type="button"
                              disabled={isLocked(`delete-comment-${comm.comment_id}`)}
                              onClick={() => handleDeleteComment(comm.comment_id)}
                              style={{ border: 'none', background: 'none', color: '#ef4444', fontSize: '12px', cursor: isLocked(`delete-comment-${comm.comment_id}`) ? 'not-allowed' : 'pointer', opacity: isLocked(`delete-comment-${comm.comment_id}`) ? 0.5 : 1, marginTop: '8px', padding: 0, display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                            >
                              <Trash2 size={12} /> {isLocked(`delete-comment-${comm.comment_id}`) ? 'Đang xóa...' : 'Xóa đánh giá'}
                            </button>
                          )}
                        </div>
                      ))
                    )}
                  </div>

                  {/* Form Đánh giá: chỉ hiển thị khi role là Học viên */}
                  {permissions.isStudent && (
                    <div className="comments-section" style={{ marginTop: '32px', paddingTop: '28px' }}>
                      <h3 className="comments-title" style={{ fontSize: '18px', marginBottom: '14px' }}>
                        Đánh giá khóa học
                      </h3>

                      {isCheckingEnrollment ? (
                        <div style={{ padding: '16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '14px' }}>
                          Đang kiểm tra trạng thái đăng ký khóa học...
                        </div>
                      ) : !permissions.canSubmitReview ? (
                        <div style={{
                          padding: '16px 20px',
                          backgroundColor: '#fef9ec',
                          border: '1px dashed #f59e0b',
                          borderRadius: 'var(--radius-md)',
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '12px'
                        }}>
                          <span style={{ fontSize: '22px', flexShrink: 0 }}>🔒</span>
                          <div>
                            <p style={{ fontWeight: 700, fontSize: '14.5px', color: '#92400e', margin: '0 0 4px 0' }}>
                              Bạn chỉ được xem đánh giá
                            </p>
                            <p style={{ fontSize: '13.5px', color: '#a16207', lineHeight: 1.5, margin: 0 }}>
                              {permissions.reviewBlockedReason}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <>
                          <p style={{ fontSize: '14px', color: 'var(--text-muted)', marginBottom: '14px' }}>
                            Đánh giá với tài khoản Học viên: <strong style={{ color: 'var(--primary)' }}>{userName}</strong>
                          </p>

                          {errorMsg && (
                            <div style={{ padding: '12px', background: '#fef2f2', color: '#dc2626', borderRadius: 'var(--radius-sm)', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px' }}>
                              <AlertCircle size={18} />
                              <span>{errorMsg}</span>
                            </div>
                          )}

                          {successMsg && (
                            <div style={{ padding: '12px', background: '#ecfdf5', color: '#059669', borderRadius: 'var(--radius-sm)', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px' }}>
                              <CheckCircle2 size={18} />
                              <span>{successMsg}</span>
                            </div>
                          )}

                          <form className="comment-form" onSubmit={handleReviewSubmit}>
                            <div className="form-group" style={{ marginBottom: '12px' }}>
                              <label className="form-label">Chọn mức độ đánh giá (Điểm số):</label>
                              <div style={{ display: 'flex', gap: '8px', marginTop: '6px', flexWrap: 'wrap' }}>
                                {[1, 2, 3, 4, 5].map((starNum) => (
                                  <button
                                    type="button"
                                    key={starNum}
                                    onClick={() => setSelectedRating(starNum)}
                                    style={{
                                      background: selectedRating >= starNum ? '#fef3c7' : 'var(--bg-light)',
                                      border: selectedRating >= starNum ? '1px solid #f59e0b' : '1px solid var(--border)',
                                      borderRadius: '6px',
                                      padding: '6px 12px',
                                      cursor: 'pointer',
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '4px',
                                      fontWeight: 600,
                                      color: selectedRating >= starNum ? '#d97706' : 'var(--text-muted)'
                                    }}
                                  >
                                    <Star size={14} fill={selectedRating >= starNum ? '#f59e0b' : 'none'} color={selectedRating >= starNum ? '#f59e0b' : '#94a3b8'} />
                                    {starNum} Sao
                                  </button>
                                ))}
                              </div>
                            </div>

                            <div className="form-group">
                              <label className="form-label" htmlFor="course-comment-text">Nhận xét của bạn*</label>
                              <textarea
                                id="course-comment-text"
                                className="form-input form-textarea"
                                required
                                rows={4}
                                placeholder="Chia sẻ trải nghiệm học tập của bạn về khóa học này..."
                                value={commentText}
                                onChange={(e) => setCommentText(e.target.value)}
                              />
                            </div>

                            <button type="submit" className="submit-comment-btn" disabled={isSubmitting}>
                              {isSubmitting ? 'Đang gửi...' : 'Gửi đánh giá'}
                            </button>
                          </form>
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

          </div>

        </div>
      </div>
      {/* Video Modal Player */}
      {selectedLessonModal && (() => {
        const modalLessonId = String(selectedLessonModal.id || selectedLessonModal.lesson_id || '');
        const modalDetail = lessonProgressById[modalLessonId];
        const modalLiveStat =
          liveModalWatchStats && liveModalWatchStats.lessonId === modalLessonId
            ? liveModalWatchStats
            : null;
        const modalMerged: LessonProgressDetail | undefined =
          modalLiveStat && modalLiveStat.durationSeconds > 0
            ? {
                lesson_id: modalLessonId,
                watched_seconds: Math.max(
                  modalDetail?.watched_seconds ?? 0,
                  modalLiveStat.watchedSeconds
                ),
                video_duration_seconds: Math.max(
                  modalDetail?.video_duration_seconds ?? 0,
                  modalLiveStat.durationSeconds
                ),
                video_progress_percent: Math.max(
                  modalDetail?.video_progress_percent ?? 0,
                  Math.min(
                    100,
                    Math.round((modalLiveStat.watchedSeconds / modalLiveStat.durationSeconds) * 10000) / 100
                  )
                ),
                video_qualified:
                  Boolean(modalDetail?.video_qualified) ||
                  (modalLiveStat.watchedSeconds / modalLiveStat.durationSeconds) * 100 >= 80,
                quiz_passed: Boolean(modalDetail?.quiz_passed),
                is_completed: Boolean(modalDetail?.is_completed)
              }
            : modalDetail;
        const modalBadges = getLessonCompletionBadges(
          modalMerged ||
            (completedLessonIds.includes(modalLessonId)
              ? {
                  lesson_id: modalLessonId,
                  video_qualified: true,
                  video_progress_percent: 100,
                  quiz_passed: true,
                  is_completed: true
                }
              : null)
        );
        const modalQuizLoading = loadingQuizLessonId === modalLessonId;

        return (
          <div className="modal-overlay" style={{ zIndex: 1000 }}>
            <div className="modal-card" style={{ maxWidth: '860px', width: '95%', padding: '20px', maxHeight: '90vh', overflowY: 'auto' }}>
              <div className="modal-header" style={{ marginBottom: '15px', gap: '12px', flexWrap: 'wrap' }}>
                <div>
                  <h3 style={{ fontSize: '18px', margin: 0 }}>{selectedLessonModal.title}</h3>
                  {selectedLessonModal.description && (
                    <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: '4px 0 0 0' }}>{selectedLessonModal.description}</p>
                  )}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  {isStudentProgressEligible && (
                    <>
                      <span
                        style={{
                          fontSize: '12px',
                          fontWeight: 600,
                          padding: '5px 10px',
                          borderRadius: '999px',
                          background: modalBadges.videoQualified ? '#ecfdf5' : '#f8fafc',
                          color: modalBadges.videoQualified ? '#047857' : '#475569',
                          border: modalBadges.videoQualified ? '1px solid #a7f3d0' : '1px solid #cbd5e1'
                        }}
                      >
                        {modalBadges.videoLabel}
                      </span>
                      <span
                        style={{
                          fontSize: '12px',
                          fontWeight: 600,
                          padding: '5px 10px',
                          borderRadius: '999px',
                          background: modalBadges.quizPassed ? '#ecfdf5' : '#fffbeb',
                          color: modalBadges.quizPassed ? '#047857' : '#b45309',
                          border: modalBadges.quizPassed ? '1px solid #a7f3d0' : '1px solid #fde68a'
                        }}
                      >
                        {modalBadges.quizLabel}
                      </span>
                      <button
                        type="button"
                        disabled={modalQuizLoading}
                        onClick={() => void handleNavigateToLessonQuiz(selectedLessonModal)}
                        style={{
                          border: 'none',
                          background: modalBadges.quizPassed
                            ? 'linear-gradient(135deg, #059669, #10b981)'
                            : 'linear-gradient(135deg, #4f46e5, #7c3aed)',
                          color: '#ffffff',
                          fontSize: '12.5px',
                          fontWeight: 600,
                          padding: '6px 12px',
                          borderRadius: '8px',
                          cursor: modalQuizLoading ? 'wait' : 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px'
                        }}
                      >
                        <Target size={14} />
                        {modalQuizLoading
                          ? 'Đang tải đề...'
                          : modalBadges.quizPassed
                            ? 'Làm lại Quiz'
                            : 'Làm Quiz bài học'}
                      </button>
                    </>
                  )}
                  {returnToQuizContext && (
                    <button
                      type="button"
                      onClick={() => {
                        const ctx = returnToQuizContext;
                        setSelectedLessonModal(null);
                        setLiveModalWatchStats(null);
                        setReturnToQuizContext(null);
                        if (ctx.isLocal) {
                          setLessonQuizResult(ctx.result);
                          setLessonQuizResultOpen(true);
                        } else if (ctx.returnPath) {
                          navigate(ctx.returnPath, {
                            state: { reopenQuizResult: ctx.result }
                          });
                        }
                      }}
                      style={{
                        border: '1px solid #c7d2fe',
                        background: '#eef2ff',
                        color: '#4338ca',
                        fontSize: '12.5px',
                        fontWeight: 600,
                        padding: '6px 12px',
                        borderRadius: '8px',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px'
                      }}
                    >
                      <ArrowLeft size={14} />
                      Quay lại kết quả
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={returnToQuizContext ? 'Đóng video và quay lại kết quả bài thi' : 'Đóng video'}
                    onClick={() => {
                      const ctx = returnToQuizContext;
                      setSelectedLessonModal(null);
                      setLiveModalWatchStats(null);
                      if (ctx) {
                        setReturnToQuizContext(null);
                        if (ctx.isLocal) {
                          setLessonQuizResult(ctx.result);
                          setLessonQuizResultOpen(true);
                        } else if (ctx.returnPath) {
                          navigate(ctx.returnPath, {
                            state: { reopenQuizResult: ctx.result }
                          });
                        }
                      }
                    }}
                    className="btn-close"
                    style={{ border: 'none', background: 'none', cursor: 'pointer' }}
                  >
                    <X size={20} />
                  </button>
                </div>
              </div>

              <LessonVideoPlayer
                lessonId={modalLessonId}
                title={selectedLessonModal.title}
                videoUrl={selectedLessonModal.url}
                initialTimeSeconds={selectedLessonModal.initialTimeSeconds}
                canTrackProgress={isStudentProgressEligible}
                onLiveStatsChange={(watchedSeconds, durationSeconds) => {
                  setLiveModalWatchStats({ lessonId: modalLessonId, watchedSeconds, durationSeconds });
                }}
                onReportProgress={(watchedSeconds, durationSeconds) => {
                  void handleReportWatchProgress(modalLessonId, watchedSeconds, durationSeconds);
                }}
              />

              {hasLessonAccess && (hasLessonReadyAiSummary(selectedLessonModal) || selectedLessonModal.summary_status === 'processing' || Boolean(lessonSummariesById[selectedLessonModal.id])) && (
                <LessonAiSummaryCard
                  lessonTitle={selectedLessonModal.title}
                  summaryDetail={lessonSummariesById[selectedLessonModal.id] || null}
                  summaryStatus={selectedLessonModal.summary_status}
                  isLoading={Boolean(loadingSummaryIds[selectedLessonModal.id])}
                  errorMessage={summaryErrorById[selectedLessonModal.id] || null}
                  onPracticeQuiz={() => void handleNavigateToLessonQuiz(selectedLessonModal)}
                />
              )}
            </div>
          </div>
        );
      })()}

      {/* Shared Lesson Quiz Exam Overlay */}
      {activeLessonQuiz && (
        <div className="modal-overlay" style={{ zIndex: 1100, overflowY: 'auto', padding: '24px 12px' }}>
          <div
            className="modal-card"
            style={{ maxWidth: '920px', width: '100%', padding: '24px', maxHeight: '92vh', overflowY: 'auto' }}
          >
            <QuizExamView
              quiz={activeLessonQuiz.quiz}
              isSubmitting={isSubmittingLessonQuiz}
              onSubmit={handleSubmitSharedLessonQuiz}
              onExit={() => setActiveLessonQuiz(null)}
            />
          </div>
        </div>
      )}

      {/* Shared Lesson Quiz Result Modal */}
      <QuizResultModal
        isOpen={lessonQuizResultOpen}
        onClose={() => setLessonQuizResultOpen(false)}
        result={lessonQuizResult}
        onJumpToVideo={({ courseId: targetCourseId, lessonId: targetLessonId, timestampSeconds, result }: JumpToVideoSourceParams) => {
          const parsedTime =
            typeof timestampSeconds === 'number' && Number.isFinite(timestampSeconds)
              ? Math.max(0, Math.floor(timestampSeconds))
              : 0;

          if (course && String(course.course_id || courseId || '') === String(targetCourseId)) {
            const curriculumList = Array.isArray(course.curriculum) ? course.curriculum : [];
            const targetLesson = curriculumList.find(
              (item: any) => String(item.id || item.lesson_id || '') === String(targetLessonId)
            );
            if (targetLesson) {
              setLessonQuizResultOpen(false);
              setActiveTab('curriculum');
              setReturnToQuizContext({ result, isLocal: true });
              setSelectedLessonModal({
                ...targetLesson,
                initialTimeSeconds: parsedTime
              });
              return;
            }
          }

          navigate(
            `/courses/${targetCourseId}?lessonId=${targetLessonId}${
              typeof timestampSeconds === 'number' ? `&t=${parsedTime}` : ''
            }`,
            {
              state: {
                returnToQuizResult: {
                  returnPath: `/courses/${courseId}`,
                  result
                }
              }
            }
          );
        }}
      />

      {/* Tutor / Admin Shared Quiz Preview Modal */}
      <LessonQuizPreviewModal
        isOpen={Boolean(teacherPreviewQuiz)}
        onClose={() => setTeacherPreviewQuiz(null)}
        lessonTitle={teacherPreviewQuiz?.lessonTitle}
        quiz={teacherPreviewQuiz?.quiz ?? null}
        isLoading={isLoadingTeacherPreviewQuiz}
        isRegenerating={isRegeneratingTeacherQuiz}
        onRegenerate={
          teacherPreviewQuiz
            ? async () => {
                setIsRegeneratingTeacherQuiz(true);
                try {
                  const res = await quizApi.regenerateLessonQuiz(teacherPreviewQuiz.lessonId);
                  if (res?.success && res.data) {
                    setTeacherPreviewQuiz({
                      ...teacherPreviewQuiz,
                      quiz: res.data
                    });
                    setLessonQuizzesById((prev) => ({
                      ...prev,
                      [teacherPreviewQuiz.lessonId]: {
                        quiz_id: res.data.quiz_id,
                        lesson_id: teacherPreviewQuiz.lessonId,
                        title: res.data.title,
                        passing_score: res.data.passing_score ?? 5,
                        question_count: res.data.questions?.length ?? 5,
                        generated_by_ai: true,
                        created_at: new Date().toISOString()
                      }
                    }));
                    toast.success('Đã tạo lại đề Quiz chung mới cho bài giảng!');
                  } else {
                    toast.error(res?.error || 'Không thể sinh lại đề Quiz.');
                  }
                } catch (err: any) {
                  toast.error(err?.response?.data?.error || 'Không thể sinh lại đề Quiz.');
                } finally {
                  setIsRegeneratingTeacherQuiz(false);
                }
              }
            : undefined
        }
      />
    </div>
  );
};

export default CourseDetail;
