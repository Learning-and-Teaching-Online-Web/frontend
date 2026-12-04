import axiosClient from './axiosClient';
import type { AdvisorChatRequest, AdvisorChatResponse } from '../types/advisor.types';

interface AdvisorApiEnvelope {
  success?: boolean;
  data?: AdvisorChatResponse;
  error?: string;
}

/** Bóc lớp { success, data } của backend; chấp nhận cả trường hợp trả thẳng dữ liệu. */
function unwrapChatResponse(body: AdvisorApiEnvelope | AdvisorChatResponse): AdvisorChatResponse {
  if ('data' in body && body.data) {
    return body.data;
  }
  if ('reply' in body) {
    return body;
  }
  const message = 'error' in body && body.error ? body.error : 'Phản hồi từ trợ lý không hợp lệ';
  throw new Error(message);
}

export const advisorApi = {
  /** Khách chưa đăng nhập vẫn gọi được; token tự được gắn bởi axiosClient nếu đã đăng nhập. */
  chat: async (payload: AdvisorChatRequest): Promise<AdvisorChatResponse> => {
    const response = await axiosClient.post<AdvisorApiEnvelope | AdvisorChatResponse>(
      '/ai/advisor/chat',
      payload
    );
    return unwrapChatResponse(response.data);
  }
};

export default advisorApi;
