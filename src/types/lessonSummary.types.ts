export type LessonSummaryStatus = 'none' | 'processing' | 'completed' | 'failed';

export interface LessonSummaryTimestamp {
  time: string;
  title: string;
  detail: string;
}

export interface LessonAiSummaryData {
  overview: string;
  key_points: string[];
  keywords: string[];
  timestamps: LessonSummaryTimestamp[];
}

export interface CourseLessonItem {
  lesson_id: string;
  course_id: string;
  title: string;
  description?: string | null;
  video_url: string;
  order_index?: number;
  summary_status?: LessonSummaryStatus;
  has_ai_summary?: boolean;
  summary_error?: string | null;
  summary_model?: string | null;
  summary_updated_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface LessonSummaryDetailData {
  lesson_id: string;
  course_id: string;
  title: string;
  summary_status: LessonSummaryStatus;
  has_ai_summary: boolean;
  ai_summary: LessonAiSummaryData | null;
  transcript: string | null;
  summary_error: string | null;
  summary_model: string | null;
  summary_updated_at: string | null;
}

export interface UpdateLessonSummaryRequest {
  overview?: string;
  key_points?: string[];
  keywords?: string[];
  timestamps?: LessonSummaryTimestamp[];
  transcript?: string | null;
}

export interface LessonSummaryApiResponse<T> {
  success: boolean;
  message?: string;
  data?: T;
  error?: string;
}

