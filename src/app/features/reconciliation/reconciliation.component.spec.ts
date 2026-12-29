import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { BehaviorSubject, Subject, of, throwError } from 'rxjs';
import { ApiError, BillerDto, ReconciliationReportView } from '@ledger-lock/core/models';
import {
  CatalogApiService,
  ReconciliationApiService,
  ToastService,
} from '@ledger-lock/core/services';
import { ReconciliationComponent } from './reconciliation.component';

function buildBillers(): BillerDto[] {
  return [
    {
      id: 'b-1',
      code: 'ELECTRO_CAIRO',
      name: 'ElectroCo',
      protocol: 'REST_JSON',
      active: true,
      services: [],
    },
  ];
}

function buildReport(overrides: Partial<ReconciliationReportView> = {}): ReconciliationReportView {
  return {
    id: 'rep-1',
    billerId: 'b-1',
    billerCode: 'ELECTRO_CAIRO',
    settlementDate: '2026-12-18',
    totalBillerRecords: 12,
    matchedCount: 11,
    discrepancyCount: 1,
    discrepancies: [
      {
        paymentReference: 'PAY-999',
        type: 'AMOUNT_MISMATCH',
        ledgerLockAmount: 200,
        billerAmount: 195,
        ledgerLockStatus: 'COMPLETED',
        billerStatus: 'SETTLED',
        detail: '5.00 EGP variance in settlement CSV',
      },
    ],
    createdAt: '2026-12-18T02:00:00Z',
    ...overrides,
  };
}

describe('ReconciliationComponent', () => {
  function setup(
    options: {
      initialParams?: Record<string, string>;
      listReports?: (
        ...args: Parameters<ReconciliationApiService['listReports']>
      ) => ReturnType<ReconciliationApiService['listReports']>;
      uploadSettlementCsv?: (
        ...args: Parameters<ReconciliationApiService['uploadSettlementCsv']>
      ) => ReturnType<ReconciliationApiService['uploadSettlementCsv']>;
    } = {},
  ) {
    const queryParamSubject = new BehaviorSubject(convertToParamMap(options.initialParams ?? {}));
    const listBillersSpy = vi.fn(() => of(buildBillers()));
    const listReportsSpy = vi.fn(options.listReports ?? (() => of([buildReport()])));
    const uploadSpy = vi.fn(
      options.uploadSettlementCsv ??
        (() => of(buildReport({ id: 'rep-2', discrepancyCount: 0, discrepancies: [] }))),
    );
    const toastSpy = {
      success: vi.fn(),
      error: vi.fn(),
      info: vi.fn(),
    };

    TestBed.configureTestingModule({
      imports: [ReconciliationComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            queryParamMap: queryParamSubject.asObservable(),
            snapshot: { queryParamMap: queryParamSubject.value },
          },
        },
        {
          provide: CatalogApiService,
          useValue: { listActiveBillers: listBillersSpy },
        },
        {
          provide: ReconciliationApiService,
          useValue: {
            listReports: listReportsSpy,
            uploadSettlementCsv: uploadSpy,
          },
        },
        {
          provide: ToastService,
          useValue: toastSpy,
        },
      ],
    });

    const router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockImplementation((_commands, extras) => {
      if (extras?.queryParams) {
        const current = queryParamSubject.value.keys.reduce<Record<string, string>>((acc, key) => {
          const val = queryParamSubject.value.get(key);
          if (val !== null) {
            acc[key] = val;
          }
          return acc;
        }, {});
        for (const [k, v] of Object.entries(extras.queryParams)) {
          if (v === null || v === undefined || v === '') {
            delete current[k];
          } else {
            current[k] = String(v);
          }
        }
        queryParamSubject.next(convertToParamMap(current));
      }
      return Promise.resolve(true);
    });

    const fixture = TestBed.createComponent(ReconciliationComponent);
    fixture.detectChanges();

    return { fixture, listReportsSpy, uploadSpy, toastSpy };
  }

  it('loads reports and displays discrepancies with payment lookup links', () => {
    const { fixture, listReportsSpy } = setup();
    expect(listReportsSpy).toHaveBeenCalledTimes(1);
    expect(fixture.nativeElement.textContent).toContain('PAY-999');
    expect(fixture.nativeElement.textContent).toContain('AMOUNT MISMATCH');

    const lookupLink = fixture.nativeElement.querySelector(
      'a[href*="/payments/lookup"]',
    ) as HTMLAnchorElement;
    expect(lookupLink).toBeTruthy();
  });

  it('shows error banner and retries when listReports fails', () => {
    let shouldFail = true;
    const { fixture, listReportsSpy } = setup({
      listReports: () =>
        shouldFail ? throwError(() => new ApiError(503, 'Reports offline')) : of([buildReport()]),
    });

    expect(fixture.nativeElement.textContent).toContain('Reports offline');
    shouldFail = false;

    const retryBtn = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('Retry'));
    retryBtn?.click();
    fixture.detectChanges();

    expect(listReportsSpy).toHaveBeenCalledTimes(2);
    expect(fixture.nativeElement.textContent).toContain('PAY-999');
  });

  it('uploads settlement CSV via ?modal=upload dialog and refreshes reports', () => {
    const uploadSubject = new Subject<ReconciliationReportView>();
    const { fixture, listReportsSpy, uploadSpy, toastSpy } = setup({
      initialParams: { modal: 'upload' },
      uploadSettlementCsv: () => uploadSubject.asObservable(),
    });

    const dialog = fixture.nativeElement.querySelector('dialog') as HTMLElement;
    expect(dialog).toBeTruthy();

    const billerTrigger = dialog.querySelector(
      'button[aria-label="Select biller"]',
    ) as HTMLButtonElement;
    billerTrigger.click();
    fixture.detectChanges();
    const electroOption = Array.from(
      dialog.querySelectorAll('button[role="menuitemradio"]') as NodeListOf<HTMLButtonElement>,
    ).find((o) => o.textContent?.includes('ElectroCo'));
    electroOption?.click();
    fixture.detectChanges();

    const dateInput = dialog.querySelector(
      'input[formControlName="settlementDate"]',
    ) as HTMLInputElement;
    dateInput.value = '2026-12-18';
    dateInput.dispatchEvent(new Event('input'));

    const csvInput = dialog.querySelector(
      'textarea[formControlName="csvContent"]',
    ) as HTMLTextAreaElement;
    csvInput.value = 'paymentReference,amount,status\nPAY-1,100.00,COMPLETED';
    csvInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const submitBtn = dialog.querySelector('button[type="submit"]') as HTMLButtonElement;
    submitBtn.click();
    fixture.detectChanges();

    expect(submitBtn.disabled).toBe(true);
    expect(uploadSpy).toHaveBeenCalledWith(
      'ELECTRO_CAIRO',
      '2026-12-18',
      'paymentReference,amount,status\nPAY-1,100.00,COMPLETED',
    );

    uploadSubject.next(buildReport({ id: 'rep-2', discrepancyCount: 0, discrepancies: [] }));
    uploadSubject.complete();
    fixture.detectChanges();

    expect(toastSpy.success).toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('dialog')).toBeNull();
    expect(listReportsSpy).toHaveBeenCalledTimes(2);
  });

  it('clears active filters when Clear filters is clicked', () => {
    const { fixture, listReportsSpy } = setup({
      initialParams: { biller: 'ELECTRO_CAIRO', date: '2026-12-18' },
    });

    const clearBtn = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('Clear filters'));
    expect(clearBtn).toBeTruthy();

    clearBtn?.click();
    fixture.detectChanges();

    expect(listReportsSpy).toHaveBeenLastCalledWith({
      billerCode: undefined,
      settlementDate: undefined,
    });
  });

  it('filters report discrepancies by query and type and reads uploaded CSV file', async () => {
    const { fixture } = setup({ initialParams: { modal: 'upload' } });

    const fakeFile = {
      name: 'settlement.csv',
      text: () => Promise.resolve('paymentReference,amount,status\nPAY-1,100.00,COMPLETED'),
    } as unknown as File;
    fixture.componentInstance['onCsvFileSelected']({
      target: { files: [fakeFile] },
    } as unknown as Event);
    await Promise.resolve();
    expect(fixture.componentInstance['uploadForm'].controls.csvContent.value).toContain('PAY-1');

    fixture.componentInstance['closeUploadModal']();
    fixture.detectChanges();

    const searchInput = fixture.nativeElement.querySelector(
      'input[aria-label="Search discrepancies"]',
    ) as HTMLInputElement;
    searchInput.value = 'PAY-999';
    searchInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('PAY-999');

    fixture.componentInstance['onDiscrepancyTypeChange']('MISSING_IN_LEDGERLOCK');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No discrepancies match');
  });
});
