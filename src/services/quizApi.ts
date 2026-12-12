import axiosClient from './axiosClient';
import type { QuizDifficulty } from '../components/student/GenerateQuizModal';
import type {
  ExamQuizData,
  SubmitQuizAnswerPayload
} from '../components/student/QuizExamView';
import type { QuizResultData } from '../components/student/QuizResultModal';

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  error?: string;
}

export interface GenerateAiQuizPayload {
  courseId: string;
  lessonId?: string;
  lessonIds?: string[];
  topic?: string;
  difficulty: QuizDifficulty;
  numQuestions: number;
  courseTitle?: string;
}

export interface GeneratedQuizOption {
  option_id: string;
  question_id: string;
  content: string;
  is_correct: boolean;
  order_index: number;
}

export interface GeneratedQuizQuestion {
  question_id: string;
  quiz_id: string;
  question_text: string;
  question_type?: string;
  explanation?: string | null;
  source_lesson_id?: string | null;
  source_lesson?: {
    lesson_id: string;
    title: string;
    order_index: number;
  } | null;
  source_timestamp_seconds?: number | null;
  points?: number;
  order_index: number;
  options: GeneratedQuizOption[];
}

export interface GeneratedQuizData extends ExamQuizData {
  course_id: string;
  max_attempts: number;
  passing_score: number | null;
  status: string;
  generated_by_ai: boolean;
  ai_model_version?: string | null;
  questions: GeneratedQuizQuestion[];
}

export interface SubmitQuizPayload {
  answers: SubmitQuizAnswerPayload[];
  durationSeconds?: number;
}

export interface QuestionScoringDetail {
  question_id: string;
  selected_option_id: string | null;
  correct_option_id: string;
  is_correct: boolean;
  points_earned: number;
  max_points: number;
  explanation?: string | null;
  source_lesson_id?: string | null;
  source_lesson_title?: string | null;
  source_lesson_order_index?: number | null;
  source_timestamp_seconds?: number | null;
}

export interface SubmittedAttemptRecord {
  attempt_id: string;
  student_id: string;
  quiz_id: string;
  score: number | string;
  total_points: number;
  is_passed: boolean;
  duration_seconds?: number | null;
  completed_at?: string | null;
}

export interface SubmitQuizResult {
  score: number;
  total_points: number;
  correct_count: number;
  total_questions: number;
  passing_score: number;
  is_passed: boolean;
  details: QuestionScoringDetail[];
  attempt: SubmittedAttemptRecord;
}

export interface EnrichedScoringDetail extends QuestionScoringDetail {
  question_text: string;
  selected_option_content: string | null;
  correct_option_content: string;
  explanation: string;
  source_lesson_id: string | null;
  source_lesson_title: string | null;
  source_lesson_order_index: number | null;
  source_timestamp_seconds: number | null;
}

export interface EnrichedSubmitQuizResult extends SubmitQuizResult {
  quizTitle: string;
  courseId?: string;
  enrichedDetails: EnrichedScoringDetail[];
}

export interface AttemptOptionDetail {
  option_id: string;
  content: string;
  is_correct: boolean;
  order_index: number;
}

export interface AttemptQuestionDetail {
  question_id: string;
  question_text: string;
  question_type: string;
  explanation: string | null;
  source_lesson_id?: string | null;
  source_lesson_title?: string | null;
  source_lesson_order_index?: number | null;
  source_timestamp_seconds?: number | null;
  points: number;
  order_index: number;
  selected_option_id: string | null;
  correct_option_id: string | null;
  is_correct: boolean;
  options: AttemptOptionDetail[];
}

export interface AttemptDetailApiData {
  attempt_id: string;
  quiz_id: string;
  quiz_title: string;
  course_id: string;
  course_title: string;
  score: number;
  total_points: number;
  passing_score: number;
  is_passed: boolean;
  duration_seconds: number | null;
  started_at: string;
  completed_at: string | null;
  questions: AttemptQuestionDetail[];
}

/**
 * Chuyển đổi kết quả sau khi nộp bài thành dữ liệu chuẩn cho QuizResultModal.
 */
export function mapSubmitResultToModalData(
  enriched: EnrichedSubmitQuizResult
): QuizResultData {
  return {
    attempt_id: enriched.attempt.attempt_id,
    quiz_id: enriched.attempt.quiz_id,
    course_id: enriched.courseId,
    quiz_title: enriched.quizTitle,
    score: enriched.score,
    total_points: enriched.total_points,
    correct_count: enriched.correct_count,
    total_questions: enriched.total_questions,
    passing_score: enriched.passing_score,
    is_passed: enriched.is_passed,
    duration_seconds: enriched.attempt.duration_seconds ?? null,
    completed_at: enriched.attempt.completed_at ?? null,
    questions: enriched.enrichedDetails.map((detail) => ({
      question_id: detail.question_id,
      question_text: detail.question_text,
      explanation: detail.explanation,
      source_lesson_id: detail.source_lesson_id ?? null,
      source_lesson_title: detail.source_lesson_title ?? null,
      source_lesson_order_index: detail.source_lesson_order_index ?? null,
      source_timestamp_seconds: detail.source_timestamp_seconds ?? null,
      selected_option_id: detail.selected_option_id,
      correct_option_id: detail.correct_option_id,
      selected_option_content: detail.selected_option_content,
      correct_option_content: detail.correct_option_content,
      is_correct: detail.is_correct
    }))
  };
}

/**
 * Chuyển đổi response từ GET /api/quizzes/attempts/:attemptId thành dữ liệu cho QuizResultModal.
 */
export function mapAttemptDetailToModalData(
  detail: AttemptDetailApiData
): QuizResultData {
  return {
    attempt_id: detail.attempt_id,
    quiz_id: detail.quiz_id,
    course_id: detail.course_id,
    quiz_title: detail.quiz_title,
    course_title: detail.course_title,
    score: detail.score,
    total_points: detail.total_points,
    correct_count: detail.questions.filter((q) => q.is_correct).length,
    total_questions: detail.questions.length,
    passing_score: detail.passing_score,
    is_passed: detail.is_passed,
    duration_seconds: detail.duration_seconds,
    completed_at: detail.completed_at,
    questions: detail.questions.map((q) => ({
      question_id: q.question_id,
      question_text: q.question_text,
      explanation: q.explanation,
      source_lesson_id: q.source_lesson_id ?? null,
      source_lesson_title: q.source_lesson_title ?? null,
      source_lesson_order_index: q.source_lesson_order_index ?? null,
      source_timestamp_seconds: q.source_timestamp_seconds ?? null,
      selected_option_id: q.selected_option_id,
      correct_option_id: q.correct_option_id,
      is_correct: q.is_correct,
      options: q.options
    }))
  };
}

/**
 * Ghép kết quả chấm điểm từ API nộp bài với nội dung câu hỏi và lời giải thích chi tiết.
 */
export function buildEnrichedSubmitResult(
  submitResult: SubmitQuizResult,
  quizData?: Pick<GeneratedQuizData, 'title' | 'questions' | 'course_id'> | null
): EnrichedSubmitQuizResult {
  const questionMap = new Map<string, GeneratedQuizQuestion>();
  if (quizData) {
    for (const q of quizData.questions) {
      questionMap.set(q.question_id, q);
    }
  }

  const enrichedDetails: EnrichedScoringDetail[] = submitResult.details.map((detail, idx) => {
    const matchedQuestion = questionMap.get(detail.question_id);
    const selectedOpt = matchedQuestion?.options.find(
      (opt) => opt.option_id === detail.selected_option_id
    );
    const correctOpt = matchedQuestion?.options.find(
      (opt) => opt.option_id === detail.correct_option_id
    );

    return {
      ...detail,
      question_text: matchedQuestion?.question_text || `Câu hỏi ${idx + 1}`,
      selected_option_content: selectedOpt?.content || null,
      correct_option_content: correctOpt?.content || detail.correct_option_id,
      explanation:
        detail.explanation ||
        matchedQuestion?.explanation ||
        'Chưa có giải thích chi tiết cho câu hỏi này.',
      source_lesson_id:
        detail.source_lesson_id ?? matchedQuestion?.source_lesson_id ?? null,
      source_lesson_title:
        detail.source_lesson_title ?? matchedQuestion?.source_lesson?.title ?? null,
      source_lesson_order_index:
        detail.source_lesson_order_index ?? matchedQuestion?.source_lesson?.order_index ?? null,
      source_timestamp_seconds:
        detail.source_timestamp_seconds ?? matchedQuestion?.source_timestamp_seconds ?? null
    };
  });

  return {
    ...submitResult,
    quizTitle: quizData?.title || 'Bài kiểm tra AI',
    courseId: quizData?.course_id,
    enrichedDetails
  };
}

export interface SharedLessonQuizOption {
  option_id: string;
  question_id?: string;
  content: string;
  is_correct?: boolean;
  order_index: number;
}

export interface SharedLessonQuizQuestion {
  question_id: string;
  quiz_id?: string;
  question_text: string;
  question_type?: string;
  explanation?: string | null;
  points?: number;
  order_index: number;
  options: SharedLessonQuizOption[];
}

export interface SharedLessonQuizDetail {
  quiz_id: string;
  course_id: string;
  lesson_id?: string | null;
  title: string;
  description?: string | null;
  time_limit_minutes?: number | null;
  max_attempts?: number;
  passing_score?: number | null;
  status?: string;
  generated_by_ai?: boolean;
  questions: SharedLessonQuizQuestion[];
}

export const quizApi = {
  getMyAttempts: async () => {
    const response = await axiosClient.get('/quizzes/my-attempts');
    return response.data;
  },

  simulateAttempt: async (data: {
    courseId: string;
    quizTitle: string;
    score: number;
    totalPoints: number;
    isPassed: boolean;
  }) => {
    const response = await axiosClient.post('/quizzes/simulate', data);
    return response.data;
  },

  generateQuiz: async (
    payload: GenerateAiQuizPayload
  ): Promise<ApiResponse<GeneratedQuizData>> => {
    const response = await axiosClient.post<ApiResponse<GeneratedQuizData>>(
      '/quizzes/generate',
      payload
    );
    return response.data;
  },

  getQuizById: async (quizId: string): Promise<ApiResponse<ExamQuizData>> => {
    const response = await axiosClient.get<ApiResponse<ExamQuizData>>(
      `/quizzes/${quizId}`
    );
    return response.data;
  },

  getOrGenerateLessonQuiz: async (lessonId: string): Promise<ApiResponse<SharedLessonQuizDetail>> => {
    const response = await axiosClient.get<ApiResponse<SharedLessonQuizDetail>>(
      `/quizzes/by-lesson/${lessonId}`
    );
    return response.data;
  },

  regenerateLessonQuiz: async (
    lessonId: string,
    payload?: { numQuestions?: number; difficulty?: QuizDifficulty; passingScore?: number }
  ): Promise<ApiResponse<SharedLessonQuizDetail>> => {
    const response = await axiosClient.post<ApiResponse<SharedLessonQuizDetail>>(
      `/quizzes/by-lesson/${lessonId}/regenerate`,
      payload || {}
    );
    return response.data;
  },

  submitQuiz: async (
    quizId: string,
    payload: SubmitQuizPayload
  ): Promise<ApiResponse<SubmitQuizResult>> => {
    const response = await axiosClient.post<ApiResponse<SubmitQuizResult>>(
      `/quizzes/${quizId}/submit`,
      payload
    );
    return response.data;
  },

  getAttemptDetail: async (
    attemptId: string
  ): Promise<ApiResponse<AttemptDetailApiData>> => {
    const response = await axiosClient.get<ApiResponse<AttemptDetailApiData>>(
      `/quizzes/attempts/${attemptId}`
    );
    return response.data;
  }
};

export default quizApi;
