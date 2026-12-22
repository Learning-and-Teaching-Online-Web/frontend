import React from 'react';
import { renderToString } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import { VerificationBanner } from '../VerificationBanner';

describe('VerificationBanner', () => {
  it('hiển thị lý do từ chối của Admin khi hồ sơ ở trạng thái rejected', () => {
    const html = renderToString(
      React.createElement(VerificationBanner, {
        status: 'rejected',
        reason: 'Ảnh CCCD mặt trước bị mờ, vui lòng chụp lại rõ nét.',
        onGoToProfile: vi.fn(),
      }),
    );

    expect(html).toContain('Hồ sơ Xét duyệt Chưa Đạt Yêu Cầu');
    expect(html).toContain('BỊ TỪ CHỐI');
    expect(html).toContain('Lý do từ chối của Admin:');
    expect(html).toContain('Ảnh CCCD mặt trước bị mờ, vui lòng chụp lại rõ nét.');
    expect(html).toContain('Cập nhật ngay');
  });

  it('ẩn nút Cập nhật ngay khi không truyền onGoToProfile (đang ở tab Hồ sơ)', () => {
    const html = renderToString(
      React.createElement(VerificationBanner, {
        status: 'rejected',
        reason: 'Thiếu năm tốt nghiệp',
      }),
    );

    expect(html).toContain('Thiếu năm tốt nghiệp');
    expect(html).not.toContain('Cập nhật ngay');
  });

  it('không hiển thị dòng lý do rỗng nếu admin_note là null hoặc chuỗi trắng', () => {
    const html = renderToString(
      React.createElement(VerificationBanner, {
        status: 'rejected',
        reason: '   ',
      }),
    );

    expect(html).toContain('Hồ sơ Xét duyệt Chưa Đạt Yêu Cầu');
    expect(html).not.toContain('Lý do từ chối của Admin:');
  });

  it('hiển thị banner chờ duyệt khi hồ sơ ở trạng thái pending', () => {
    const html = renderToString(
      React.createElement(VerificationBanner, {
        status: 'pending',
        onGoToProfile: vi.fn(),
      }),
    );

    expect(html).toContain('Hồ sơ Đang Chờ Admin Xét Duyệt');
    expect(html).toContain('PENDING');
    expect(html).toContain('Cập nhật Hồ sơ');
  });
});
