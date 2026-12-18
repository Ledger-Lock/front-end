import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  ExecutePaymentRequest,
  InquiryRequest,
  NotificationView,
  PagedPaymentsResponse,
  PaymentInquiryResponse,
  PaymentListQuery,
  PaymentView,
  RefundReasonRequest,
} from '../models';

@Injectable({ providedIn: 'root' })
export class PaymentApiService {
  private readonly http = inject(HttpClient);
  private readonly paymentsUrl = `${environment.apiBaseUrl}/api/v1/payments`;
  private readonly notificationsUrl = `${environment.apiBaseUrl}/api/v1/notifications`;

  listPayments(query: PaymentListQuery = {}): Observable<PagedPaymentsResponse> {
    let params = new HttpParams();
    if (query.status) {
      params = params.set('status', query.status);
    }
    if (query.billerCode?.trim()) {
      params = params.set('billerCode', query.billerCode.trim());
    }
    if (query.query?.trim()) {
      params = params.set('query', query.query.trim());
    }
    if (query.page !== undefined) {
      params = params.set('page', query.page);
    }
    if (query.size !== undefined) {
      params = params.set('size', query.size);
    }
    return this.http.get<PagedPaymentsResponse>(this.paymentsUrl, { params });
  }

  inquire(request: InquiryRequest, agentInitiated = false): Observable<PaymentInquiryResponse> {
    const params = new HttpParams().set('agentInitiated', agentInitiated);
    return this.http.post<PaymentInquiryResponse>(`${this.paymentsUrl}/inquiries`, request, {
      params,
    });
  }

  executePayment(request: ExecutePaymentRequest, idempotencyKey?: string): Observable<PaymentView> {
    let headers = new HttpHeaders();
    if (idempotencyKey) {
      headers = headers.set('Idempotency-Key', idempotencyKey);
    }
    return this.http.post<PaymentView>(this.paymentsUrl, request, { headers });
  }

  getPaymentByReference(reference: string): Observable<PaymentView> {
    return this.http.get<PaymentView>(`${this.paymentsUrl}/${encodeURIComponent(reference)}`);
  }

  requestRefund(reference: string, reason: string): Observable<PaymentView> {
    const body: RefundReasonRequest = { reason };
    return this.http.post<PaymentView>(
      `${this.paymentsUrl}/${encodeURIComponent(reference)}/refund-requests`,
      body,
    );
  }

  approveRefund(reference: string, reason: string): Observable<PaymentView> {
    const body: RefundReasonRequest = { reason };
    return this.http.post<PaymentView>(
      `${this.paymentsUrl}/${encodeURIComponent(reference)}/refund-approve`,
      body,
    );
  }

  rejectRefund(reference: string, reason: string): Observable<PaymentView> {
    const body: RefundReasonRequest = { reason };
    return this.http.post<PaymentView>(
      `${this.paymentsUrl}/${encodeURIComponent(reference)}/refund-reject`,
      body,
    );
  }

  listNotifications(paymentReference: string): Observable<NotificationView[]> {
    const params = new HttpParams().set('paymentReference', paymentReference);
    return this.http.get<NotificationView[]>(this.notificationsUrl, { params });
  }
}
