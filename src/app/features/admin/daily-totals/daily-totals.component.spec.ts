import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { BehaviorSubject, of, throwError } from 'rxjs';
import { DailyTotalsResponse } from '@ledger-lock/core/models';
import { AdminConfigApiService } from '@ledger-lock/core/services';
import { DailyTotalsComponent } from './daily-totals.component';

describe('DailyTotalsComponent', () => {
  const response: DailyTotalsResponse = {
    date: '2026-12-18',
    totalPaymentsCount: 3,
    completedPaymentsCount: 2,
    failedPaymentsCount: 1,
    totalPaymentVolume: 250,
    totalFeesEarned: 5,
    totalAgentCommissionsPaid: 1,
    billers: [
      {
        billerCode: 'ELECTROCO',
        totalCount: 3,
        completedCount: 2,
        failedCount: 1,
        totalVolume: 250,
        totalFeesEarned: 5,
        totalAgentCommissionsPaid: 1,
      },
    ],
  };

  it('loads, applies date, resets to today, and retries', () => {
    const queryParams$ = new BehaviorSubject(convertToParamMap({ date: '2026-12-18' }));
    const apiSpy = { getDailyTotals: vi.fn().mockReturnValue(of(response)) };

    TestBed.configureTestingModule({
      imports: [DailyTotalsComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { queryParamMap: queryParams$.asObservable() } },
        { provide: AdminConfigApiService, useValue: apiSpy },
      ],
    });

    const router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockImplementation((_cmds, extras) => {
      const next = extras?.queryParams?.['date']
        ? { date: String(extras.queryParams['date']) }
        : {};
      queryParams$.next(convertToParamMap(next));
      return Promise.resolve(true);
    });

    const fixture = TestBed.createComponent(DailyTotalsComponent);
    fixture.detectChanges();

    expect(apiSpy.getDailyTotals).toHaveBeenCalledWith('2026-12-18');
    expect(fixture.nativeElement.textContent).toContain('ELECTROCO');

    fixture.componentInstance['dateForm'].controls.date.setValue('2026-12-19');
    fixture.componentInstance['applyDate']();
    expect(apiSpy.getDailyTotals).toHaveBeenCalledWith('2026-12-19');

    fixture.componentInstance['resetToToday']();
    expect(apiSpy.getDailyTotals).toHaveBeenCalledWith(undefined);

    fixture.componentInstance['retry']();
    expect(apiSpy.getDailyTotals).toHaveBeenCalledTimes(4);
  });

  it('shows error banner when loading fails', () => {
    const queryParams$ = new BehaviorSubject(convertToParamMap({}));
    const apiSpy = {
      getDailyTotals: vi.fn().mockReturnValue(throwError(() => new Error('Server unavailable'))),
    };

    TestBed.configureTestingModule({
      imports: [DailyTotalsComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { queryParamMap: queryParams$.asObservable() } },
        { provide: AdminConfigApiService, useValue: apiSpy },
      ],
    });

    const fixture = TestBed.createComponent(DailyTotalsComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Unable to load daily totals');
  });
});
