import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ReconciliationReportQuery, ReconciliationReportView } from '../models';

@Injectable({ providedIn: 'root' })
export class ReconciliationApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/api/v1/reconciliation/reports`;

  uploadSettlementCsv(
    billerCode: string,
    settlementDate: string,
    csvContent: string,
  ): Observable<ReconciliationReportView> {
    const params = new HttpParams()
      .set('billerCode', billerCode)
      .set('settlementDate', settlementDate);
    const headers = new HttpHeaders({ 'Content-Type': 'text/csv' });
    return this.http.post<ReconciliationReportView>(this.baseUrl, csvContent, {
      params,
      headers,
    });
  }

  listReports(query?: ReconciliationReportQuery): Observable<ReconciliationReportView[]> {
    let params = new HttpParams();
    if (query?.billerCode) {
      params = params.set('billerCode', query.billerCode);
    }
    if (query?.settlementDate) {
      params = params.set('settlementDate', query.settlementDate);
    }
    return this.http.get<ReconciliationReportView[]>(this.baseUrl, { params });
  }

  getReport(id: string): Observable<ReconciliationReportView> {
    return this.http.get<ReconciliationReportView>(`${this.baseUrl}/${encodeURIComponent(id)}`);
  }
}
