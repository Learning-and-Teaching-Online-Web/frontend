export interface AffectedBooking {
  booking_id: string;
  status: 'confirmed' | 'refunded' | string;
  payment_status: string;
  created_at: string;
  course: { course_id: string; title: string; type: 'online' | 'video' | 'offline'; total_sessions: number };
  student: { student_id: string; full_name: string | null; student_code: string | null; email: string | null };
  total_amount: number;
  tutor_received: number;
  unit_label: string;
  total_units: number;
  done_units: number;
  suggested_refund: number;
  suggested_clawback: number;
  refunded_amount: number;
  can_refund: boolean;
}

export interface TutorAffectedBookingsData {
  tutor: {
    tutor_id: string;
    user_id: string;
    full_name: string | null;
    email: string | null;
    account_status: 'active' | 'suspended' | 'deleted' | null;
    wallet_balance: number;
    frozen_balance: number;
  };
  pending_payouts: { payout_id: string; amount: number; status: string; created_at: string }[];
  bookings: AffectedBooking[];
}

export interface RefundBookingResult {
  booking_id: string;
  refund_amount: number;
  clawback_amount: number;
  platform_absorbed: number;
}
