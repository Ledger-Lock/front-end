import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AccountDetails, AccountProfile, ProvisionAccountRequest, ReasonRequest } from '../models';

@Injectable({ providedIn: 'root' })
export class AdminAccountsApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/api/v1/admin/accounts`;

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
