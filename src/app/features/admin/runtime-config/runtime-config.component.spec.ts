import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { BehaviorSubject, of, throwError } from 'rxjs';
import { PromotionView } from '@ledger-lock/core/models';
import { AdminConfigApiService, CatalogApiService, ToastService } from '@ledger-lock/core/services';
import { RuntimeConfigComponent } from './runtime-config.component';

describe('RuntimeConfigComponent', () => {
  const fees = {
    fixedFee: 2.5,
    agentCommissionRate: 0.4,
    mobilePercentageRate: 0.015,
    mobileMinimumFee: 1,
    internetTierThreshold: 100,
    internetLowTierFee: 2,
    internetHighTierFee: 4,
    updatedAt: null,
  };
  const fraudLimits = {
    singlePaymentMinimum: 5,
    singlePaymentMaximum: 10000,
    basicDailyLimit: 5000,
    verifiedDailyLimit: 30000,
    maxAttempts: 5,
    velocityWindowSeconds: 60,
    velocityBlockDurationSeconds: 600,
    accountingZone: 'Africa/Cairo',
    updatedAt: null,
  };
  const promo: PromotionView = {
    id: 'promo-1',
    billerCode: 'ELECTROCO',
    startsAt: '2026-12-18T00:00:00Z',
    endsAt: '2026-12-19T00:00:00Z',
    source: 'DATABASE',
  };

  function setup(initialParams: Record<string, string> = {}) {
    const queryParams$ = new BehaviorSubject(convertToParamMap(initialParams));
    const apiSpy = {
      getFeeConfig: vi.fn().mockReturnValue(of(fees)),
      listPromotions: vi.fn().mockReturnValue(of([promo])),
      getFraudLimits: vi.fn().mockReturnValue(of(fraudLimits)),
      updateFeeConfig: vi.fn().mockReturnValue(of({ ...fees, fixedFee: 3.5 })),
      updateFraudLimits: vi.fn().mockReturnValue(of({ ...fraudLimits, basicDailyLimit: 6000 })),
      createPromotion: vi.fn().mockReturnValue(of(promo)),
      updatePromotion: vi.fn().mockReturnValue(of(promo)),
      deletePromotion: vi.fn().mockReturnValue(of(void 0)),
    };
    const toastSpy = { success: vi.fn(), error: vi.fn() };

    TestBed.configureTestingModule({
      imports: [RuntimeConfigComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { queryParamMap: queryParams$.asObservable() } },
        { provide: AdminConfigApiService, useValue: apiSpy },
        {
          provide: CatalogApiService,
          useValue: {
            listActiveBillers: vi.fn().mockReturnValue(
              of([
                {
                  id: 'b-1',
                  code: 'ELECTROCO',
                  name: 'ElectroCo',
                  protocol: 'REST_JSON',
                  active: true,
                  services: [],
                },
              ]),
            ),
          },
        },
        { provide: ToastService, useValue: toastSpy },
      ],
    });

    const router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockImplementation((_cmds, extras) => {
      const merged: Record<string, string> = { ...initialParams };
      for (const [k, v] of Object.entries(extras?.queryParams ?? {})) {
        if (v === null || v === undefined) {
          delete merged[k];
        } else {
          merged[k] = String(v);
        }
      }
      queryParams$.next(convertToParamMap(merged));
      return Promise.resolve(true);
    });

    const fixture = TestBed.createComponent(RuntimeConfigComponent);
    fixture.detectChanges();
    return { fixture, apiSpy, toastSpy };
  }

  it('loads config, updates fees and fraud limits, and switches tabs', () => {
    const { fixture, apiSpy, toastSpy } = setup();

    fixture.componentInstance['feeForm'].controls.reason.setValue('Update fee');
    fixture.componentInstance['saveFeeConfig']();
    expect(apiSpy.updateFeeConfig).toHaveBeenCalled();
    expect(toastSpy.success).toHaveBeenCalled();

    fixture.componentInstance['selectTab']('fraud-limits');
    fixture.detectChanges();
    fixture.componentInstance['fraudForm'].controls.reason.setValue('Update limits');
    fixture.componentInstance['saveFraudLimits']();
    expect(apiSpy.updateFraudLimits).toHaveBeenCalled();
  });

  it('creates, edits, and deletes promotions via modal and confirm dialog', () => {
    const { fixture, apiSpy, toastSpy } = setup({ tab: 'promotions' });

    fixture.componentInstance['openCreatePromo']();
    fixture.detectChanges();
    fixture.componentInstance['promoForm'].setValue({
      billerCode: 'aquaco',
      startsAt: '2026-12-18T00:00:00Z',
      endsAt: '2026-12-19T00:00:00Z',
      reason: 'Holiday promo',
    });
    fixture.componentInstance['submitPromo']();
    expect(apiSpy.createPromotion).toHaveBeenCalled();

    fixture.componentInstance['openEditPromo'](promo);
    fixture.detectChanges();
    fixture.componentInstance['promoForm'].controls.reason.setValue('Extend promo');
    fixture.componentInstance['submitPromo']();
    expect(apiSpy.updatePromotion).toHaveBeenCalledWith('promo-1', expect.any(Object));

    fixture.componentInstance['onEscape']();
    fixture.componentInstance['requestDeletePromo'](promo);
    fixture.componentInstance['confirmDeletePromo']('Promo ended');
    expect(apiSpy.deletePromotion).toHaveBeenCalledWith('promo-1', 'Promo ended');
    expect(toastSpy.success).toHaveBeenCalled();
  });

  it('surfaces error banner when initial load fails', () => {
    const queryParams$ = new BehaviorSubject(convertToParamMap({}));
    const apiSpy = {
      getFeeConfig: vi.fn().mockReturnValue(throwError(() => new Error('Network error'))),
      listPromotions: vi.fn().mockReturnValue(of([])),
      getFraudLimits: vi.fn().mockReturnValue(of(fraudLimits)),
    };

    TestBed.configureTestingModule({
      imports: [RuntimeConfigComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { queryParamMap: queryParams$.asObservable() } },
        { provide: AdminConfigApiService, useValue: apiSpy },
        { provide: ToastService, useValue: { success: vi.fn(), error: vi.fn() } },
      ],
    });

    const fixture = TestBed.createComponent(RuntimeConfigComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Unable to load runtime configuration');
  });

  it('displays live percentage hints for decimal fee rates', () => {
    const { fixture } = setup();
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('40.0%');
    expect(text).toContain('1.50%');
  });
});
