import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { JitsiMeeting } from '@jitsi/react-sdk';
import { toast } from 'react-toastify';
import {
  classroomApi,
  type ClassroomAccessData,
  type RollCallAttendanceData,
  type SessionAttendanceOverview,
  type SessionStatus
} from '../services/classroomApi';
import InRoomAttendanceModal from '../components/teacher/InRoomAttendanceModal';
import {
  IN_ROOM_PRESENCE_POLL_INTERVAL_MS,
  shouldShowInRoomAttendanceButton
} from '../utils/attendanceHelpers';
import authStorage from '../utils/authStorage';
import { isDuplicateRequestError } from '../services/axiosClient';
import { useActionLock } from '../hooks/useActionLock';
import '../styles/ClassroomPage.css';

export const DEFAULT_HEARTBEAT_INTERVAL_MS = 30000;

export interface JitsiExternalApiLike {
  on: (event: string, listener: () => void) => void;
  off?: (event: string, listener: () => void) => void;
}

export interface AttendanceTrackerDeps {
  scheduleId: string;
  userRole: string;
  joinFn: (scheduleId: string) => Promise<unknown>;
  heartbeatFn: (scheduleId: string) => Promise<unknown>;
  leaveFn: (scheduleId: string) => Promise<unknown>;
  leaveKeepaliveFn?: (scheduleId: string) => void;
  heartbeatIntervalMs?: number;
}

export interface LeaveOptions {
  useKeepalive?: boolean;
}

export interface StudentAttendanceTracker {
  attachJitsiApi: (api: JitsiExternalApiLike) => () => void;
  handleJoined: () => Promise<void>;
  handleLeft: (options?: LeaveOptions) => Promise<void>;
  cleanup: () => void;
  getState: () => {
    hasJoined: boolean;
    hasLeft: boolean;
    isHeartbeatActive: boolean;
  };
}

/**
 * Tạo bộ theo dõi điểm danh học viên (Join / Heartbeat 30s / Leave chống gọi trùng) [FE-ATT-01].
 */
export function createStudentAttendanceTracker(
  deps: AttendanceTrackerDeps
): StudentAttendanceTracker {
  const intervalMs = deps.heartbeatIntervalMs ?? DEFAULT_HEARTBEAT_INTERVAL_MS;
  let hasJoined = false;
  let hasLeft = false;
  let heartbeatTimer: ReturnType<typeof setInterval> | null = null;

  const stopHeartbeat = (): void => {
    if (heartbeatTimer !== null) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
  };

  const startHeartbeat = (): void => {
    stopHeartbeat();
    heartbeatTimer = setInterval(() => {
      void deps.heartbeatFn(deps.scheduleId).catch(() => {
        // Bỏ qua lỗi heartbeat tạm thời; lần kế tiếp sẽ thử lại
      });
    }, intervalMs);
  };

  const handleJoined = async (): Promise<void> => {
    if (deps.userRole !== 'student') return;
    if (hasJoined && !hasLeft) return;

    hasJoined = true;
    hasLeft = false;
    startHeartbeat();

    try {
      await deps.joinFn(deps.scheduleId);
    } catch {
      // Giữ trạng thái an toàn, không làm sập luồng họp Jitsi
    }
  };

  const handleLeft = async (options: LeaveOptions = {}): Promise<void> => {
    if (deps.userRole !== 'student') return;
    stopHeartbeat();

    if (!hasJoined || hasLeft) {
      return;
    }

    hasLeft = true;

    if (options.useKeepalive && deps.leaveKeepaliveFn) {
      deps.leaveKeepaliveFn(deps.scheduleId);
      return;
    }

    try {
      await deps.leaveFn(deps.scheduleId);
    } catch {
      // Không chặn điều hướng khi rời phòng học
    }
  };

  const attachJitsiApi = (api: JitsiExternalApiLike): (() => void) => {
    if (deps.userRole !== 'student') {
      return () => undefined;
    }

    const onVideoConferenceJoined = (): void => {
      void handleJoined();
    };
    const onVideoConferenceLeft = (): void => {
      void handleLeft();
    };
    const onReadyToClose = (): void => {
      void handleLeft();
    };

    api.on('videoConferenceJoined', onVideoConferenceJoined);
    api.on('videoConferenceLeft', onVideoConferenceLeft);
    api.on('readyToClose', onReadyToClose);

    return () => {
      api.off?.('videoConferenceJoined', onVideoConferenceJoined);
      api.off?.('videoConferenceLeft', onVideoConferenceLeft);
      api.off?.('readyToClose', onReadyToClose);
    };
  };

  const cleanup = (): void => {
    stopHeartbeat();
    if (deps.userRole === 'student' && hasJoined && !hasLeft) {
      void handleLeft({ useKeepalive: Boolean(deps.leaveKeepaliveFn) });
    }
  };

  return {
    attachJitsiApi,
    handleJoined,
    handleLeft,
    cleanup,
    getState: () => ({
      hasJoined,
      hasLeft,
      isHeartbeatActive: heartbeatTimer !== null
    })
  };
}

export interface TutorSessionControlState {
  showStartButton: boolean;
  showCompleteButton: boolean;
  showCompletedBadge: boolean;
}

/**
 * Xác định hiển thị nút điều khiển trạng thái buổi học cho gia sư [FE-ATT-01].
 */
export function getTutorSessionControlState(
  userRole: string,
  sessionStatus: SessionStatus
): TutorSessionControlState {
  if (userRole !== 'tutor') {
    return {
      showStartButton: false,
      showCompleteButton: false,
      showCompletedBadge: false
    };
  }

  return {
    showStartButton: sessionStatus === 'upcoming',
    showCompleteButton: sessionStatus === 'ongoing',
    showCompletedBadge: sessionStatus === 'completed'
  };
}

export interface ClassroomPageProps {
  scheduleId?: string;
  checkAccessFn?: (scheduleId: string) => Promise<any>;
  navigateFn?: (path: string, options?: any) => void;
  toastErrorFn?: (message: string) => void;
  initialAccessData?: ClassroomAccessData | null;
}

export const ClassroomPage: React.FC<ClassroomPageProps> = ({
  scheduleId: propScheduleId,
  checkAccessFn,
  navigateFn,
  toastErrorFn,
  initialAccessData = null
}) => {
  const routeParams = useParams<{ scheduleId: string }>();
  const navigate = useNavigate();
  const effectiveNavigate = navigateFn || navigate;
  const effectiveToastError = toastErrorFn || toast.error;
  const effectiveScheduleId = propScheduleId || routeParams.scheduleId;

  const [loading, setLoading] = useState<boolean>(initialAccessData === null);
  const [accessData, setAccessData] = useState<ClassroomAccessData | null>(initialAccessData);
  const [sessionStatus, setSessionStatus] = useState<SessionStatus>(
    initialAccessData?.session_status ?? 'upcoming'
  );
  const [isUpdatingStatus, setIsUpdatingStatus] = useState<boolean>(false);
  const { runWithLock } = useActionLock();
  const [isAttendanceOpen, setIsAttendanceOpen] = useState<boolean>(false);
  const [attendanceOverview, setAttendanceOverview] = useState<SessionAttendanceOverview | null>(
    null
  );
  const [attendanceLoading, setAttendanceLoading] = useState<boolean>(false);
  const [attendanceRefreshing, setAttendanceRefreshing] = useState<boolean>(false);
  const [isSubmittingRollCall, setIsSubmittingRollCall] = useState<boolean>(false);
  const [lastRollCallResult, setLastRollCallResult] = useState<RollCallAttendanceData | null>(null);

  const trackerRef = useRef<StudentAttendanceTracker | null>(null);
  const jitsiCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (initialAccessData) return;

    let isSubscribed = true;

    const verifyAccess = async () => {
      if (!effectiveScheduleId) {
        const errorMsg = 'Mã buổi học không hợp lệ';
        effectiveToastError(errorMsg);
        effectiveNavigate('/courses', { replace: true });
        return;
      }

      try {
        setLoading(true);
        const fetcher = checkAccessFn || classroomApi.checkAccess;
        const res = await fetcher(effectiveScheduleId);

        if (!isSubscribed) return;

        if (res && res.success && res.data && res.data.room_id) {
          setAccessData(res.data);
          setSessionStatus(res.data.session_status ?? 'upcoming');
          setLoading(false);
        } else {
          const errorMsg = res?.error || 'Bạn không có quyền truy cập vào phòng học này';
          effectiveToastError(errorMsg);
          effectiveNavigate('/courses', { replace: true });
        }
      } catch (err: unknown) {
        if (!isSubscribed) return;
        const errCandidate = err as { response?: { data?: { error?: string } }; message?: string };
        const errorMsg =
          errCandidate?.response?.data?.error ||
          errCandidate?.message ||
          'Bạn không có quyền truy cập vào phòng học này';
        effectiveToastError(errorMsg);
        effectiveNavigate('/courses', { replace: true });
      } finally {
        if (isSubscribed) {
          setLoading(false);
        }
      }
    };

    void verifyAccess();

    return () => {
      isSubscribed = false;
    };
  }, [effectiveScheduleId, initialAccessData]);

  // Khởi tạo bộ theo dõi điểm danh Jitsi & sự kiện pagehide cho học viên
  useEffect(() => {
    if (!accessData) return;

    const tracker = createStudentAttendanceTracker({
      scheduleId: accessData.schedule_id,
      userRole: accessData.user_role,
      joinFn: classroomApi.joinAttendance,
      heartbeatFn: classroomApi.heartbeatAttendance,
      leaveFn: classroomApi.leaveAttendance,
      leaveKeepaliveFn: classroomApi.leaveAttendanceKeepalive
    });
    trackerRef.current = tracker;

    const handlePageHide = (): void => {
      void tracker.handleLeft({ useKeepalive: true });
    };

    window.addEventListener('pagehide', handlePageHide);

    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      jitsiCleanupRef.current?.();
      jitsiCleanupRef.current = null;
      tracker.cleanup();
      trackerRef.current = null;
    };
  }, [accessData]);

  const fetchInRoomAttendance = useCallback(
    async (silent = false): Promise<void> => {
      if (!accessData || accessData.user_role !== 'tutor') return;
      if (silent) {
        setAttendanceRefreshing(true);
      } else {
        setAttendanceLoading(true);
      }
      try {
        const res = await classroomApi.getSessionAttendance(accessData.schedule_id);
        if (res.success && res.data) {
          setAttendanceOverview(res.data);
        } else if (!silent) {
          effectiveToastError(res.error || 'Không thể tải danh sách điểm danh trong phòng học');
        }
      } catch (err: unknown) {
        if (!silent) {
          const errCandidate = err as { response?: { data?: { error?: string } }; message?: string };
          effectiveToastError(
            errCandidate?.response?.data?.error ||
              errCandidate?.message ||
              'Không thể tải danh sách điểm danh trong phòng học'
          );
        }
      } finally {
        if (silent) {
          setAttendanceRefreshing(false);
        } else {
          setAttendanceLoading(false);
        }
      }
    },
    [accessData, effectiveToastError]
  );

  useEffect(() => {
    if (!isAttendanceOpen || !accessData || accessData.user_role !== 'tutor') {
      return;
    }

    const timer = setInterval(() => {
      void fetchInRoomAttendance(true);
    }, IN_ROOM_PRESENCE_POLL_INTERVAL_MS);

    return () => clearInterval(timer);
  }, [isAttendanceOpen, accessData, fetchInRoomAttendance]);

  const handleOpenInRoomAttendance = (): void => {
    setIsAttendanceOpen(true);
    void fetchInRoomAttendance(false);
  };

  const handleConfirmRollCall = async (): Promise<void> => {
    if (!accessData || accessData.user_role !== 'tutor') return;
    await runWithLock('classroom-roll-call', async () => {
      setIsSubmittingRollCall(true);
      try {
        const res = await classroomApi.rollCallAttendance(accessData.schedule_id);
        if (res.success && res.data) {
          setAttendanceOverview(res.data.overview);
          setLastRollCallResult(res.data);
          const absentCount =
            res.data.absent_count ?? Math.max(0, res.data.total_enrolled - res.data.present_count);
          toast.success(`Đã điểm danh: ${res.data.present_count} có mặt, ${absentCount} vắng!`);
        } else {
          effectiveToastError(res.error || 'Không thể ghi nhận điểm danh lúc này');
        }
      } catch (err: unknown) {
        if (isDuplicateRequestError(err)) return;
        const errCandidate = err as { response?: { data?: { error?: string } }; message?: string };
        effectiveToastError(
          errCandidate?.response?.data?.error ||
            errCandidate?.message ||
            'Lỗi hệ thống khi điểm danh trực tiếp'
        );
      } finally {
        setIsSubmittingRollCall(false);
      }
    });
  };

  const handleExitClassroom = async (): Promise<void> => {
    await trackerRef.current?.handleLeft();
    effectiveNavigate('/courses');
  };

  const handleUpdateSessionStatus = async (nextStatus: 'ongoing' | 'completed'): Promise<void> => {
    if (!accessData) return;

    await runWithLock('classroom-session-status', async () => {
      setIsUpdatingStatus(true);
      try {
        const response = await classroomApi.updateSessionStatus(accessData.schedule_id, nextStatus);
        if (response.success) {
          setSessionStatus(nextStatus);
          if (nextStatus === 'ongoing') {
            toast.success('Đã bắt đầu buổi học thành công!');
          } else if (response.data?.course_completed) {
            toast.success(
              'Đã kết thúc buổi học cuối cùng! Khóa học đã hoàn thành để học sinh đánh giá.'
            );
          } else {
            toast.success('Đã kết thúc buổi học thành công!');
          }
        } else {
          effectiveToastError(response.error || 'Không thể cập nhật trạng thái buổi học');
        }
      } catch (err: unknown) {
        if (isDuplicateRequestError(err)) return;
        const errCandidate = err as { response?: { data?: { error?: string } }; message?: string };
        const msg =
          errCandidate?.response?.data?.error ||
          errCandidate?.message ||
          'Không thể cập nhật trạng thái buổi học';
        effectiveToastError(msg);
      } finally {
        setIsUpdatingStatus(false);
      }
    });
  };

  if (loading) {
    return (
      <div className="classroom-loading" data-testid="classroom-loading">
        <div className="classroom-spinner"></div>
        <p>Đang kiểm tra quyền truy cập phòng học...</p>
      </div>
    );
  }

  if (!accessData) {
    return null;
  }

  const storedUserName =
    typeof sessionStorage !== 'undefined' ? authStorage.getUserName() : null;
  const displayName =
    storedUserName ||
    (accessData.user_role === 'tutor' ? 'Gia Sư' : 'Học viên');

  const tutorControls = getTutorSessionControlState(accessData.user_role, sessionStatus);
  const showInRoomAttendanceBtn = shouldShowInRoomAttendanceButton(
    accessData.user_role,
    sessionStatus
  );

  return (
    <div className="classroom-page" data-testid="classroom-page">
      <div className="classroom-header">
        <div className="classroom-info">
          <h2>{accessData.course_title || 'Phòng học trực tuyến'}</h2>
          <span className="room-badge">{`Phòng: ${accessData.room_id}`}</span>
        </div>

        <div className="classroom-actions">
          {showInRoomAttendanceBtn && (
            <button
              type="button"
              className="btn-in-room-attendance"
              data-testid="btn-in-room-attendance"
              onClick={handleOpenInRoomAttendance}
            >
              Điểm danh
            </button>
          )}

          {tutorControls.showStartButton && (
            <button
              type="button"
              className="btn-session-start"
              data-testid="btn-start-session"
              disabled={isUpdatingStatus}
              onClick={() => void handleUpdateSessionStatus('ongoing')}
            >
              Bắt đầu buổi học
            </button>
          )}

          {tutorControls.showCompleteButton && (
            <button
              type="button"
              className="btn-session-complete"
              data-testid="btn-complete-session"
              disabled={isUpdatingStatus}
              onClick={() => void handleUpdateSessionStatus('completed')}
            >
              Kết thúc buổi học
            </button>
          )}

          {tutorControls.showCompletedBadge && (
            <span className="session-completed-badge" data-testid="badge-session-completed">
              Buổi học đã kết thúc
            </span>
          )}

          <button
            type="button"
            className="btn-exit-classroom"
            onClick={() => void handleExitClassroom()}
            data-testid="btn-exit-room"
          >
            Rời phòng học
          </button>
        </div>
      </div>

      <div className="classroom-jitsi-wrapper" data-testid="jitsi-wrapper">
        <JitsiMeeting
          domain="meet.jit.si"
          roomName={accessData.room_id}
          configOverwrite={{
            startWithAudioMuted: false,
            disableModeratorIndicator: false,
            startScreenSharing: false,
            enableEmailInStats: false
          }}
          interfaceConfigOverwrite={{
            DISABLE_JOIN_LEAVE_NOTIFICATIONS: true
          }}
          userInfo={{
            displayName,
            email: ''
          }}
          onApiReady={(api) => {
            jitsiCleanupRef.current?.();
            jitsiCleanupRef.current = trackerRef.current?.attachJitsiApi(api) ?? null;
          }}
          onReadyToClose={() => {
            void trackerRef.current?.handleLeft();
          }}
          getIFrameRef={(iframeRef) => {
            if (iframeRef) {
              iframeRef.style.height = '100%';
              iframeRef.style.width = '100%';
              iframeRef.style.border = 'none';
            }
          }}
        />
      </div>

      <InRoomAttendanceModal
        isOpen={isAttendanceOpen}
        onClose={() => setIsAttendanceOpen(false)}
        overview={attendanceOverview}
        isLoading={attendanceLoading}
        isRefreshing={attendanceRefreshing}
        isSubmittingRollCall={isSubmittingRollCall}
        lastRollCallResult={lastRollCallResult}
        onRefresh={() => fetchInRoomAttendance(true)}
        onConfirmRollCall={handleConfirmRollCall}
      />
    </div>
  );
};

export default ClassroomPage;
