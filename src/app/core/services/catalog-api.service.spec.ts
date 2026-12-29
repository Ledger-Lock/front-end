import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CatalogApiService } from './catalog-api.service';

describe('CatalogApiService', () => {
  let httpMock: HttpTestingController;
  let catalogApi: CatalogApiService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    httpMock = TestBed.inject(HttpTestingController);
    catalogApi = TestBed.inject(CatalogApiService);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('calls public and admin catalog endpoints', () => {
    catalogApi.listActiveBillers().subscribe();
    httpMock.expectOne('/api/v1/billers').flush([]);

    catalogApi.getActiveBiller('ELECTROCO').subscribe();
    httpMock.expectOne('/api/v1/billers/ELECTROCO').flush({});

    catalogApi.getBillerServices('ELECTROCO').subscribe();
    httpMock.expectOne('/api/v1/billers/ELECTROCO/services').flush([]);

    catalogApi.listAllBillers().subscribe();
    httpMock.expectOne('/api/v1/admin/billers').flush([]);

    catalogApi.getAdminBiller('ELECTROCO').subscribe();
    httpMock.expectOne('/api/v1/admin/billers/ELECTROCO').flush({});

    catalogApi.createBiller({ code: 'NEW', name: 'New', protocol: 'REST_JSON' }).subscribe();
    httpMock.expectOne('/api/v1/admin/billers').flush({});

    catalogApi
      .updateBiller('NEW', { code: 'NEW', name: 'New 2', protocol: 'REST_JSON' })
      .subscribe();
    httpMock.expectOne('/api/v1/admin/billers/NEW').flush({});

    catalogApi.enableBiller('NEW').subscribe();
    httpMock.expectOne('/api/v1/admin/billers/NEW/enable').flush({});

    catalogApi.disableBiller('NEW').subscribe();
    httpMock.expectOne('/api/v1/admin/billers/NEW/disable').flush({});

    const svc = {
      code: 'ELEC',
      name: 'Electricity',
      minAmount: 5,
      maxAmount: 1000,
      active: true,
      fields: [],
    };
    catalogApi.addService('NEW', svc).subscribe();
    httpMock.expectOne('/api/v1/admin/billers/NEW/services').flush(svc);

    catalogApi.updateService('NEW', 'ELEC', svc).subscribe();
    httpMock.expectOne('/api/v1/admin/billers/NEW/services/ELEC').flush(svc);
  });
});
