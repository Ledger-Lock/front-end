export type TopUpMethod = 'CARD_SIMULATED' | 'AGENT_CASH';

export type LedgerEntryType =
  | 'TOP_UP'
  | 'HOLD'
  | 'RELEASE'
  | 'CAPTURE'
  | 'FEE_REVENUE'
  | 'AGENT_COMMISSION'
  | 'COMMISSION_REVERSAL'
  | 'COMMISSION_RECOVERY'
  | 'REFUND';

export interface WalletResponse {
  walletId: string;
  currency: string;
  availableBalance: number;
  heldBalance: number;
}

export interface LedgerEntryResponse {
  id: string;
  type: LedgerEntryType;
  amount: number;
  paymentReference: string;
  reason: string;
  availableAfter: number;
  heldAfter: number;
  createdAt: string;
}

export interface WalletTransactionsResponse {
  items: LedgerEntryResponse[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface WalletTransactionsQuery {
  page?: number;
  size?: number;
  type?: LedgerEntryType | '';
  query?: string;
  sort?: 'asc' | 'desc';
}

export interface TopUpRequest {
  amount: number;
  method: TopUpMethod;
  idempotencyKey: string;
  targetUserId?: string | null;
}
