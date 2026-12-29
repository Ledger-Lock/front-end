import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AdminAccountsApiService } from './admin-accounts-api.service';

describe('AdminAccountsApiService', () => {
  let httpMock: HttpTestingController;
  let adminAccountsApi: AdminAccountsApiService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    httpMock = TestBed.inject(HttpTestingController);
    adminAccountsApi = TestBed.inject(AdminAccountsApiService);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('calls admin account lookup and lifecycle endpoints', () => {
    adminAccountsApi.getAccount('u1').subscribe();
    httpMock.expectOne('/api/v1/admin/accounts/u1').flush({});

    adminAccountsApi.upgradeVerification('u1', 'KYC').subscribe();
    httpMock.expectOne('/api/v1/admin/accounts/u1/verification-upgrade').flush({});

    adminAccountsApi.activate('u1', 'Activate').subscribe();
    httpMock.expectOne('/api/v1/admin/accounts/u1/activate').flush({});

    adminAccountsApi.deactivate('u1', 'Deactivate').subscribe();
    httpMock.expectOne('/api/v1/admin/accounts/u1/deactivate').flush({});

    adminAccountsApi.block('u1', 'Block').subscribe();
    httpMock.expectOne('/api/v1/admin/accounts/u1/block').flush({});

    adminAccountsApi.unblock('u1', 'Unblock').subscribe();
    httpMock.expectOne('/api/v1/admin/accounts/u1/unblock').flush({});
  });
});
