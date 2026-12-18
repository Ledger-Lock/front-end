import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  DailyTotalsResponse,
  FeeConfigView,
  FraudLimitsView,
  PromotionView,
  UpdateFeeConfigRequest,
  UpdateFraudLimitsRequest,
  UpsertPromotionRequest,
} from '../models';

@Injectable({ providedIn: 'root' })
export class AdminConfigApiService {
  private readonly http = inject(HttpClient);
  private readonly configUrl = `${environment.apiBaseUrl}/api/v1/admin/config`;
  private readonly dashboardUrl = `${environment.apiBaseUrl}/api/v1/admin/dashboard`;

  getFeeConfig(): Observable<FeeConfigView> {
    return this.http.get<FeeConfigView>(`${this.configUrl}/fees`);
  }

  updateFeeConfig(request: UpdateFeeConfigRequest): Observable<FeeConfigView> {
    return this.http.put<FeeConfigView>(`${this.configUrl}/fees`, request);
  }

  listPromotions(): Observable<PromotionView[]> {
    return this.http.get<PromotionView[]>(`${this.configUrl}/promotions`);
  }

  createPromotion(request: UpsertPromotionRequest): Observable<PromotionView> {
    return this.http.post<PromotionView>(`${this.configUrl}/promotions`, request);
  }

  updatePromotion(promotionId: string, request: UpsertPromotionRequest): Observable<PromotionView> {
    return this.http.put<PromotionView>(
      `${this.configUrl}/promotions/${encodeURIComponent(promotionId)}`,
      request,
    );
  }

  deletePromotion(promotionId: string, reason: string): Observable<void> {
    const params = new HttpParams().set('reason', reason);
    return this.http.delete<void>(
      `${this.configUrl}/promotions/${encodeURIComponent(promotionId)}`,
      { params },
    );
  }

  getFraudLimits(): Observable<FraudLimitsView> {
    return this.http.get<FraudLimitsView>(`${this.configUrl}/fraud-limits`);
  }

  updateFraudLimits(request: UpdateFraudLimitsRequest): Observable<FraudLimitsView> {
    return this.http.put<FraudLimitsView>(`${this.configUrl}/fraud-limits`, request);
  }

  getDailyTotals(date?: string): Observable<DailyTotalsResponse> {
    let params = new HttpParams();
    if (date?.trim()) {
      params = params.set('date', date.trim());
    }
    return this.http.get<DailyTotalsResponse>(`${this.dashboardUrl}/daily-totals`, { params });
  }
}
