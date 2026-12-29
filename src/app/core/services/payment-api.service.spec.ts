import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { PaymentApiService } from './payment-api.service';

describe('PaymentApiService', () => {
  let httpMock: HttpTestingController;
  let paymentApi: PaymentApiService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    httpMock = TestBed.inject(HttpTestingController);
    paymentApi = TestBed.inject(PaymentApiService);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('calls payment inquiry, execution with Idempotency-Key, refund, and notification endpoints', () => {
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
});
