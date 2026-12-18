export type ServiceCategory = 'ELECTRICITY' | 'WATER' | 'MOBILE_TOPUP' | 'INTERNET';

export type PaymentStatus =
  | 'INITIATED'
  | 'FUNDS_HELD'
  | 'REJECTED'
  | 'SENT_TO_BILLER'
  | 'COMPLETED'
  | 'FAILED'
  | 'UNKNOWN'
  | 'REFUND_REQUESTED'
  | 'REFUNDED';

export interface InquiryRequest {
  billerCode: string;
  serviceCode: string;
  fields: Record<string, string>;
}

export interface PaymentInquiryResponse {
  billerCode: string;
  serviceCode: string;
  billReference: string;
  customerName: string;
  billAmount: number;
  serviceFee: number;
  totalAmount: number;
  currency: string;
}

export interface ExecutePaymentRequest {
  idempotencyKey?: string;
  payerUserId: string;
  billerCode: string;
  serviceCategory: ServiceCategory;
  billAmount: number;
  customerIdentifier?: string;
  fields?: Record<string, string>;
  paymentReference?: string;
}

export interface PaymentTransitionView {
  fromStatus: PaymentStatus | null;
  toStatus: PaymentStatus;
  reason: string;
  transitionedAt: string;
}

export interface PaymentLedgerView {
  id: string;
  walletId: string | null;
  accountCode: string | null;
  entryType: string;
  amount: number;
  reason: string;
  availableAfter: number | null;
  heldAfter: number | null;
  createdAt: string;
}

export interface PaymentView {
  id: string;
  paymentReference: string;
  idempotencyKey: string;
  payerUserId: string;
  initiatedByUserId: string;
  billerCode: string;
  serviceCategory: ServiceCategory;
  customerIdentifier: string | null;
  billAmount: number;
  serviceFee: number;
  totalAmount: number;
  agentCommission: number;
  status: PaymentStatus;
  billerTransactionId: string | null;
  retryCount: number;
  nextRetryAt: string | null;
  duplicate: boolean;
  rejectionCode: string | null;
  rejectionMessage: string | null;
  stateHistory: PaymentTransitionView[];
  ledgerEntries: PaymentLedgerView[];
}

export interface RefundReasonRequest {
  reason: string;
}

export interface PaymentSummary {
  id: string;
  paymentReference: string;
  payerUserId: string;
  initiatedByUserId: string;
  billerCode: string;
  serviceCategory: ServiceCategory;
  customerIdentifier: string | null;
  billAmount: number;
  serviceFee: number;
  totalAmount: number;
  status: PaymentStatus;
  createdAt: string;
  updatedAt: string;
}

export interface PagedPaymentsResponse {
  items: PaymentSummary[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface PaymentListQuery {
  status?: PaymentStatus | '';
  billerCode?: string;
  query?: string;
  page?: number;
  size?: number;
}
