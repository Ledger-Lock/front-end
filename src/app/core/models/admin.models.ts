export interface FeeConfigView {
  fixedFee: number;
  agentCommissionRate: number;
  mobilePercentageRate: number;
  mobileMinimumFee: number;
  internetTierThreshold: number;
  internetLowTierFee: number;
  internetHighTierFee: number;
  updatedAt: string | null;
}

export interface UpdateFeeConfigRequest {
  fixedFee: number;
  agentCommissionRate: number;
  mobilePercentageRate: number;
  mobileMinimumFee: number;
  internetTierThreshold: number;
  internetLowTierFee: number;
  internetHighTierFee: number;
  reason: string;
}

export interface PromotionView {
  id: string | null;
  billerCode: string;
  startsAt: string;
  endsAt: string;
  source: 'CONFIG' | 'DATABASE';
}

export interface UpsertPromotionRequest {
  billerCode: string;
  startsAt: string;
  endsAt: string;
  reason: string;
}

export interface FraudLimitsView {
  singlePaymentMinimum: number;
  singlePaymentMaximum: number;
  basicDailyLimit: number;
  verifiedDailyLimit: number;
  maxAttempts: number;
  velocityWindowSeconds: number;
  velocityBlockDurationSeconds: number;
  accountingZone: string;
  updatedAt: string | null;
}

export interface UpdateFraudLimitsRequest {
  singlePaymentMinimum: number;
  singlePaymentMaximum: number;
  basicDailyLimit: number;
  verifiedDailyLimit: number;
  maxAttempts: number;
  velocityWindowSeconds: number;
  velocityBlockDurationSeconds: number;
  reason: string;
}

export interface BillerDailyTotal {
  billerCode: string;
  totalCount: number;
  completedCount: number;
  failedCount: number;
  totalVolume: number;
  totalFeesEarned: number;
  totalAgentCommissionsPaid: number;
}

export interface DailyTotalsResponse {
  date: string;
  totalPaymentsCount: number;
  completedPaymentsCount: number;
  failedPaymentsCount: number;
  totalPaymentVolume: number;
  totalFeesEarned: number;
  totalAgentCommissionsPaid: number;
  billers: BillerDailyTotal[];
}
