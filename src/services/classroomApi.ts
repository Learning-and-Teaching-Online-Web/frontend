import axiosClient from './axiosClient';
import authStorage from '../utils/authStorage';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

export type SessionStatus = 'upcoming' | 'ongoing' | 'completed' | 'cancelled';
export type AttendanceStatus = 'present' | 'late' | 'absent' | 'excused';

export interface ClassroomAccessData {
  can_access: boolean;
  schedule_id: string;
  course_id: string;
  course_title: string;
  room_id: string;
  start_time: string;
  end_time: string;
  user_role: 'student' | 'tutor' | string;
  user_id: string;
  session_status?: SessionStatus;
}

export interface ClassroomAccessResponse {
  success: boolean;
  message?: string;
  data: ClassroomAccessData;
  error?: string;
}

export interface UpdateSessionStatusData {
  schedule_id: string;
  course_id: string;
  previous_status: string;
  new_status: SessionStatus;
  updated_at: string;
  course_completed?: boolean;
}

export interface UpdateSessionStatusResponse {
  success: boolean;
  message?: string;
  data: UpdateSessionStatusData;
  error?: string;
}

export interface AttendanceAccessLogItem {
  joined_at: string;
  left_at: string | null;
  duration_seconds: number;
}

export interface AttendanceTrackingData {
  attendance_id: string;
  schedule_id: string;
  student_id: string;
  status: AttendanceStatus;
  first_joined_at: string | null;
  last_left_at: string | null;
  last_seen_at: string | null;
  total_duration_seconds: number;
  join_count: number;
  access_logs: AttendanceAccessLogItem[];
  is_manual_override: boolean;
  note: string | null;
}

export interface AttendanceTrackingResponse {
  success: boolean;
  message?: string;
  data: AttendanceTrackingData;
  error?: string;
}

export interface StudentAttendanceDetailItem {
  attendance_id: string | null;
  schedule_id: string;
  student_id: string;
  student_code?: string | null;
  student_name: string;
  student_avatar: string | null;
  status: AttendanceStatus;
  first_joined_at: string | null;
  last_left_at: string | null;
  last_seen_at: string | null;
  total_duration_seconds: number;
  join_count: number;
  access_logs: AttendanceAccessLogItem[];
  is_manual_override: boolean;
  marked_by_tutor_id: string | null;
  note: string | null;
  is_currently_in_room?: boolean;
}

export interface SessionAttendanceOverview {
  schedule_id: string;
  course_id: string;
  course_title: string;
  session_number: number;
  session_title: string | null;
  session_status: SessionStatus;
  start_time: string;
  end_time: string;
  students: StudentAttendanceDetailItem[];
}

export interface SessionAttendanceOverviewResponse {
  success: boolean;
  data: SessionAttendanceOverview;
  error?: string;
}

export interface RollCallAttendanceData {
  schedule_id: string;
  checked_at: string;
  present_student_ids: string[];
  absent_student_ids?: string[];
  present_count: number;
  absent_count?: number;
  total_enrolled: number;
  overview: SessionAttendanceOverview;
}

export interface RollCallAttendanceResponse {
  success: boolean;
  message?: string;
  data: RollCallAttendanceData;
  error?: string;
}

export interface UpdateAttendanceStatusPayload {
  status: AttendanceStatus;
  note?: string | null;
}

export interface UpdateAttendanceStatusResponse {
  success: boolean;
  message?: string;
  data: StudentAttendanceDetailItem;
  error?: string;
}

export const classroomApi = {
  /**
   * GET /classroom/:scheduleId/access
   * Kiểm tra quyền vào lớp học trực tuyến
   */
  checkAccess: async (scheduleId: string): Promise<ClassroomAccessResponse> => {
    const response = await axiosClient.get<ClassroomAccessResponse>(`/classroom/${scheduleId}/access`);
    return response.data;
  },

  /**
   * PATCH /classroom/:scheduleId/status
   * Gia sư cập nhật trạng thái buổi học (ongoing | completed)
   */
  updateSessionStatus: async (
    scheduleId: string,
    status: 'ongoing' | 'completed'
  ): Promise<UpdateSessionStatusResponse> => {
    const response = await axiosClient.patch<UpdateSessionStatusResponse>(
      `/classroom/${scheduleId}/status`,
      { status }
    );
    return response.data;
  },

  /**
   * POST /classroom/:scheduleId/attendance/join
   */
  joinAttendance: async (scheduleId: string): Promise<AttendanceTrackingResponse> => {
    const response = await axiosClient.post<AttendanceTrackingResponse>(
      `/classroom/${scheduleId}/attendance/join`
    );
    return response.data;
  },

  /**
   * POST /classroom/:scheduleId/attendance/heartbeat
   */
  heartbeatAttendance: async (scheduleId: string): Promise<AttendanceTrackingResponse> => {
    const response = await axiosClient.post<AttendanceTrackingResponse>(
      `/classroom/${scheduleId}/attendance/heartbeat`
    );
    return response.data;
  },

  /**
   * POST /classroom/:scheduleId/attendance/leave
   */
  leaveAttendance: async (scheduleId: string): Promise<AttendanceTrackingResponse> => {
    const response = await axiosClient.post<AttendanceTrackingResponse>(
      `/classroom/${scheduleId}/attendance/leave`
    );
    return response.data;
  },

  /**
   * GET /classroom/:scheduleId/attendance
   */
  getSessionAttendance: async (
    scheduleId: string
  ): Promise<SessionAttendanceOverviewResponse> => {
    const response = await axiosClient.get<SessionAttendanceOverviewResponse>(
      `/classroom/${scheduleId}/attendance`
    );
    return response.data;
  },

  /**
   * POST /classroom/:scheduleId/attendance/roll-call
   * Gia sư bấm điểm danh trực tiếp các học viên đang có mặt trong phòng học.
   */
  rollCallAttendance: async (
    scheduleId: string
  ): Promise<RollCallAttendanceResponse> => {
    const response = await axiosClient.post<RollCallAttendanceResponse>(
      `/classroom/${scheduleId}/attendance/roll-call`
    );
    return response.data;
  },

  /**
   * PATCH /classroom/:scheduleId/attendance/:studentId
   */
  updateAttendanceStatus: async (
    scheduleId: string,
    studentId: string,
    payload: UpdateAttendanceStatusPayload
  ): Promise<UpdateAttendanceStatusResponse> => {
    const response = await axiosClient.patch<UpdateAttendanceStatusResponse>(
      `/classroom/${scheduleId}/attendance/${studentId}`,
      payload
    );
    return response.data;
  },

  /**
   * Gọi leave bằng fetch(..., { keepalive: true }) kèm Bearer token khi người dùng đóng tab đột ngột (pagehide).
   */
  leaveAttendanceKeepalive: (scheduleId: string): void => {
    const token = authStorage.getToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json'
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    if (typeof fetch === 'function') {
      void fetch(`${API_BASE_URL}/classroom/${scheduleId}/attendance/leave`, {
        method: 'POST',
        headers,
        body: '{}',
        keepalive: true
      }).catch(() => {
        // Ignore network error during page unload
      });
    }
  }
};
