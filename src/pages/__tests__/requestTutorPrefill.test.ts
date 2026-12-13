import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import AdvisorCards from '../../components/advisor/AdvisorCards';
import {
  buildDraftFromSlots,
  extractUserProfilePrefill,
  mapDraftToFormData,
  matchSubject,
  normalizeGradeName,
  normalizeProvince,
  readDraftFromLocationState
} from '../../utils/classRequestDraft';

describe('mapDraftToFormData', () => {
  it('Test Case 1: bản nháp hợp lệ ➜ điền sẵn đúng các trường', () => {
    const prefill = mapDraftToFormData({
      grade_level: 'grade_9',
      subject_name: 'Toán',
      sessions_per_week: 3,
      district: 'Quận 7',
      province: 'Hồ Chí Minh',
      desired_price: 1200000,
      academic_level: 'Yếu',
      selected_tutor_code: 'GS001'
    });

    expect(prefill).toEqual({
      grade_level: 'Lớp 9',
      subject_name: 'Toán',
      sessions_per_week: 3,
      district: 'Quận 7',
      province: 'Hồ Chí Minh',
      desired_price: (1200000).toLocaleString('vi-VN'),
      academic_level: 'Yếu',
      selected_tutor_code: 'GS001'
    });
  });

  it('bỏ qua trường lạ và trường sai kiểu', () => {
    const prefill = mapDraftToFormData({
      subject_name: 'Lý',
      phone: '0900000000',
      student_name: 'A',
      sessions_per_week: 'ba',
      desired_price: -5,
      grade_level: 'lớp 99',
      district: 123,
      hack: '<script>'
    });

    expect(prefill).toEqual({ subject_name: 'Lý' });
  });

  it('số buổi ngoài 2–5 bị bỏ; tên khối nhận nhiều kiểu viết', () => {
    expect(mapDraftToFormData({ sessions_per_week: 1 })).toEqual({});
    expect(mapDraftToFormData({ sessions_per_week: 6 })).toEqual({});
    expect(normalizeGradeName('grade_12')).toBe('Lớp 12');
    expect(normalizeGradeName('Lớp 9')).toBe('Lớp 9');
    expect(normalizeGradeName(10)).toBe('Lớp 10');
    expect(normalizeGradeName('grade_13')).toBeUndefined();
    expect(normalizeGradeName('đại học')).toBeUndefined();
  });

  it('tỉnh thành: nhận cách viết khác, tỉnh lạ ➜ "Khác"', () => {
    expect(normalizeProvince('TP.HCM')).toBe('Hồ Chí Minh');
    expect(normalizeProvince('Sài Gòn')).toBe('Hồ Chí Minh');
    expect(normalizeProvince('ha noi')).toBe('Hà Nội');
    expect(normalizeProvince('Thành phố Đà Nẵng')).toBe('Đà Nẵng');
    expect(normalizeProvince('Hải Phòng')).toBe('Khác');
    expect(normalizeProvince('  ')).toBeUndefined();
  });

  it('không phải object ➜ rỗng, không lỗi', () => {
    for (const bad of [null, undefined, 'x', 5, []]) {
      expect(mapDraftToFormData(bad)).toEqual({});
    }
  });
});

describe('readDraftFromLocationState', () => {
  it('Test Case 2: không có state / draft rỗng / sai dạng ➜ null (form giữ mặc định)', () => {
    expect(readDraftFromLocationState(null)).toBeNull();
    expect(readDraftFromLocationState(undefined)).toBeNull();
    expect(readDraftFromLocationState({})).toBeNull();
    expect(readDraftFromLocationState({ classRequestDraft: {} })).toBeNull();
    expect(readDraftFromLocationState({ classRequestDraft: 'x' })).toBeNull();
    expect(readDraftFromLocationState({ classRequestDraft: { phone: '09' } })).toBeNull();
  });

  it('có draft hợp lệ ➜ trả về draft', () => {
    const draft = { subject_name: 'Toán' };
    expect(readDraftFromLocationState({ classRequestDraft: draft })).toEqual(draft);
  });
});

describe('buildDraftFromSlots & matchSubject', () => {
  it('chỉ lấy thứ người dùng đã nói; không bịa thông tin liên hệ', () => {
    const draft = buildDraftFromSlots({
      learning_mode: 'offline',
      grade_level: 'grade_9',
      subject: 'Toán',
      sessions_per_week: 3,
      max_price: 1500000,
      province: 'Hà Nội'
    });
    expect(draft).toEqual({
      grade_level: 'grade_9',
      subject_name: 'Toán',
      sessions_per_week: 3,
      desired_price: 1500000,
      province: 'Hà Nội'
    });
    expect(buildDraftFromSlots({ learning_mode: 'any' })).toEqual({});
    expect(buildDraftFromSlots({ learning_mode: 'any', max_price: 0 })).toEqual({});
  });

  it('khớp môn không phân biệt hoa thường/dấu', () => {
    const list = ['Toán', 'Tiếng Anh', 'Vật lý'];
    expect(matchSubject(list, 'toan')).toBe('Toán');
    expect(matchSubject(list, 'TIẾNG ANH')).toBe('Tiếng Anh');
    expect(matchSubject(list, 'Đàn Piano')).toBeUndefined();
  });
});

describe('thẻ "mở form" mang theo bản nháp', () => {
  const card = { kind: 'action' as const, action: 'open_request_form' as const, label: 'Gửi yêu cầu mở lớp', url: '/tim-gia-su' };
  const render = (draft?: Record<string, unknown>) =>
    renderToString(
      React.createElement(MemoryRouter, null, React.createElement(AdvisorCards, { cards: [card], requestDraft: draft }))
    );

  it('vẫn dẫn tới /tim-gia-su, có hay không có bản nháp', () => {
    expect(render({ subject_name: 'Toán' })).toContain('href="/tim-gia-su"');
    expect(render()).toContain('href="/tim-gia-su"');
  });
});

describe('extractUserProfilePrefill', () => {
  it('trích đúng họ tên, SĐT, email, địa chỉ từ payload profile của người đã đăng nhập', () => {
    const prefill = extractUserProfilePrefill({
      full_name: 'Học viên PTIT',
      phone: '0974502420',
      email: 'student@ptit.edu.vn',
      address: '97 Man Thiện, TP. Thủ Đức'
    });
    expect(prefill).toEqual({
      student_name: 'Học viên PTIT',
      phone: '0974502420',
      email: 'student@ptit.edu.vn',
      address_detail: '97 Man Thiện, TP. Thủ Đức'
    });
  });

  it('dùng fallbackName khi profile thiếu tên và bỏ qua các trường rỗng/sai kiểu', () => {
    expect(
      extractUserProfilePrefill({ phone: '   ', email: 123, metadata: { address: 'Quận 9' } }, 'Nguyễn An')
    ).toEqual({
      student_name: 'Nguyễn An',
      address_detail: 'Quận 9'
    });
    expect(extractUserProfilePrefill(null)).toEqual({});
  });
});
