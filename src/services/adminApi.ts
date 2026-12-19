import axiosClient from './axiosClient';
import type {
  AdminPoliciesConfigData,
  PublicPoliciesData,
  UpdatePoliciesPayload,
  UpdatePoliciesResultData,
} from '../types/policy.types';
import type { RefundBookingResult, TutorAffectedBookingsData } from '../types/tutorRefund.types';
import type { AdminDashboardStatsData } from '../types/adminStats.types';

export const adminApi = {
  // 1. Dashboard Stats
  getStats: async (params?: {
    year?: number;
    month?: number | 'all';
  }): Promise<{ success: boolean; data?: AdminDashboardStatsData; error?: string }> => {
    const response = await axiosClient.get('/admin/stats', { params });
    return response.data;
  },

  // 2. User Management
  getUsers: async (params: { search?: string; role?: string; status?: string; page?: number; limit?: number }) => {
    const response = await axiosClient.get('/admin/users', { params });
    return response.data;
  },

  updateUserStatus: async (userId: string, status: 'active' | 'suspended' | 'deleted') => {
    const response = await axiosClient.patch(`/admin/users/${userId}/status`, { status });
    return response.data;
  },

  updateUserRole: async (userId: string, role: 'student' | 'tutor' | 'admin') => {
    const response = await axiosClient.patch(`/admin/users/${userId}/role`, { role });
    return response.data;
  },

  // 3. Tutor & Certificate Verification
  getTutors: async (params: { verifiedStatus?: string; page?: number; limit?: number }) => {
    const response = await axiosClient.get('/admin/tutors', { params });
    return response.data;
  },

  updateTutorVerification: async (tutorId: string, status: 'pending' | 'approved' | 'rejected', adminNote?: string) => {
    const response = await axiosClient.patch(`/admin/tutors/${tutorId}/verify`, { status, adminNote });
    return response.data;
  },

  getTutorCertificates: async (tutorId: string) => {
    const response = await axiosClient.get(`/admin/tutors/${tutorId}/certificates`);
    return response.data;
  },

  updateCertificateStatus: async (certId: string, status: 'pending' | 'approved' | 'rejected', adminNote?: string) => {
    const response = await axiosClient.patch(`/admin/certificates/${certId}/verify`, { status, adminNote });
    return response.data;
  },

  // 4. Course Moderation
  getCourses: async (params: { search?: string; status?: string; page?: number; limit?: number }) => {
    const response = await axiosClient.get('/admin/courses', { params });
    return response.data;
  },

  updateCourseStatus: async (courseId: string, status: 'draft' | 'published' | 'hidden' | 'archived') => {
    const response = await axiosClient.patch(`/admin/courses/${courseId}/status`, { status });
    return response.data;
  },

  getVideoLessons: async (params: {
    approvalStatus?: string;
    courseId?: string;
    search?: string;
    page?: number;
    limit?: number;
  }) => {
    const response = await axiosClient.get('/admin/lessons', { params });
    return response.data;
  },

  reviewLesson: async (
    lessonId: string,
    status: 'approved' | 'rejected',
    rejectionReason?: string
  ) => {
    const response = await axiosClient.patch(`/admin/lessons/${lessonId}/review`, {
      status,
      ...(rejectionReason ? { rejection_reason: rejectionReason } : {})
    });
    return response.data;
  },

  // 5. Payment & Payouts management
  getTransactions: async (params: {
    page?: number;
    limit?: number;
    search?: string;
    paymentMethod?: string;
    status?: string;
  }) => {
    const response = await axiosClient.get('/admin/transactions', { params });
    return response.data;
  },

  getCommissionLogs: async (params: {
    page?: number;
    limit?: number;
    search?: string;
    sourceType?: string;
    status?: string;
  }) => {
    const response = await axiosClient.get('/admin/commission-logs', { params });
    return response.data;
  },

  getPayouts: async (params: { status?: string; page?: number; limit?: number }) => {
    const response = await axiosClient.get('/admin/payouts', { params });
    return response.data;
  },

  updatePayoutStatus: async (
    payoutId: string,
    status: 'pending' | 'processing' | 'completed' | 'failed',
    adminNote?: string
  ) => {
    const response = await axiosClient.patch(`/admin/payouts/${payoutId}/status`, {
      status,
      ...(adminNote ? { admin_note: adminNote } : {}),
    });
    return response.data;
  },

  // 5b. Hoàn tiền thủ công khi gia sư bị khóa
  getTutorAffectedBookings: async (tutorId: string): Promise<{ success: boolean; data: TutorAffectedBookingsData; error?: string }> => {
    const response = await axiosClient.get(`/admin/tutors/${tutorId}/affected-bookings`);
    return response.data;
  },

  refundBooking: async (
    bookingId: string,
    payload: { amount: number; clawbackFromTutor: boolean; note?: string },
  ): Promise<{ success: boolean; message?: string; error?: string; data?: RefundBookingResult }> => {
    const response = await axiosClient.post(`/admin/bookings/${bookingId}/refund`, payload);
    return response.data;
  },

  // 6. System Policies & Refund Configs
  getPoliciesConfig: async (): Promise<{ success: boolean; data: AdminPoliciesConfigData }> => {
    const response = await axiosClient.get('/admin/policies');
    return response.data;
  },

  updatePoliciesConfig: async (
    payload: UpdatePoliciesPayload,
  ): Promise<{ success: boolean; message?: string; data: UpdatePoliciesResultData }> => {
    const response = await axiosClient.put('/admin/policies', payload);
    return response.data;
  },

  getPublicPolicies: async (): Promise<{ success: boolean; data: PublicPoliciesData }> => {
    const response = await axiosClient.get('/policies');
    return response.data;
  },
};
export default adminApi;
