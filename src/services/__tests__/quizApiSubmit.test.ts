/**
 * quizApiSubmit.test.ts
 * Kiểm thử ghép API nộp bài & nhận điểm số kèm giải thích chi tiết [FE-D10]
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  quizApi,
  buildEnrichedSubmitResult,
  type GeneratedQuizData,
  type SubmitQuizResult
} from '../quizApi';

const { mockPost, mockGet } = vi.hoisted(() => ({
  mockPost: vi.fn(),
  mockGet: vi.fn()
}));

vi.mock('../axiosClient', () => ({
  default: {
    post: mockPost,
    get: mockGet
  }
}));

const MOCK_GENERATED_QUIZ: GeneratedQuizData = {
  quiz_id: 'quiz-uuid-001',
  course_id: 'course-uuid-001',
  title: 'Kiểm tra React Hooks',
  time_limit_minutes: 15,
  max_attempts: 5,
  passing_score: 5,
  status: 'published',
  generated_by_ai: true,
  questions: [
    {
      question_id: 'q-1',
      quiz_id: 'quiz-uuid-001',
      question_text: 'Hook nào dùng để quản lý state trong function component?',
      explanation: 'useState cho phép khai báo và cập nhật state trong function component.',
      order_index: 0,
      options: [
        { option_id: 'q1-opt-a', question_id: 'q-1', content: 'useState', is_correct: true, order_index: 0 },
        { option_id: 'q1-opt-b', question_id: 'q-1', content: 'useMemo', is_correct: false, order_index: 1 },
        { option_id: 'q1-opt-c', question_id: 'q-1', content: 'useRef', is_correct: false, order_index: 2 },
        { option_id: 'q1-opt-d', question_id: 'q-1', content: 'useCallback', is_correct: false, order_index: 3 }
      ]
    },
    {
      question_id: 'q-2',
      quiz_id: 'quiz-uuid-001',
      question_text: 'Hook nào chạy side-effect sau khi render?',
      explanation: 'useEffect dùng để xử lý side-effect như gọi API hoặc đăng ký event.',
      order_index: 1,
      options: [
        { option_id: 'q2-opt-a', question_id: 'q-2', content: 'useContext', is_correct: false, order_index: 0 },
        { option_id: 'q2-opt-b', question_id: 'q-2', content: 'useEffect', is_correct: true, order_index: 1 },
        { option_id: 'q2-opt-c', question_id: 'q-2', content: 'useId', is_correct: false, order_index: 2 },
        { option_id: 'q2-opt-d', question_id: 'q-2', content: 'useRef', is_correct: false, order_index: 3 }
      ]
    }
  ]
};

const MOCK_SUBMIT_RESULT: SubmitQuizResult = {
  score: 5,
  total_points: 10,
  correct_count: 1,
  total_questions: 2,
  passing_score: 5,
  is_passed: true,
  details: [
    {
      question_id: 'q-1',
      selected_option_id: 'q1-opt-a',
      correct_option_id: 'q1-opt-a',
      is_correct: true,
      points_earned: 1,
      max_points: 1,
      explanation: 'useState cho phép khai báo và cập nhật state trong function component.'
    },
    {
      question_id: 'q-2',
      selected_option_id: 'q2-opt-a',
      correct_option_id: 'q2-opt-b',
      is_correct: false,
      points_earned: 0,
      max_points: 1,
      explanation: 'useEffect dùng để xử lý side-effect như gọi API hoặc đăng ký event.'
    }
  ],
  attempt: {
    attempt_id: 'attempt-uuid-001',
    student_id: 'student-uuid-001',
    quiz_id: 'quiz-uuid-001',
    score: 5,
    total_points: 10,
    is_passed: true,
    duration_seconds: 120
  }
};

describe('quizApi – Ghép API sinh đề & nộp bài [FE-D10]', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // =========================================================================
  // Test Case 1: Nộp bài thành công ➜ Nhận về điểm số và danh sách giải thích chi tiết
  // =========================================================================
  it('Test Case 1: Nộp bài thành công ➜ Nhận về điểm số và danh sách giải thích chi tiết', async () => {
    mockPost.mockResolvedValue({
      data: {
        success: true,
        data: MOCK_SUBMIT_RESULT
      }
    });

    const submitPayload = {
      answers: [
        { question_id: 'q-1', selected_option_id: 'q1-opt-a' },
        { question_id: 'q-2', selected_option_id: 'q2-opt-a' }
      ],
      durationSeconds: 120
    };

    const response = await quizApi.submitQuiz('quiz-uuid-001', submitPayload);

    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(mockPost).toHaveBeenCalledWith('/quizzes/quiz-uuid-001/submit', submitPayload);

    expect(response.success).toBe(true);
    expect(response.data.score).toBe(5);
    expect(response.data.total_points).toBe(10);
    expect(response.data.correct_count).toBe(1);
    expect(response.data.total_questions).toBe(2);
    expect(response.data.is_passed).toBe(true);
    expect(response.data.details).toHaveLength(2);
    expect(response.data.details[0].explanation).toContain('useState');
    expect(response.data.details[1].is_correct).toBe(false);
    expect(response.data.details[1].explanation).toContain('useEffect');

    const enriched = buildEnrichedSubmitResult(response.data, MOCK_GENERATED_QUIZ);
    expect(enriched.quizTitle).toBe('Kiểm tra React Hooks');
    expect(enriched.enrichedDetails).toHaveLength(2);
    expect(enriched.enrichedDetails[0].selected_option_content).toBe('useState');
    expect(enriched.enrichedDetails[1].selected_option_content).toBe('useContext');
    expect(enriched.enrichedDetails[1].correct_option_content).toBe('useEffect');
    expect(enriched.enrichedDetails[1].explanation).toContain('useEffect');
  });

  it('Gọi API sinh đề AI POST /quizzes/generate ➜ Trả về quiz_id và danh sách câu hỏi', async () => {
    mockPost.mockResolvedValue({
      data: {
        success: true,
        data: MOCK_GENERATED_QUIZ
      }
    });

    const payload = {
      courseId: 'course-uuid-001',
      topic: 'React Hooks',
      difficulty: 'medium' as const,
      numQuestions: 2
    };

    const response = await quizApi.generateQuiz(payload);

    expect(mockPost).toHaveBeenCalledWith('/quizzes/generate', payload);
    expect(response.success).toBe(true);
    expect(response.data.quiz_id).toBe('quiz-uuid-001');
    expect(response.data.questions).toHaveLength(2);
  });

  it('Gọi API lấy đề thi GET /quizzes/:id ➜ Trả về thông tin bài kiểm tra', async () => {
    mockGet.mockResolvedValue({
      data: {
        success: true,
        data: MOCK_GENERATED_QUIZ
      }
    });

    const response = await quizApi.getQuizById('quiz-uuid-001');

    expect(mockGet).toHaveBeenCalledWith('/quizzes/quiz-uuid-001');
    expect(response.success).toBe(true);
    expect(response.data.quiz_id).toBe('quiz-uuid-001');
  });

  it('Khi API nộp bài báo lỗi (VD: 403 hết lượt làm bài) ➜ ném lỗi từ Axios để UI xử lý', async () => {
    mockPost.mockRejectedValue(new Error('Bạn đã hết số lượt làm bài cho phép'));

    await expect(
      quizApi.submitQuiz('quiz-uuid-001', { answers: [] })
    ).rejects.toThrow('Bạn đã hết số lượt làm bài cho phép');
  });
});

