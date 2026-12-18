import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { LoadingBarService } from '../services/loading-bar.service';
import { loadingBarInterceptor } from './loading-bar.interceptor';

describe('loadingBarInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let loadingBar: LoadingBarService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([loadingBarInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    loadingBar = TestBed.inject(LoadingBarService);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('tracks concurrent HTTP requests and stops when all complete or error', () => {
    expect(loadingBar.isLoading()).toBe(false);

    http.get('/api/v1/wallets/me').subscribe();
    http.get('/api/v1/catalog/billers').subscribe({
      error: () => {
        /* expected error in test */
      },
    });
    expect(loadingBar.isLoading()).toBe(true);

    const req1 = httpMock.expectOne('/api/v1/wallets/me');
    const req2 = httpMock.expectOne('/api/v1/catalog/billers');

    req1.flush({});
    expect(loadingBar.isLoading()).toBe(true);

    req2.flush({ message: 'fail' }, { status: 500, statusText: 'Server Error' });
    expect(loadingBar.isLoading()).toBe(false);
  });

  it('clamps active requests at zero if endRequest is called extra times', () => {
    loadingBar.endRequest();
    expect(loadingBar.isLoading()).toBe(false);
  });
});
