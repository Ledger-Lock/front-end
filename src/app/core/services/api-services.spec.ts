import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AdminAccountsApiService } from './admin-accounts-api.service';
import { CatalogApiService } from './catalog-api.service';
import { PaymentApiService } from './payment-api.service';
import { ReconciliationApiService } from './reconciliation-api.service';
import { WalletApiService } from './wallet-api.service';

describe('Core API Services', () => {
  let httpMock: HttpTestingController;
  let walletApi: WalletApiService;
  let catalogApi: CatalogApiService;
  let paymentApi: PaymentApiService;
  let adminAccountsApi: AdminAccountsApiService;
  let reconciliationApi: ReconciliationApiService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    httpMock = TestBed.inject(HttpTestingController);
    walletApi = TestBed.inject(WalletApiService);
    catalogApi = TestBed.inject(CatalogApiService);
    paymentApi = TestBed.inject(PaymentApiService);
    adminAccountsApi = TestBed.inject(AdminAccountsApiService);
    reconciliationApi = TestBed.inject(ReconciliationApiService);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('calls WalletApiService endpoints with query parameters', () => {
    walletApi.getMyWallet().subscribe();
    httpMock.expectOne('/api/v1/wallets/me').flush({});

    walletApi.getMyTransactions({ page: 1, size: 10, type: 'TOP_UP', sort: 'desc' }).subscribe();
    const txReq = httpMock.expectOne(
      '/api/v1/wallets/me/transactions?page=1&size=10&type=TOP_UP&sort=desc',
    );
    expect(txReq.request.method).toBe('GET');
    txReq.flush({ items: [], page: 1, size: 10, totalElements: 0, totalPages: 0 });

    walletApi.getUserWallet('user-1').subscribe();
    httpMock.expectOne('/api/v1/wallets/user-1').flush({});

    walletApi.getUserTransactions('user-1').subscribe();
    httpMock.expectOne('/api/v1/wallets/user-1/transactions').flush({});

    walletApi.topUp({ amount: 100, method: 'CARD_SIMULATED', idempotencyKey: 'k1' }).subscribe();
    const topUpReq = httpMock.expectOne('/api/v1/wallets/top-ups');
    expect(topUpReq.request.method).toBe('POST');
    topUpReq.flush({});

    walletApi.searchCustomers('nadia').subscribe();
    const custReq = httpMock.expectOne('/api/v1/accounts/customers?query=nadia');
    expect(custReq.request.method).toBe('GET');
    custReq.flush([]);
  });

  it('calls CatalogApiService public and admin endpoints', () => {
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

  it('calls PaymentApiService endpoints including Idempotency-Key and notifications', () => {
    paymentApi
      .inquire({ billerCode: 'ELECTROCO', serviceCode: 'ELECTRICITY', fields: {} }, true)
      .subscribe();
    httpMock.expectOne('/api/v1/payments/inquiries?agentInitiated=true').flush({});

    paymentApi
      .executePayment(
        {
          payerUserId: 'u1',
          billerCode: 'ELECTROCO',
          serviceCategory: 'ELECTRICITY',
          billAmount: 100,
        },
        'idem-123',
      )
      .subscribe();
    const payReq = httpMock.expectOne('/api/v1/payments');
    expect(payReq.request.headers.get('Idempotency-Key')).toBe('idem-123');
    payReq.flush({});

    paymentApi.getPaymentByReference('LL-1').subscribe();
    httpMock.expectOne('/api/v1/payments/LL-1').flush({});

    paymentApi.requestRefund('LL-1', 'Duplicate').subscribe();
    httpMock.expectOne('/api/v1/payments/LL-1/refund-requests').flush({});

    paymentApi.approveRefund('LL-1', 'Approved').subscribe();
    httpMock.expectOne('/api/v1/payments/LL-1/refund-approve').flush({});

    paymentApi.rejectRefund('LL-1', 'Rejected').subscribe();
    httpMock.expectOne('/api/v1/payments/LL-1/refund-reject').flush({});

    paymentApi.listNotifications('LL-1').subscribe();
    httpMock.expectOne('/api/v1/notifications?paymentReference=LL-1').flush([]);
  });

  it('calls AdminAccountsApiService lifecycle endpoints', () => {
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

  it('calls ReconciliationApiService endpoints with text/csv upload', () => {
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
