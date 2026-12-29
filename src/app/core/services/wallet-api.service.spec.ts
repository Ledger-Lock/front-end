import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { WalletApiService } from './wallet-api.service';

describe('WalletApiService', () => {
  let httpMock: HttpTestingController;
  let walletApi: WalletApiService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    httpMock = TestBed.inject(HttpTestingController);
    walletApi = TestBed.inject(WalletApiService);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('calls wallet, ledger, top-up, and customer lookup endpoints', () => {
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
});
