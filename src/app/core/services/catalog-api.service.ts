import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { BillerDto, BillerUpsert, ServiceDto } from '../models';

@Injectable({ providedIn: 'root' })
export class CatalogApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/api/v1`;

  listActiveBillers(): Observable<BillerDto[]> {
    return this.http.get<BillerDto[]>(`${this.baseUrl}/billers`);
  }

  getActiveBiller(code: string): Observable<BillerDto> {
    return this.http.get<BillerDto>(`${this.baseUrl}/billers/${encodeURIComponent(code)}`);
  }

  getBillerServices(code: string): Observable<ServiceDto[]> {
    return this.http.get<ServiceDto[]>(
      `${this.baseUrl}/billers/${encodeURIComponent(code)}/services`,
    );
  }

  listAllBillers(): Observable<BillerDto[]> {
    return this.http.get<BillerDto[]>(`${this.baseUrl}/admin/billers`);
  }

  getAdminBiller(code: string): Observable<BillerDto> {
    return this.http.get<BillerDto>(`${this.baseUrl}/admin/billers/${encodeURIComponent(code)}`);
  }

  createBiller(payload: BillerUpsert): Observable<BillerDto> {
    return this.http.post<BillerDto>(`${this.baseUrl}/admin/billers`, payload);
  }

  updateBiller(code: string, payload: BillerUpsert): Observable<BillerDto> {
    return this.http.put<BillerDto>(
      `${this.baseUrl}/admin/billers/${encodeURIComponent(code)}`,
      payload,
    );
  }

  enableBiller(code: string): Observable<BillerDto> {
    return this.http.post<BillerDto>(
      `${this.baseUrl}/admin/billers/${encodeURIComponent(code)}/enable`,
      {},
    );
  }

  disableBiller(code: string): Observable<BillerDto> {
    return this.http.post<BillerDto>(
      `${this.baseUrl}/admin/billers/${encodeURIComponent(code)}/disable`,
      {},
    );
  }

  addService(code: string, service: ServiceDto): Observable<ServiceDto> {
    return this.http.post<ServiceDto>(
      `${this.baseUrl}/admin/billers/${encodeURIComponent(code)}/services`,
      service,
    );
  }

  updateService(code: string, serviceCode: string, service: ServiceDto): Observable<ServiceDto> {
    return this.http.put<ServiceDto>(
      `${this.baseUrl}/admin/billers/${encodeURIComponent(code)}/services/${encodeURIComponent(serviceCode)}`,
      service,
    );
  }
}
