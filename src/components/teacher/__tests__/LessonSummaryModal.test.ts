import React from 'react';
import { renderToString } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import {
  LessonManagementModal,
  getLessonSummaryBadgeInfo
} from '../LessonManagementModal';
import { hasProcessingLessonSummary } from '../../../hooks/useTeacherDashboard';
import type { CourseLessonItem } from '../../../types/lessonSummary.types';

const SAMPLE_LESSONS: CourseLessonItem[] = [
  {
    lesson_id: 'les-1',
    course_id: 'course-1',
    title: 'Bài 1: Khái niệm đạo hàm',
    description: 'Mở đầu giải tích 12',
    video_url: 'https://www.youtube.com/watch?v=abc12345678',
    summary_status: 'processing',
    has_ai_summary: false
  },
  {
    lesson_id: 'les-2',
    course_id: 'course-1',
    title: 'Bài 2: Đạo hàm hàm hợp',
    video_url: 'https://youtu.be/xyz12345678',
    summary_status: 'completed',
    has_ai_summary: true
  },
  {
    lesson_id: 'les-3',
    course_id: 'course-1',
    title: 'Bài 3: Video Unlisted',
    video_url: 'https://youtu.be/unlisted999',
    summary_status: 'failed',
    has_ai_summary: false,
    summary_error: 'Video YouTube ở chế độ Private/Unlisted. Vui lòng tải file trực tiếp.'
  }
];

describe('LessonSummaryModal [FE-SUM-01]', () => {
  it('getLessonSummaryBadgeInfo & hasProcessingLessonSummary trả đúng trạng thái và cờ polling', () => {
    expect(getLessonSummaryBadgeInfo({ summary_status: 'processing', has_ai_summary: false })).toMatchObject({
      status: 'processing',
      label: 'Đang tóm tắt AI...'
    });
    expect(getLessonSummaryBadgeInfo({ summary_status: 'completed', has_ai_summary: true })).toMatchObject({
      status: 'completed',
      label: 'Đã có tóm tắt AI'
    });
    expect(getLessonSummaryBadgeInfo({ summary_status: 'failed', has_ai_summary: false })).toMatchObject({
      status: 'failed',
      label: 'Thất bại'
    });
    expect(getLessonSummaryBadgeInfo({ summary_status: 'none', has_ai_summary: false })).toMatchObject({
      status: 'none',
      label: 'Chưa tóm tắt AI'
    });

    expect(hasProcessingLessonSummary(SAMPLE_LESSONS)).toBe(true);
    expect(hasProcessingLessonSummary([SAMPLE_LESSONS[1], SAMPLE_LESSONS[2]])).toBe(false);
  });

  it('Render modal bài giảng hiển thị checkbox mặc định bật, ô đính kèm file tạm và badge trạng thái AI', () => {
    const html = renderToString(
      React.createElement(LessonManagementModal, {
        isOpen: true,
        onClose: vi.fn(),
        selectedCourse: { course_id: 'course-1', title: 'Toán 12 Nâng Cao', type: 'offline' },
        lessons: SAMPLE_LESSONS,
        newLessonTitle: '',
        setNewLessonTitle: vi.fn(),
        newLessonUrl: '',
        setNewLessonUrl: vi.fn(),
        newLessonDesc: '',
        setNewLessonDesc: vi.fn(),
        newLessonAutoSummarize: true,
        handleAddLessonSubmit: vi.fn(),
        handleDeleteLesson: vi.fn()
      })
    );

    expect(html).toContain('Tự động tóm tắt nội dung buổi học bằng AI');
    expect(html).toContain('type="checkbox"');
    expect(html).toContain('checked=""');
    expect(html).toContain('type="file"');
    expect(html).toContain('Đang tóm tắt AI...');
    expect(html).toContain('Đã có tóm tắt AI');
    expect(html).toContain('Thất bại');
    expect(html).toContain('Video YouTube ở chế độ Private/Unlisted');
    expect(html).toContain('Xem / Sửa tóm tắt');
    expect(html).toContain('Tạo lại tóm tắt');
    expect(html).toContain('Đang tự động kiểm tra tiến độ AI mỗi 5 giây...');
  });

  it('Render panel Xem / Sửa tóm tắt AI đầy đủ nội dung overview, key_points, keywords và transcript', () => {
    const html = renderToString(
      React.createElement(LessonManagementModal, {
        isOpen: true,
        onClose: vi.fn(),
        selectedCourse: { course_id: 'course-1', title: 'Toán 12 Nâng Cao', type: 'offline' },
        lessons: SAMPLE_LESSONS,
        newLessonTitle: '',
        setNewLessonTitle: vi.fn(),
        newLessonUrl: '',
        setNewLessonUrl: vi.fn(),
        newLessonDesc: '',
        setNewLessonDesc: vi.fn(),
        handleAddLessonSubmit: vi.fn(),
        handleDeleteLesson: vi.fn(),
        activeSummaryLesson: SAMPLE_LESSONS[1],
        summaryOverviewDraft: 'Tổng quan quy tắc tính đạo hàm hàm hợp.',
        summaryKeyPointsDraft: 'Đạo hàm f(g(x))\nVí dụ minh họa thực tế',
        summaryKeywordsDraft: 'đạo hàm, hàm hợp',
        summaryTranscriptDraft: '[00:05] Hôm nay chúng ta học công thức đạo hàm hàm hợp...'
      })
    );

    expect(html).toContain('Xem / Sửa tóm tắt AI: Bài 2: Đạo hàm hàm hợp');
    expect(html).toContain('Tổng quan quy tắc tính đạo hàm hàm hợp.');
    expect(html).toContain('Đạo hàm f(g(x))');
    expect(html).toContain('đạo hàm, hàm hợp');
    expect(html).toContain('Hôm nay chúng ta học công thức đạo hàm hàm hợp...');
    expect(html).toContain('Lưu chỉnh sửa tóm tắt');

    const lesson2Idx = html.indexOf('Bài 2: Đạo hàm hàm hợp');
    const inlinePanelIdx = html.indexOf('lesson-inline-summary-editor');
    const lesson3Idx = html.indexOf('Bài 3: Video Unlisted');
    expect(lesson2Idx).toBeGreaterThan(-1);
    expect(inlinePanelIdx).toBeGreaterThan(lesson2Idx);
    expect(lesson3Idx).toBeGreaterThan(inlinePanelIdx);
  });

  it('Render form Chỉnh sửa bài giảng sổ ngay dưới card đang sửa', () => {
    const html = renderToString(
      React.createElement(LessonManagementModal, {
        isOpen: true,
        onClose: vi.fn(),
        selectedCourse: { course_id: 'course-1', title: 'Toán 12 Nâng Cao', type: 'video' },
        lessons: SAMPLE_LESSONS,
        editingLesson: SAMPLE_LESSONS[1],
        newLessonTitle: 'Bài 2: Đạo hàm hàm hợp',
        setNewLessonTitle: vi.fn(),
        newLessonUrl: 'https://youtu.be/xyz12345678',
        setNewLessonUrl: vi.fn(),
        newLessonDesc: '',
        setNewLessonDesc: vi.fn(),
        handleAddLessonSubmit: vi.fn(),
        handleDeleteLesson: vi.fn()
      })
    );

    expect(html).toContain('Chỉnh sửa bài giảng:');
    expect(html).toContain('Cập nhật bài giảng');

    const lesson2Idx = html.indexOf('Bài 2: Đạo hàm hàm hợp');
    const inlineEditIdx = html.indexOf('lesson-inline-edit-form');
    const lesson3Idx = html.indexOf('Bài 3: Video Unlisted');
    expect(lesson2Idx).toBeGreaterThan(-1);
    expect(inlineEditIdx).toBeGreaterThan(lesson2Idx);
    expect(lesson3Idx).toBeGreaterThan(inlineEditIdx);
  });
});

