import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import AdvisorCards from '../advisor/AdvisorCards';
import { coursePriceLabel, courseTypeLabel, formatRating, isCourseFull, safeInternalPath } from '../advisorChat.helpers';
import type { AdvisorCard, AdvisorConfidenceLevel, AdvisorCourseCard } from '../../types/advisor.types';

const course = (overrides: Partial<AdvisorCourseCard> = {}): AdvisorCourseCard => ({
  kind: 'course',
  course_id: '11111111-1111-4111-8111-111111111111',
  title: 'Toán 9 ôn thi vào 10',
  course_type: 'online',
  price: 500000,
  is_free: false,
  price_label: '500.000đ',
  tutor_name: 'Cô Lan',
  rating: 4.8,
  has_seats: true,
  url: '/courses/11111111-1111-4111-8111-111111111111',
  ...overrides
});

const render = (cards: AdvisorCard[], confidence?: AdvisorConfidenceLevel): string =>
  renderToString(
    React.createElement(MemoryRouter, null, React.createElement(AdvisorCards, { cards, confidence }))
  );

describe('AdvisorCards', () => {
  it('khóa học: tên, loại, giá, gia sư, sao và nút ➜ /courses/:id', () => {
    const html = render([course()]);
    expect(html).toContain('Toán 9 ôn thi vào 10');
    expect(html).toContain('Online live');
    expect(html).toContain('500.000đ');
    expect(html).toContain('Cô Lan');
    expect(html).toContain('4.8');
    expect(html).toContain('Xem khóa học');
    expect(html).toContain('href="/courses/11111111-1111-4111-8111-111111111111"');
    expect(html).not.toContain('Hết chỗ');
  });

  it('Test Case 2: price = 0 ➜ "Miễn phí"; khóa online hết chỗ ➜ "Hết chỗ"', () => {
    const html = render([course({ price: 0, is_free: true, has_seats: false })]);
    expect(html).toContain('Miễn phí');
    expect(html).toContain('Hết chỗ');
  });

  it('khóa video/offline không hiện "Hết chỗ"; loại hiển thị đúng nhãn', () => {
    const html = render([course({ course_type: 'video', has_seats: false }), course({ course_type: 'offline', has_seats: false, course_id: 'x' })]);
    expect(html).not.toContain('Hết chỗ');
    expect(html).toContain('Video');
    expect(html).toContain('Offline');
  });

  it('gia sư ➜ nút "Xem gia sư" tới /instructors/:id', () => {
    const html = render([
      { kind: 'tutor', tutor_id: 't1', full_name: 'Thầy Nam', avatar_url: null, university: 'ĐH Bách Khoa', major: 'Toán', rating: null, url: '/instructors/t1' }
    ]);
    expect(html).toContain('Thầy Nam');
    expect(html).toContain('ĐH Bách Khoa');
    expect(html).toContain('Chưa có đánh giá');
    expect(html).toContain('href="/instructors/t1"');
    expect(html).toContain('Xem gia sư');
  });

  it('thẻ hành động ➜ đúng nhãn và đường dẫn (login, ví, form gia sư)', () => {
    const html = render([
      { kind: 'action', action: 'login', label: 'Đăng nhập', url: '/auth' },
      { kind: 'action', action: 'open_wallet', label: 'Nạp tiền vào ví', url: '/student/dashboard?tab=wallet' },
      { kind: 'action', action: 'open_request_form', label: 'Mở form tìm gia sư', url: '/tim-gia-su' }
    ]);
    expect(html).toContain('href="/auth"');
    expect(html).toContain('href="/student/dashboard?tab=wallet"');
    expect(html).toContain('href="/tim-gia-su"');
    expect(html).toContain('Mở form tìm gia sư');
  });

  it('không có thẻ ➜ không render gì', () => {
    expect(render([])).toBe('');
  });

  it('URL lạ (ngoài ứng dụng) bị đưa về trang chủ', () => {
    expect(safeInternalPath('https://evil.example')).toBe('/');
    expect(safeInternalPath('//evil.example')).toBe('/');
    expect(safeInternalPath('javascript:alert(1)')).toBe('/');
    expect(safeInternalPath('/courses/abc')).toBe('/courses/abc');
    expect(render([course({ url: 'https://evil.example' })])).not.toContain('evil.example');
  });

  it('gắn nhãn "Có thể tham khảo" khi confidence là MEDIUM hoặc LOW, và ẩn khi là HIGH', () => {
    const tutorCard: AdvisorCard = {
      kind: 'tutor',
      tutor_id: 't1',
      full_name: 'Thầy Nam',
      avatar_url: null,
      university: 'ĐH Bách Khoa',
      major: 'Toán',
      rating: null,
      url: '/instructors/t1'
    };

    const mediumHtml = render([course(), tutorCard], 'MEDIUM');
    expect(mediumHtml).toContain('data-testid="advisor-card-reference"');
    expect(mediumHtml).toContain('Có thể tham khảo');

    const lowHtml = render([course()], 'LOW');
    expect(lowHtml).toContain('Có thể tham khảo');

    const highHtml = render([course(), tutorCard], 'HIGH');
    expect(highHtml).not.toContain('advisor-card-reference');
    expect(highHtml).not.toContain('Có thể tham khảo');
  });
});

describe('helpers thẻ', () => {
  it('nhãn loại, giá, chỗ, sao', () => {
    expect(courseTypeLabel('online')).toBe('Online live');
    expect(coursePriceLabel({ price: 0, is_free: true })).toBe('Miễn phí');
    expect(coursePriceLabel({ price: 1200000, is_free: false })).toBe('1.200.000đ');
    expect(isCourseFull({ course_type: 'online', has_seats: false })).toBe(true);
    expect(isCourseFull({ course_type: 'offline', has_seats: false })).toBe(false);
    expect(formatRating(4.25)).toBe('4.3');
    expect(formatRating(null)).toBeNull();
    expect(formatRating(0)).toBeNull();
  });
});
