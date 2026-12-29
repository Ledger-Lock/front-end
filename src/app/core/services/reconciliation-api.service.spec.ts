import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ReconciliationApiService } from './reconciliation-api.service';

describe('ReconciliationApiService', () => {
  let httpMock: HttpTestingController;
  let reconciliationApi: ReconciliationApiService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    httpMock = TestBed.inject(HttpTestingController);
    reconciliationApi = TestBed.inject(ReconciliationApiService);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('calls reconciliation upload, list, and detail endpoints', () => {
    reconciliationApi
      .uploadSettlementCsv('ELECTROCO', '2026-12-17', 'reference,amount\nLL-1,100.00')
      .subscribe();
    const uploadReq = httpMock.expectOne(
      '/api/v1/reconciliation/reports?billerCode=ELECTROCO&settlementDate=2026-12-17',
    );
    expect(uploadReq.request.headers.get('Content-Type')).toBe('text/csv');
    uploadReq.flush({});

    reconciliationApi
      .listReports({ billerCode: 'ELECTROCO', settlementDate: '2026-12-17' })
      .subscribe();
    httpMock
      .expectOne('/api/v1/reconciliation/reports?billerCode=ELECTROCO&settlementDate=2026-12-17')
      .flush([]);

    reconciliationApi.getReport('rep-1').subscribe();
    httpMock.expectOne('/api/v1/reconciliation/reports/rep-1').flush({});
  });
});
