import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';
import { DailyTotalsResponse } from '../../../core/models';
import { AdminConfigApiService } from '../../../core/services';
import { DailyTotalsComponent } from './daily-totals.component';

describe('DailyTotalsComponent', () => {
  it('loads and renders daily totals from query params', () => {
    const queryParams$ = new BehaviorSubject(convertToParamMap({ date: '2026-12-18' }));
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

    const apiSpy = { getDailyTotals: vi.fn().mockReturnValue(of(response)) };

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

    expect(apiSpy.getDailyTotals).toHaveBeenCalledWith('2026-12-18');
    expect(fixture.nativeElement.textContent).toContain('ELECTROCO');
    expect(fixture.nativeElement.textContent).toContain('250.00');
  });
});
