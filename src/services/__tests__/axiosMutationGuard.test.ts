import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../utils/authStorage', () => ({
  default: {
    getToken: vi.fn(() => 'mock-token'),
    getRefreshToken: vi.fn(() => null),
    updateAccessToken: vi.fn(),
    clearAuthSession: vi.fn(),
  },
}));

import axiosClient, {
  isDuplicateRequestError,
  resetAxiosMutationGuard,
} from '../axiosClient';

describe('axiosClient global double-click mutation guard', () => {
  beforeEach(() => {
    resetAxiosMutationGuard();
    vi.useRealTimers();
  });

  it('chặn request POST trùng đang chạy (in-flight) và gắn cờ isDuplicateRequestError', async () => {
    let resolveFirst!: (val: any) => void;
    let callCount = 0;
    let capturedIdemKey: unknown;

    axiosClient.defaults.adapter = async (config) => {
      callCount += 1;
      capturedIdemKey = config.headers?.['X-Idempotency-Key'];
      return await new Promise((resolve) => {
        resolveFirst = resolve;
      });
    };

    const req1 = axiosClient.post('/tutors/wallet/withdraw', {
      amount: 500000,
      bankName: 'Techcombank',
      bankAccount: '123456',
    });

    const req2 = axiosClient.post('/tutors/wallet/withdraw', {
      amount: 500000,
      bankName: 'Techcombank',
      bankAccount: '123456',
    });

    await expect(req2).rejects.toSatisfy((err: unknown) => isDuplicateRequestError(err));
    // Đợi microtask để Axios request interceptor chạy tới adapter của req1
    await Promise.resolve();
    expect(callCount).toBe(1);
    expect(capturedIdemKey).toBeTruthy();

    resolveFirst({
      data: { success: true },
      status: 201,
      statusText: 'Created',
      headers: {},
      config: {},
    });

    const res1 = await req1;
    expect(res1.status).toBe(201);
  });

  it('giữ cooldown 500ms sau khi request thành công và cho phép gửi lại sau cooldown', async () => {
    vi.useFakeTimers();
    let callCount = 0;

    axiosClient.defaults.adapter = async (config) => {
      callCount += 1;
      return {
        data: { success: true },
        status: 201,
        statusText: 'Created',
        headers: {},
        config,
      };
    };

    await axiosClient.post('/tutors/certificates', { title: 'IELTS 8.0', file_url: 'https://a.com/1.pdf' });
    expect(callCount).toBe(1);

    // Trong vòng 200ms vẫn bị chặn
    vi.advanceTimersByTime(200);
    await expect(
      axiosClient.post('/tutors/certificates', { title: 'IELTS 8.0', file_url: 'https://a.com/1.pdf' }),
    ).rejects.toSatisfy((err: unknown) => isDuplicateRequestError(err));
    expect(callCount).toBe(1);

    // Sau 500ms cho phép gửi lại bình thường
    vi.advanceTimersByTime(400);
    await axiosClient.post('/tutors/certificates', { title: 'IELTS 8.0', file_url: 'https://a.com/1.pdf' });
    expect(callCount).toBe(2);
  });

  it('không chặn lỗi 4xx để người dùng có thể sửa và gửi lại ngay lập tức', async () => {
    let callCount = 0;

    axiosClient.defaults.adapter = async (config) => {
      callCount += 1;
      if (callCount === 1) {
        const err: any = new Error('Bad Request');
        err.response = { status: 400, data: { error: 'Invalid' } };
        err.config = config;
        throw err;
      }
      return {
        data: { success: true },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      };
    };

    await expect(axiosClient.post('/tutors/wallet/withdraw', { amount: 100 })).rejects.toThrow();
    const retryRes = await axiosClient.post('/tutors/wallet/withdraw', { amount: 100 });
    expect(retryRes.status).toBe(200);
    expect(callCount).toBe(2);
  });

  it('miễn trừ /payments/zalopay/verify để nút Kiểm tra lại không bị chặn bởi cooldown', async () => {
    let callCount = 0;

    axiosClient.defaults.adapter = async (config) => {
      callCount += 1;
      return {
        data: { success: true, data: { status: 'pending' } },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      };
    };

    await axiosClient.post('/payments/zalopay/verify', { app_trans_id: '261223_12345' });
    await axiosClient.post('/payments/zalopay/verify', { app_trans_id: '261223_12345' });
    expect(callCount).toBe(2);
  });
});
