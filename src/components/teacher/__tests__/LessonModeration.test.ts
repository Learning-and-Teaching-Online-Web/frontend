import React from 'react';
import { renderToString } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import {
  LessonManagementModal,
  getLessonApprovalBadgeInfo
} from '../LessonManagementModal';
import type { CourseLessonItem } from '../../../types/lessonSummary.types';

const LESSONS: CourseLessonItem[] = [
  {
    lesson_id: 'l-1',
    course_id: 'c-1',
    title: 'Bài 1: Mở đầu',
    video_url: 'https://youtu.be/approved111',
    approval_status: 'approved',
    summary_status: 'completed',
    has_ai_summary: true
  },
  {
    lesson_id: 'l-2',
    course_id: 'c-1',
    title: 'Bài 2: Thực hành',
    video_url: 'https://youtu.be/pending222',
    approval_status: 'pending',
    summary_status: 'none',
    has_ai_summary: false
  },
  {
    lesson_id: 'l-3',
    course_id: 'c-1',
    title: 'Bài 3: Nâng cao',
    video_url: 'https://youtu.be/rejected333',
    approval_status: 'rejected',
    rejection_reason: 'Video bị mờ, vui lòng quay lại HD.',
    summary_status: 'none',
    has_ai_summary: false
  }
];

describe('LessonManagementModal Approval Status UI', () => {
  it('getLessonApprovalBadgeInfo trả đúng nhãn cho pending, approved, rejected', () => {
    expect(getLessonApprovalBadgeInfo({ approval_status: 'approved' }).label).toContain('Đã duyệt');
    expect(getLessonApprovalBadgeInfo({ approval_status: 'pending' }).label).toContain('Chờ Admin duyệt');
    expect(getLessonApprovalBadgeInfo({ approval_status: 'rejected' }).label).toContain('Bị từ chối');
  });

  it('hiển thị badge trạng thái kiểm duyệt và lý do Admin từ chối trên modal gia sư', () => {
    const html = renderToString(
      React.createElement(LessonManagementModal, {
        isOpen: true,
        onClose: vi.fn(),
        selectedCourse: { course_id: 'c-1', title: 'Khóa học React Video', type: 'video' },
        lessons: LESSONS,
        newLessonTitle: '',
        setNewLessonTitle: vi.fn(),
        newLessonUrl: '',
        setNewLessonUrl: vi.fn(),
        newLessonDesc: '',
        setNewLessonDesc: vi.fn(),
        handleAddLessonSubmit: vi.fn(),
        handleDeleteLesson: vi.fn()
      })
    );

    expect(html).toContain('Kiểm duyệt nội dung:');
    expect(html).toContain('✓ Đã duyệt');
    expect(html).toContain('⏳ Chờ Admin duyệt');
    expect(html).toContain('✕ Bị từ chối');
    expect(html).toContain('Video bị mờ, vui lòng quay lại HD.');
  });
});

