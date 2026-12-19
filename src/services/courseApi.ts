import axiosClient from './axiosClient';
import type { AttendanceStatus } from './classroomApi';
import type {
  CourseLessonItem,
  LessonSummaryApiResponse,
  LessonSummaryDetailData,
  UpdateLessonSummaryRequest
} from '../types/lessonSummary.types';

export interface StudentCourseScheduleAttendanceItem {
  schedule_id: string;
  status: AttendanceStatus;
  first_joined_at: string | null;
  last_left_at: string | null;
  total_duration_seconds: number;
  is_manual_override: boolean;
  note: string | null;
}

export interface StudentCourseAttendanceResponse {
  success: boolean;
  data?: {
    course_id: string;
    attendances: Record<string, StudentCourseScheduleAttendanceItem>;
  };
  error?: string;
}

export interface LessonProgressDetail {
  lesson_id: string;
  watched_seconds: number;
  video_duration_seconds: number;
  video_progress_percent: number;
  video_qualified: boolean;
  quiz_passed: boolean;
  passed_attempt_id?: string | null;
  is_completed: boolean;
  completed_at?: string | null;
}

export interface CourseProgressData {
  completed_lesson_ids: string[];
  total_lessons: number;
  completed_lessons: number;
  progress: number;
  lesson_progress_map?: Record<string, LessonProgressDetail>;
}

export interface SharedLessonQuizSummary {
  quiz_id: string;
  lesson_id: string;
  title: string;
  passing_score: number | null;
  question_count: number;
  generated_by_ai: boolean;
  created_at: string;
}

export interface LessonUpsertPayload {
  title?: string;
  video_url?: string;
  description?: string;
  order_index?: number;
  auto_summarize?: boolean;
  file?: File | null;
}

function buildLessonFormPayload(data: LessonUpsertPayload): FormData | Omit<LessonUpsertPayload, 'file'> {
  if (!data.file) {
    const { file: _ignoredFile, ...jsonBody } = data;
    return jsonBody;
  }

  const formData = new FormData();
  if (data.title !== undefined) formData.append('title', data.title);
  if (data.video_url !== undefined) formData.append('video_url', data.video_url);
  if (data.description !== undefined) formData.append('description', data.description);
  if (data.order_index !== undefined) formData.append('order_index', String(data.order_index));
  if (data.auto_summarize !== undefined) {
    formData.append('auto_summarize', String(data.auto_summarize));
  }
  formData.append('file', data.file);
  return formData;
}

export const mapBackendCourseToFrontend = (beCourse: any) => {
  const isFree = Number(beCourse.price) === 0;
  return {
    course_id: beCourse.course_id,
    title: beCourse.title,
    subject: beCourse.subject_relation?.name || beCourse.subject || 'Môn học',
    description: beCourse.description || '',
    price: Number(beCourse.price),
    oldPrice: beCourse.oldPrice || undefined,
    isFree: isFree,
    type: beCourse.type || 'online',
    start_date: beCourse.start_date || null,
    end_date: beCourse.end_date || null,
    duration_months: beCourse.duration_months || null,
    duration: beCourse.duration_months 
      ? `${beCourse.duration_months} Tháng (${beCourse.total_sessions || 1} Buổi)`
      : `${beCourse.total_sessions || 1} Buổi (${beCourse.duration_minutes || 60} Phút/Buổi)`,
    studentsCount: beCourse.studentsCount !== undefined ? beCourse.studentsCount : 0,
    rating: Number(beCourse.tutor?.rating) || 5,
    reviewCount: beCourse.tutor?.review_count || 0,
    level: beCourse.level || 'Beginner',
    categories: Array.isArray(beCourse.tags) ? beCourse.tags : (beCourse.tags ? JSON.parse(JSON.stringify(beCourse.tags)) : []),
    instructor: beCourse.tutor?.user?.full_name || 'Gia sư',
    instructorAvatar: beCourse.tutor?.user?.avatar_url || null,
    instructorBio: beCourse.tutor?.bio || null,
    tutorAccountStatus: beCourse.tutor?.user?.status || 'active',
    instructorSpecialization: beCourse.tutor?.specialization || null,
    thumbnail: beCourse.thumbnail_url || 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=500&auto=format&fit=crop&q=60',
    lessonsCount: (beCourse.lessons && beCourse.lessons.length > 0) ? beCourse.lessons.length : (beCourse.total_sessions || 0),
    quizzesCount: beCourse.quizzes?.length || 0,
    schedules: beCourse.schedules || [],
    course_days: beCourse.course_days || [],
    lessons: beCourse.lessons || [],
    documents: beCourse.documents || [],
    curriculum: (beCourse.lessons || []).map((lesson: any) => ({
      id: lesson.lesson_id,
      title: lesson.title,
      description: lesson.description || '',
      type: 'video',
      url: lesson.video_url || null,
      approval_status: lesson.approval_status || 'approved',
      rejection_reason: lesson.rejection_reason || null,
      reviewed_at: lesson.reviewed_at || null,
      summary_status: lesson.summary_status || 'none',
      has_ai_summary: Boolean(lesson.has_ai_summary),
      summary_error: lesson.summary_error || null,
      summary_updated_at: lesson.summary_updated_at || null,
      createdAt: lesson.created_at
    })),
    tutor_id: beCourse.tutor_id || '',
  };
};

export const courseApi = {
  getAll: async (params?: any) => {
    const response = await axiosClient.get('/courses', { params });
    return response.data;
  },

  getDetail: async (courseId: string) => {
    const response = await axiosClient.get(`/courses/${courseId}`);
    return response.data;
  },

  create: async (data: any) => {
    const response = await axiosClient.post('/courses', data);
    return response.data;
  },

  update: async (courseId: string, data: any) => {
    const response = await axiosClient.patch(`/courses/${courseId}`, data);
    return response.data;
  },

  delete: async (courseId: string) => {
    const response = await axiosClient.delete(`/courses/${courseId}`);
    return response.data;
  },

  addSchedule: async (courseId: string, data: any) => {
    const response = await axiosClient.post(`/courses/${courseId}/schedules`, data);
    return response.data;
  },

  // Course Video Lessons (CourseLesson)
  addLesson: async (
    courseId: string,
    data: LessonUpsertPayload & { title: string; video_url: string }
  ): Promise<LessonSummaryApiResponse<CourseLessonItem>> => {
    const body = buildLessonFormPayload(data);
    const response = await axiosClient.post(`/courses/${courseId}/lessons`, body, {
      headers: body instanceof FormData ? { 'Content-Type': 'multipart/form-data' } : undefined
    });
    return response.data;
  },

  updateLesson: async (
    courseId: string,
    lessonId: string,
    data: LessonUpsertPayload
  ): Promise<LessonSummaryApiResponse<CourseLessonItem>> => {
    const body = buildLessonFormPayload(data);
    const response = await axiosClient.patch(`/courses/${courseId}/lessons/${lessonId}`, body, {
      headers: body instanceof FormData ? { 'Content-Type': 'multipart/form-data' } : undefined
    });
    return response.data;
  },

  deleteLesson: async (courseId: string, lessonId: string) => {
    const response = await axiosClient.delete(`/courses/${courseId}/lessons/${lessonId}`);
    return response.data;
  },

  getLessonSummary: async (
    courseId: string,
    lessonId: string
  ): Promise<LessonSummaryApiResponse<LessonSummaryDetailData>> => {
    const response = await axiosClient.get(`/courses/${courseId}/lessons/${lessonId}/summary`);
    return response.data;
  },

  summarizeLesson: async (
    courseId: string,
    lessonId: string,
    options?: { video_url?: string; file?: File | null }
  ): Promise<
    LessonSummaryApiResponse<{ lesson_id: string; course_id: string; summary_status: 'processing' }>
  > => {
    let body: FormData | { video_url?: string } = options?.video_url
      ? { video_url: options.video_url }
      : {};
    let headers: Record<string, string> | undefined;

    if (options?.file) {
      const formData = new FormData();
      if (options.video_url) formData.append('video_url', options.video_url);
      formData.append('file', options.file);
      body = formData;
      headers = { 'Content-Type': 'multipart/form-data' };
    }

    const response = await axiosClient.post(
      `/courses/${courseId}/lessons/${lessonId}/summarize`,
      body,
      headers ? { headers } : undefined
    );
    return response.data;
  },

  updateLessonSummary: async (
    courseId: string,
    lessonId: string,
    data: UpdateLessonSummaryRequest
  ): Promise<LessonSummaryApiResponse<LessonSummaryDetailData>> => {
    const response = await axiosClient.patch(`/courses/${courseId}/lessons/${lessonId}/summary`, data);
    return response.data;
  },

  // Course Documents / Attachments
  getCourseDocuments: async (courseId: string) => {
    const response = await axiosClient.get(`/courses/${courseId}/documents`);
    return response.data;
  },

  addCourseDocument: async (courseId: string, data: { title: string; file_url?: string; file_type?: string; description?: string }) => {
    const response = await axiosClient.post(`/courses/${courseId}/documents`, data);
    return response.data;
  },

  updateCourseDocument: async (docId: string, data: { title?: string; file_url?: string; file_type?: string; description?: string }) => {
    const response = await axiosClient.patch(`/courses/documents/${docId}`, data);
    return response.data;
  },

  deleteCourseDocument: async (docId: string) => {
    const response = await axiosClient.delete(`/courses/documents/${docId}`);
    return response.data;
  },

  // Comments
  getComments: async (courseId: string) => {
    const response = await axiosClient.get(`/courses/${courseId}/comments`);
    return response.data;
  },

  createComment: async (courseId: string, content: string, rating?: number) => {
    const response = await axiosClient.post(`/courses/${courseId}/comments`, { content, rating });
    return response.data;
  },

  deleteComment: async (commentId: string) => {
    const response = await axiosClient.delete(`/courses/comments/${commentId}`);
    return response.data;
  },

  // Student lesson progress (80% video watch + quiz pass)
  getProgress: async (
    courseId: string
  ): Promise<{ success: boolean; data?: CourseProgressData; error?: string }> => {
    const response = await axiosClient.get(`/courses/${courseId}/progress`);
    return response.data;
  },

  reportWatchProgress: async (
    courseId: string,
    lessonId: string,
    payload: { watched_seconds: number; duration_seconds: number }
  ): Promise<{
    success: boolean;
    data?: CourseProgressData & { lesson_progress?: LessonProgressDetail };
    error?: string;
  }> => {
    const response = await axiosClient.post(
      `/courses/${courseId}/lessons/${lessonId}/watch-progress`,
      payload
    );
    return response.data;
  },

  getCourseLessonQuizzes: async (
    courseId: string
  ): Promise<{ success: boolean; data?: Record<string, SharedLessonQuizSummary>; error?: string }> => {
    const response = await axiosClient.get(`/courses/${courseId}/lesson-quizzes`);
    return response.data;
  },

  getMyAttendance: async (courseId: string): Promise<StudentCourseAttendanceResponse> => {
    const response = await axiosClient.get<StudentCourseAttendanceResponse>(
      `/courses/${courseId}/my-attendance`
    );
    return response.data;
  }
};
