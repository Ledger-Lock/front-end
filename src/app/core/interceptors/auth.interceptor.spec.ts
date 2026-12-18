import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '../services/auth.service';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: {
            accessToken: () => 'test-jwt-token',
          },
        },
      ],
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('attaches Bearer token to protected /api/v1/ requests', () => {
    http.get('/api/v1/wallets/me').subscribe();
    const req = httpMock.expectOne('/api/v1/wallets/me');
    expect(req.request.headers.get('Authorization')).toBe('Bearer test-jwt-token');
    req.flush({});
  });

  it('does not attach Bearer token to /api/v1/auth/login or /register', () => {
    http.post('/api/v1/auth/login', {}).subscribe();
    const loginReq = httpMock.expectOne('/api/v1/auth/login');
    expect(loginReq.request.headers.has('Authorization')).toBe(false);
    loginReq.flush({});

    http.post('/api/v1/auth/register', {}).subscribe();
    const regReq = httpMock.expectOne('/api/v1/auth/register');
    expect(regReq.request.headers.has('Authorization')).toBe(false);
    regReq.flush({});
  });
});
