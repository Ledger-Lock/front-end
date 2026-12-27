import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AccountDetails,
  AccountProfile,
  AccountSearchQuery,
  PagedAccountsResponse,
  ProvisionAccountRequest,
  ReasonRequest,
} from '../models';

@Injectable({ providedIn: 'root' })
export class AdminAccountsApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/api/v1/admin/accounts`;

  searchAccounts(query: AccountSearchQuery = {}): Observable<PagedAccountsResponse> {
    let params = new HttpParams();
    if (query.query?.trim()) {
      params = params.set('query', query.query.trim());
    }
    if (query.role) {
      params = params.set('role', query.role);
    }
    if (query.page !== undefined) {
      params = params.set('page', query.page);
    }
    if (query.size !== undefined) {
      params = params.set('size', query.size);
    }
    return this.http.get<PagedAccountsResponse>(this.baseUrl, { params });
  }

  getAccount(userId: string): Observable<AccountDetails> {
    return this.http.get<AccountDetails>(`${this.baseUrl}/${encodeURIComponent(userId)}`);
  }

  provisionAccount(request: ProvisionAccountRequest): Observable<AccountDetails> {
    return this.http.post<AccountDetails>(this.baseUrl, request);
  }

  upgradeVerification(userId: string, reason: string): Observable<AccountProfile> {
    const body: ReasonRequest = { reason };
    return this.http.post<AccountProfile>(
      `${this.baseUrl}/${encodeURIComponent(userId)}/verification-upgrade`,
      body,
    );
  }

  activate(userId: string, reason: string): Observable<AccountProfile> {
    const body: ReasonRequest = { reason };
    return this.http.post<AccountProfile>(
      `${this.baseUrl}/${encodeURIComponent(userId)}/activate`,
      body,
    );
  }

  deactivate(userId: string, reason: string): Observable<AccountProfile> {
    const body: ReasonRequest = { reason };
    return this.http.post<AccountProfile>(
      `${this.baseUrl}/${encodeURIComponent(userId)}/deactivate`,
      body,
    );
  }

  block(userId: string, reason: string): Observable<AccountProfile> {
    const body: ReasonRequest = { reason };
    return this.http.post<AccountProfile>(
      `${this.baseUrl}/${encodeURIComponent(userId)}/block`,
      body,
    );
  }

  unblock(userId: string, reason: string): Observable<AccountProfile> {
    const body: ReasonRequest = { reason };
    return this.http.post<AccountProfile>(
      `${this.baseUrl}/${encodeURIComponent(userId)}/unblock`,
      body,
    );
  }
}
