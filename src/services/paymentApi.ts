import axiosClient from './axiosClient';
import type {
  CreateZaloPayOrderData,
  CreateZaloPayOrderRequest,
  PaymentApiResponse,
  PaymentGatewayConfig,
  VerifyZaloPayOrderData,
} from '../types/payment.types';

export const paymentApi = {
  getConfig: async (): Promise<PaymentApiResponse<PaymentGatewayConfig>> => {
    const response = await axiosClient.get<PaymentApiResponse<PaymentGatewayConfig>>('/payments/config');
    return response.data;
  },

  createZaloPayOrder: async (
    payload: CreateZaloPayOrderRequest
  ): Promise<PaymentApiResponse<CreateZaloPayOrderData>> => {
    const response = await axiosClient.post<PaymentApiResponse<CreateZaloPayOrderData>>(
      '/payments/zalopay/create-order',
      payload
    );
    return response.data;
  },

  verifyZaloPayOrder: async (
    appTransId: string
  ): Promise<PaymentApiResponse<VerifyZaloPayOrderData>> => {
    const response = await axiosClient.post<PaymentApiResponse<VerifyZaloPayOrderData>>(
      '/payments/zalopay/verify',
      { app_trans_id: appTransId }
    );
    return response.data;
  },
};

export default paymentApi;
