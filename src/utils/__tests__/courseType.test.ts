import { describe, expect, it } from 'vitest';
import {
  countCoursesByType,
  filterCoursesByTypes,
  getCourseTypeBadgeLabel,
  getCourseTypeDetailLabel,
  isVideoCourseType,
  normalizeCourseFilterType
} from '../courseType';

describe('courseType helpers', () => {
  it('nhận diện đúng khóa video (`video` và `offline` legacy) tách biệt với `online`', () => {
    expect(isVideoCourseType('video')).toBe(true);
    expect(isVideoCourseType('offline')).toBe(true);
    expect(isVideoCourseType('online')).toBe(false);
    expect(isVideoCourseType(undefined)).toBe(false);
    expect(isVideoCourseType(null)).toBe(false);
  });

  it('chuẩn hóa về `online` hoặc `video` cho bộ lọc UI', () => {
    expect(normalizeCourseFilterType('video')).toBe('video');
    expect(normalizeCourseFilterType('offline')).toBe('video');
    expect(normalizeCourseFilterType('online')).toBe('online');
    expect(normalizeCourseFilterType(undefined)).toBe('online');
  });

  it('trả về nhãn hiển thị chính xác trên thẻ và chi tiết khóa học', () => {
    expect(getCourseTypeBadgeLabel('video')).toBe('📹 Video bài giảng');
    expect(getCourseTypeBadgeLabel('offline')).toBe('📹 Video bài giảng');
    expect(getCourseTypeBadgeLabel('online')).toBe('🔴 Online (Live)');

    expect(getCourseTypeDetailLabel('video')).toBe('📹 Video tự học (có sẵn)');
    expect(getCourseTypeDetailLabel('online')).toBe('🔴 Online (Live trực tuyến)');
  });

  it('đếm và lọc đúng danh sách khóa học hỗn hợp online + video', () => {
    const sample = [
      { id: '1', type: 'online' },
      { id: '2', type: 'video' },
      { id: '3', type: 'video' },
      { id: '4', type: 'offline' },
      { id: '5' }
    ];

    expect(countCoursesByType(sample, 'online')).toBe(2);
    expect(countCoursesByType(sample, 'video')).toBe(3);

    expect(filterCoursesByTypes(sample, []).map((c) => c.id)).toEqual(['1', '2', '3', '4', '5']);
    expect(filterCoursesByTypes(sample, ['video']).map((c) => c.id)).toEqual(['2', '3', '4']);
    expect(filterCoursesByTypes(sample, ['online']).map((c) => c.id)).toEqual(['1', '5']);
  });
});

