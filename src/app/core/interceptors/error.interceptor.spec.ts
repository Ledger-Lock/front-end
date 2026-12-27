import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ApiError } from '../models';
import { AuthService } from '../services/auth.service';
import { ToastService } from '../services/toast.service';
import { errorInterceptor } from './error.interceptor';

describe('errorInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let logoutSpy: ReturnType<typeof vi.fn>;
  let toastService: ToastService;

  beforeEach(() => {
    logoutSpy = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: {
            accessToken: () => 'expired-token',
            logout: logoutSpy,
          },
        },
      ],
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    toastService = TestBed.inject(ToastService);
    toastService.clear();
  });

  afterEach(() => {
    httpMock.verify();
    toastService.clear();
  });

  it('logs out and shows warning toast on 401 outside /auth/login', () => {
    let caughtError: unknown;
    http.get('/api/v1/wallets/me').subscribe({
      error: (err: unknown) => {
        caughtError = err;
      },
    });

    const req = httpMock.expectOne('/api/v1/wallets/me');
    req.flush({ error: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });

    expect(logoutSpy).toHaveBeenCalledWith(true);
    expect(toastService.toasts().length).toBe(1);
    expect(caughtError).toBeInstanceOf(ApiError);
    expect((caughtError as ApiError).message).toBe(
      'Your session has expired or your credentials are incorrect. Please sign in again.',
    );
  });

  it('normalizes ProblemDetail without logging out on 400', () => {
    let caughtError: unknown;
    http.post('/api/v1/payments/inquiries', {}).subscribe({
      error: (err: unknown) => {
        caughtError = err;
      },
    });

    const req = httpMock.expectOne('/api/v1/payments/inquiries');
    req.flush(
      { detail: 'meterNumber is required', errorCode: 'VALIDATION_ERROR' },
      { status: 400, statusText: 'Bad Request' },
    );

    expect(logoutSpy).not.toHaveBeenCalled();
    expect(caughtError).toBeInstanceOf(ApiError);
    expect((caughtError as ApiError).message).toBe('meterNumber is required');
    expect((caughtError as ApiError).errorCode).toBe('VALIDATION_ERROR');
  });
});
