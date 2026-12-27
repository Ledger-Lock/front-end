import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  CustomerLookupItem,
  LedgerEntryResponse,
  TopUpRequest,
  WalletResponse,
  WalletTransactionsQuery,
  WalletTransactionsResponse,
} from '../models';

@Injectable({ providedIn: 'root' })
export class WalletApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/api/v1/wallets`;
  private readonly accountsUrl = `${environment.apiBaseUrl}/api/v1/accounts`;

  searchCustomers(query: string): Observable<CustomerLookupItem[]> {
    const params = new HttpParams().set('query', query.trim());
    return this.http.get<CustomerLookupItem[]>(`${this.accountsUrl}/customers`, { params });
  }

  getMyWallet(): Observable<WalletResponse> {
    return this.http.get<WalletResponse>(`${this.baseUrl}/me`);
  }

  getMyTransactions(query?: WalletTransactionsQuery): Observable<WalletTransactionsResponse> {
    return this.http.get<WalletTransactionsResponse>(`${this.baseUrl}/me/transactions`, {
      params: this.buildTransactionParams(query),
    });
  }

  getUserWallet(userId: string): Observable<WalletResponse> {
    return this.http.get<WalletResponse>(`${this.baseUrl}/${encodeURIComponent(userId)}`);
  }

  getUserTransactions(
    userId: string,
    query?: WalletTransactionsQuery,
  ): Observable<WalletTransactionsResponse> {
    return this.http.get<WalletTransactionsResponse>(
      `${this.baseUrl}/${encodeURIComponent(userId)}/transactions`,
      { params: this.buildTransactionParams(query) },
    );
  }

  topUp(request: TopUpRequest): Observable<LedgerEntryResponse> {
    return this.http.post<LedgerEntryResponse>(`${this.baseUrl}/top-ups`, request);
  }

  private buildTransactionParams(query?: WalletTransactionsQuery): HttpParams {
    let params = new HttpParams();
    if (!query) {
      return params;
    }
    if (query.page !== undefined) {
      params = params.set('page', query.page);
    }
    if (query.size !== undefined) {
      params = params.set('size', query.size);
    }
    if (query.type) {
      params = params.set('type', query.type);
    }
    if (query.query?.trim()) {
      params = params.set('query', query.query.trim());
    }
    if (query.sort) {
      params = params.set('sort', query.sort);
    }
    return params;
  }
}
