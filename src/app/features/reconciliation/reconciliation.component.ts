import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  HostListener,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, ParamMap, Router, RouterLink } from '@angular/router';
import { catchError, finalize, of } from 'rxjs';
import { BillerDto, ReconciliationReportView, normalizeHttpError } from '../../core/models';
import { CatalogApiService, ReconciliationApiService, ToastService } from '../../core/services';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import {
  SelectFieldComponent,
  SelectOption,
} from '../../shared/components/select-field/select-field.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';
import { EgpCurrencyPipe } from '../../shared/pipes/egp-currency.pipe';

@Component({
  selector: 'll-reconciliation',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    ReactiveFormsModule,
    RouterLink,
    PageHeaderComponent,
    SelectFieldComponent,
    StatusBadgeComponent,
    EmptyStateComponent,
    IconComponent,
    EgpCurrencyPipe,
  ],
  templateUrl: './reconciliation.component.html',
})
export class ReconciliationComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly catalogApi = inject(CatalogApiService);
  private readonly reconciliationApi = inject(ReconciliationApiService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly billers = signal<BillerDto[]>([]);
  protected readonly reports = signal<ReconciliationReportView[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly billerFilter = signal('');
  protected readonly dateFilter = signal('');
  protected readonly selectedReportId = signal('');
  protected readonly discrepancyQuery = signal('');
  protected readonly discrepancyTypeFilter = signal('');
  protected readonly isUploadModalOpen = signal(false);

  protected readonly discrepancyTypeOptions: readonly SelectOption[] = [
    { value: '', label: 'All types' },
    { value: 'AMOUNT_MISMATCH', label: 'Amount Mismatch' },
    { value: 'STATUS_MISMATCH', label: 'Status Mismatch' },
    { value: 'MISSING_IN_LEDGERLOCK', label: 'Missing in Ledger Lock' },
    { value: 'MISSING_IN_BILLER_FILE', label: 'Missing in Biller File' },
  ];

  protected readonly filteredDiscrepancies = computed(() => {
    const active = this.selectedReport();
    if (!active) {
      return [];
    }
    const q = this.discrepancyQuery().trim().toLowerCase();
    const t = this.discrepancyTypeFilter();
    return active.discrepancies.filter((d) => {
      if (t && d.type !== t) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        d.paymentReference.toLowerCase().includes(q) ||
        d.detail.toLowerCase().includes(q) ||
        d.type.toLowerCase().includes(q)
      );
    });
  });

  protected readonly uploading = signal(false);
  protected readonly uploadError = signal<string | null>(null);
  protected readonly selectedFileName = signal<string | null>(null);

  protected readonly billerFilterOptions = computed<readonly SelectOption[]>(() => [
    { value: '', label: 'All billers' },
    ...this.billers().map((b) => ({ value: b.code, label: b.name, description: b.code })),
  ]);

  protected readonly billerSelectOptions = computed<readonly SelectOption[]>(() =>
    this.billers().map((b) => ({ value: b.code, label: b.name, description: b.code })),
  );

  protected readonly selectedReport = computed(() => {
    const list = this.reports();
    if (list.length === 0) {
      return null;
    }
    const id = this.selectedReportId();
    return list.find((r) => r.id === id) ?? list[0];
  });

  protected readonly uploadForm = this.fb.nonNullable.group({
    billerCode: ['', [Validators.required]],
    settlementDate: ['', [Validators.required]],
    csvContent: ['', [Validators.required]],
  });

  private lastFilterKey: string | null = null;

  ngOnInit(): void {
    this.catalogApi
      .listActiveBillers()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        catchError(() => of([] as BillerDto[])),
      )
      .subscribe((list) => this.billers.set(list));

    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => this.applyQueryParams(params));
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.isUploadModalOpen() && !this.uploading()) {
      this.closeUploadModal();
    }
  }

  loadReports(): void {
    this.loading.set(true);
    this.error.set(null);

    this.reconciliationApi
      .listReports({
        billerCode: this.billerFilter() || undefined,
        settlementDate: this.dateFilter() || undefined,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (list) => this.reports.set(list),
        error: (err: unknown) => this.error.set(normalizeHttpError(err).message),
      });
  }

  onBillerFilterChange(billerCode: string): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { biller: billerCode || null },
      queryParamsHandling: 'merge',
    });
  }

  onDateFilterChange(event: Event): void {
    const val = (event.target as HTMLInputElement).value;
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { date: val || null },
      queryParamsHandling: 'merge',
    });
  }

  clearFilters(): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { biller: null, date: null },
      queryParamsHandling: 'merge',
    });
  }

  onCsvFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) {
      return;
    }
    this.selectedFileName.set(file.name);
    if (typeof file.text === 'function') {
      void file.text().then((content) => {
        this.uploadForm.controls.csvContent.setValue(content);
      });
    }
  }

  onDiscrepancyQueryInput(event: Event): void {
    this.discrepancyQuery.set((event.target as HTMLInputElement).value);
  }

  onDiscrepancyTypeChange(value: string): void {
    this.discrepancyTypeFilter.set(value);
  }

  selectReport(id: string): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { reportId: id },
      queryParamsHandling: 'merge',
    });
  }

  openUploadModal(): void {
    this.uploadError.set(null);
    this.selectedFileName.set(null);
    if (!this.uploadForm.controls.settlementDate.value) {
      const todayIso = new Date().toISOString().slice(0, 10);
      this.uploadForm.controls.settlementDate.setValue(todayIso);
    }
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { modal: 'upload' },
      queryParamsHandling: 'merge',
    });
  }

  closeUploadModal(): void {
    if (this.uploading()) {
      return;
    }
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { modal: null },
      queryParamsHandling: 'merge',
    });
  }

  submitUpload(): void {
    if (this.uploadForm.invalid || this.uploading()) {
      return;
    }

    this.uploading.set(true);
    this.uploadError.set(null);

    const { billerCode, settlementDate, csvContent } = this.uploadForm.getRawValue();

    this.reconciliationApi
      .uploadSettlementCsv(billerCode, settlementDate, csvContent)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.uploading.set(false)),
      )
      .subscribe({
        next: (created) => {
          this.toastService.success(
            'Reconciliation complete',
            `${created.matchedCount}/${created.totalBillerRecords} records matched.`,
          );
          this.uploadForm.reset({ billerCode: '', settlementDate: '', csvContent: '' });
          this.uploading.set(false);
          void this.router.navigate([], {
            relativeTo: this.route,
            queryParams: { modal: null, reportId: created.id },
            queryParamsHandling: 'merge',
          });
          this.loadReports();
        },
        error: (err: unknown) => this.uploadError.set(normalizeHttpError(err).message),
      });
  }

  private applyQueryParams(params: ParamMap): void {
    this.isUploadModalOpen.set(params.get('modal') === 'upload');
    this.selectedReportId.set(params.get('reportId') ?? '');

    const nextBiller = params.get('biller') ?? '';
    const nextDate = params.get('date') ?? '';
    this.billerFilter.set(nextBiller);
    this.dateFilter.set(nextDate);

    const key = `${nextBiller}|${nextDate}`;
    if (key !== this.lastFilterKey) {
      this.lastFilterKey = key;
      this.loadReports();
    }
  }
}
