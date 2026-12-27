export type AccountRole = 'CUSTOMER' | 'AGENT' | 'SUPPORT' | 'ADMIN';

export type VerificationLevel = 'BASIC' | 'VERIFIED';

export interface RegisterCustomerRequest {
  fullName: string;
  email: string;
  phoneNumber: string;
  password: string;
}

export interface RegisterCustomerResponse {
  id: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  role: AccountRole;
  verificationLevel: VerificationLevel;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
}

export interface AccountProfile {
  id: string;
  role: AccountRole;
  verificationLevel: VerificationLevel;
  active: boolean;
  manuallyBlocked: boolean;
  velocityBlockedUntil: string | null;
}

export interface AccountDetails extends AccountProfile {
  fullName: string;
  email: string;
  phoneNumber: string;
}

export interface ReasonRequest {
  reason: string;
}

export type ProvisionableRole = 'AGENT' | 'SUPPORT' | 'ADMIN';

export interface ProvisionAccountRequest {
  fullName: string;
  email: string;
  phoneNumber: string;
  password: string;
  role: ProvisionableRole;
  reason: string;
}

export interface PagedAccountsResponse {
  items: AccountDetails[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface AccountSearchQuery {
  query?: string;
  role?: AccountRole | '';
  page?: number;
  size?: number;
}

export interface CustomerLookupItem {
  id: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  verificationLevel: VerificationLevel;
  active: boolean;
}
