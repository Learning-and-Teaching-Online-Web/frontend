export type ZaloPayOrderPurpose = 'wallet_deposit' | 'course_booking';

export type PaymentOrderStatus = 'pending' | 'success' | 'failed';

export type PaymentMethodCode = 'zalopay' | 'wallet' | 'mock';

export type TransactionCategory =
  | 'wallet_deposit'
  | 'withdrawal'
  | 'course_payment'
  | 'course_earning'
  | 'offline_tuition'
  | 'offline_fee'
  | 'refund'
  | 'clawback';

export type TransactionDirection = 'credit' | 'debit';

export interface PaymentGatewayConfig {
  zalopayEnabled: boolean;
  mockDepositEnabled: boolean;
  minAmount: number;
  maxAmount: number;
}

export interface CreateZaloPayOrderRequest {
  purpose: ZaloPayOrderPurpose;
  amount?: number;
  bookingId?: string;
}

export interface CreateZaloPayOrderData {
  transactionId: string;
  appTransId: string;
  orderUrl: string;
  zpTransToken: string | null;
  qrCode: string | null;
  amount: number;
  purpose: ZaloPayOrderPurpose;
  bookingId: string | null;
  courseId: string | null;
}

export interface VerifyZaloPayOrderData {
  status: PaymentOrderStatus;
  transactionId: string;
  appTransId: string;
  zpTransId: string | null;
  amount: number;
  purpose: ZaloPayOrderPurpose;
  bookingId: string | null;
  courseId: string | null;
  walletBalance: number | null;
  message: string;
  alreadyProcessed: boolean;
}

export interface PaymentApiResponse<T> {
  success: boolean;
  message?: string;
  error?: string;
  data?: T;
}
