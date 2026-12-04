import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import ChatMarkdown from '../advisor/ChatMarkdown';

const render = (content: string): string => renderToString(React.createElement(ChatMarkdown, { content }));

describe('ChatMarkdown', () => {
  it('Test Case 1: **quan trọng** ➜ <strong>quan trọng</strong>', () => {
    expect(render('Điều **quan trọng** nhất')).toContain('<strong>quan trọng</strong>');
  });

  it('chuỗi <script> không được render thành thẻ thật', () => {
    const html = render('Xin chào <script>alert(1)</script> bạn');
    expect(html).not.toContain('<script');
  });

  it('HTML thô khác (img onerror, iframe) cũng không thành thẻ', () => {
    const html = render('<img src=x onerror=alert(1)> <iframe src="https://evil.example"></iframe>');
    expect(html).not.toContain('<img');
    expect(html).not.toContain('<iframe');
  });

  it('ảnh Markdown bị chặn', () => {
    expect(render('![x](https://evil.example/a.png)')).not.toContain('<img');
  });

  it('liên kết mở tab mới có noopener; javascript: bị vô hiệu', () => {
    const ok = render('[xem](https://example.com)');
    expect(ok).toContain('target="_blank"');
    expect(ok).toContain('noopener');
    expect(render('[bấm](javascript:alert(1))')).not.toContain('javascript:');
  });

  it('danh sách được render', () => {
    expect(render('- một\n- hai')).toContain('<li>');
  });
});
