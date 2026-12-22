import { beforeEach, describe, expect, it, vi } from 'vitest';
import axiosClient from '../axiosClient';
import { paymentApi } from '../paymentApi';

vi.mock('../axiosClient', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

describe('paymentApi (ZaloPay Frontend Service)', () => {
  const mockedGet = vi.mocked(axiosClient.get);
  const mockedPost = vi.mocked(axiosClient.post);

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('getConfig gọi đúng GET /payments/config và trả dữ liệu cấu hình', async () => {
    mockedGet.mockResolvedValue({
      data: {
        success: true,
        data: {
          zalopayEnabled: true,
          mockDepositEnabled: true,
          minAmount: 1000,
          maxAmount: 100000000,
        },
      },
    } as never);

    const res = await paymentApi.getConfig();

    expect(mockedGet).toHaveBeenCalledWith('/payments/config');
    expect(res.success).toBe(true);
    expect(res.data?.zalopayEnabled).toBe(true);
  });

  it('createZaloPayOrder gọi đúng POST /payments/zalopay/create-order cho nạp ví và mua khóa học', async () => {
    mockedPost.mockResolvedValue({
      data: {
        success: true,
        data: {
          transactionId: 'tx-1',
          appTransId: '261218_123456',
          orderUrl: 'https://sbgateway.zalopay.vn/order/1',
          zpTransToken: 'tok',
          qrCode: null,
          amount: 200000,
          purpose: 'wallet_deposit',
          bookingId: null,
          courseId: null,
        },
      },
    } as never);

    const depositRes = await paymentApi.createZaloPayOrder({
      purpose: 'wallet_deposit',
      amount: 200000,
    });

    expect(mockedPost).toHaveBeenCalledWith('/payments/zalopay/create-order', {
      purpose: 'wallet_deposit',
      amount: 200000,
    });
    expect(depositRes.data?.orderUrl).toBe('https://sbgateway.zalopay.vn/order/1');

    await paymentApi.createZaloPayOrder({
      purpose: 'course_booking',
      bookingId: 'bk-99',
    });

    expect(mockedPost).toHaveBeenCalledWith('/payments/zalopay/create-order', {
      purpose: 'course_booking',
      bookingId: 'bk-99',
    });
  });

  it('verifyZaloPayOrder gọi đúng POST /payments/zalopay/verify với app_trans_id', async () => {
    mockedPost.mockResolvedValue({
      data: {
        success: true,
        data: {
          status: 'success',
          transactionId: 'tx-1',
          appTransId: '261218_123456',
          zpTransId: '26121800001',
          amount: 200000,
          purpose: 'wallet_deposit',
          bookingId: null,
          courseId: null,
          walletBalance: 500000,
          message: 'Nạp tiền thành công',
          alreadyProcessed: false,
        },
      },
    } as never);

    const res = await paymentApi.verifyZaloPayOrder('261218_123456');

    expect(mockedPost).toHaveBeenCalledWith('/payments/zalopay/verify', {
      app_trans_id: '261218_123456',
    });
    expect(res.data?.status).toBe('success');
    expect(res.data?.walletBalance).toBe(500000);
  });
});
