import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';
import { AdminConfigApiService, ToastService } from '../../../core/services';
import { RuntimeConfigComponent } from './runtime-config.component';

describe('RuntimeConfigComponent', () => {
  it('loads fee rules, promotions, and fraud limits and saves fee update', () => {
    const queryParams$ = new BehaviorSubject(convertToParamMap({}));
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
    const apiSpy = {
      getFeeConfig: vi.fn().mockReturnValue(of(fees)),
      listPromotions: vi.fn().mockReturnValue(of([])),
      getFraudLimits: vi.fn().mockReturnValue(of(fraudLimits)),
      updateFeeConfig: vi.fn().mockReturnValue(of({ ...fees, fixedFee: 3.5 })),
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

    expect(apiSpy.getFeeConfig).toHaveBeenCalled();
    expect(apiSpy.listPromotions).toHaveBeenCalled();
    expect(apiSpy.getFraudLimits).toHaveBeenCalled();

    fixture.componentInstance['feeForm'].controls.reason.setValue('Update fee');
    fixture.componentInstance['saveFeeConfig']();
    expect(apiSpy.updateFeeConfig).toHaveBeenCalled();
  });
});
