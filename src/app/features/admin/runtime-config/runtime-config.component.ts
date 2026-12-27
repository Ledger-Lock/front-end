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
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, ParamMap, Router } from '@angular/router';
import { catchError, finalize, forkJoin, of } from 'rxjs';
import {
  BillerDto,
  FeeConfigView,
  FraudLimitsView,
  PromotionView,
  normalizeHttpError,
} from '../../../core/models';
import { AdminConfigApiService, CatalogApiService, ToastService } from '../../../core/services';
import { ConfirmReasonDialogComponent } from '../../../shared/components/confirm-reason-dialog/confirm-reason-dialog.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import {
  SelectFieldComponent,
  SelectOption,
} from '../../../shared/components/select-field/select-field.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';

type ConfigTab = 'fees' | 'promotions' | 'fraud-limits';

@Component({
  selector: 'll-runtime-config',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    ReactiveFormsModule,
    PageHeaderComponent,
    SelectFieldComponent,
    StatusBadgeComponent,
    EmptyStateComponent,
    IconComponent,
    ConfirmReasonDialogComponent,
  ],
  templateUrl: './runtime-config.component.html',
})
export class RuntimeConfigComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly adminConfigApi = inject(AdminConfigApiService);
  private readonly catalogApi = inject(CatalogApiService, { optional: true });
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly billers = signal<BillerDto[]>([]);
  protected readonly billerOptions = computed<readonly SelectOption[]>(() =>
    this.billers().map((b) => ({ value: b.code, label: b.name, description: b.code })),
  );

  protected readonly activeTab = signal<ConfigTab>('fees');
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly feeConfig = signal<FeeConfigView | null>(null);
  protected readonly promotions = signal<PromotionView[]>([]);
  protected readonly fraudLimits = signal<FraudLimitsView | null>(null);

  protected readonly feesSaving = signal(false);
  protected readonly fraudSaving = signal(false);
  protected readonly promoModalOpen = signal(false);
  protected readonly editingPromoId = signal<string | null>(null);
  protected readonly promoSubmitting = signal(false);
  protected readonly promoError = signal<string | null>(null);
  protected readonly deletingPromo = signal<PromotionView | null>(null);
  protected readonly deleteSubmitting = signal(false);

  protected readonly feeForm = this.fb.nonNullable.group({
    fixedFee: [2.5, [Validators.required, Validators.min(0.01)]],
    agentCommissionRate: [0.4, [Validators.required, Validators.min(0.0001), Validators.max(1)]],
    mobilePercentageRate: [0.015, [Validators.required, Validators.min(0.0001), Validators.max(1)]],
    mobileMinimumFee: [1, [Validators.required, Validators.min(0.01)]],
    internetTierThreshold: [100, [Validators.required, Validators.min(0.01)]],
    internetLowTierFee: [2, [Validators.required, Validators.min(0.01)]],
    internetHighTierFee: [4, [Validators.required, Validators.min(0.01)]],
    reason: ['', [Validators.required, Validators.maxLength(500)]],
  });

  protected readonly fraudForm = this.fb.nonNullable.group({
    singlePaymentMinimum: [5, [Validators.required, Validators.min(0.01)]],
    singlePaymentMaximum: [10000, [Validators.required, Validators.min(0.01)]],
    basicDailyLimit: [5000, [Validators.required, Validators.min(0.01)]],
    verifiedDailyLimit: [30000, [Validators.required, Validators.min(0.01)]],
    maxAttempts: [5, [Validators.required, Validators.min(1)]],
    velocityWindowSeconds: [60, [Validators.required, Validators.min(1)]],
    velocityBlockDurationSeconds: [600, [Validators.required, Validators.min(1)]],
    reason: ['', [Validators.required, Validators.maxLength(500)]],
  });

  protected readonly promoForm = this.fb.nonNullable.group({
    billerCode: ['', [Validators.required, Validators.maxLength(64)]],
    startsAt: ['', [Validators.required]],
    endsAt: ['', [Validators.required]],
    reason: ['', [Validators.required, Validators.maxLength(500)]],
  });

  private readonly agentRateValue = toSignal(
    this.feeForm.controls.agentCommissionRate.valueChanges,
    {
      initialValue: 0.4,
    },
  );
  private readonly mobileRateValue = toSignal(
    this.feeForm.controls.mobilePercentageRate.valueChanges,
    { initialValue: 0.015 },
  );

  protected readonly agentRatePercent = computed(() => {
    const val = Number(this.agentRateValue());
    return Number.isFinite(val) ? `${(val * 100).toFixed(1)}%` : '—';
  });

  protected readonly mobileRatePercent = computed(() => {
    const val = Number(this.mobileRateValue());
    return Number.isFinite(val) ? `${(val * 100).toFixed(2)}%` : '—';
  });

  private loaded = false;

  ngOnInit(): void {
    if (this.catalogApi) {
      this.catalogApi
        .listActiveBillers()
        .pipe(
          takeUntilDestroyed(this.destroyRef),
          catchError(() => of([] as BillerDto[])),
        )
        .subscribe((list) => this.billers.set(list));
    }

    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => this.applyQueryParams(params));
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.promoModalOpen() && !this.promoSubmitting()) {
      this.closePromoModal();
    }
  }

  selectTab(tab: ConfigTab): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tab: tab === 'fees' ? null : tab },
      queryParamsHandling: 'merge',
    });
  }

  saveFeeConfig(): void {
    if (this.feeForm.invalid || this.feesSaving()) {
      return;
    }
    this.feesSaving.set(true);
    const raw = this.feeForm.getRawValue();
    this.adminConfigApi
      .updateFeeConfig({ ...raw, reason: raw.reason.trim() })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.feesSaving.set(false)),
      )
      .subscribe({
        next: (updated) => {
          this.feeConfig.set(updated);
          this.feeForm.controls.reason.setValue('');
          this.toastService.success('Fee rules updated', 'Changes apply immediately.');
        },
        error: (err: unknown) =>
          this.toastService.error('Update failed', normalizeHttpError(err).message),
      });
  }

  saveFraudLimits(): void {
    if (this.fraudForm.invalid || this.fraudSaving()) {
      return;
    }
    this.fraudSaving.set(true);
    const raw = this.fraudForm.getRawValue();
    this.adminConfigApi
      .updateFraudLimits({ ...raw, reason: raw.reason.trim() })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.fraudSaving.set(false)),
      )
      .subscribe({
        next: (updated) => {
          this.fraudLimits.set(updated);
          this.fraudForm.controls.reason.setValue('');
          this.toastService.success('Fraud limits updated', 'Changes apply immediately.');
        },
        error: (err: unknown) =>
          this.toastService.error('Update failed', normalizeHttpError(err).message),
      });
  }

  openCreatePromo(): void {
    this.promoError.set(null);
    this.editingPromoId.set(null);
    this.promoForm.reset({ billerCode: '', startsAt: '', endsAt: '', reason: '' });
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { modal: 'create-promo', promoId: null },
      queryParamsHandling: 'merge',
    });
  }

  openEditPromo(promo: PromotionView): void {
    if (!promo.id) {
      return;
    }
    this.promoError.set(null);
    this.editingPromoId.set(promo.id);
    this.promoForm.reset({
      billerCode: promo.billerCode,
      startsAt: this.toDatetimeLocal(promo.startsAt),
      endsAt: this.toDatetimeLocal(promo.endsAt),
      reason: '',
    });
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { modal: 'edit-promo', promoId: promo.id },
      queryParamsHandling: 'merge',
    });
  }

  closePromoModal(): void {
    if (this.promoSubmitting()) {
      return;
    }
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { modal: null, promoId: null },
      queryParamsHandling: 'merge',
    });
  }

  submitPromo(): void {
    if (this.promoForm.invalid || this.promoSubmitting()) {
      return;
    }
    this.promoSubmitting.set(true);
    this.promoError.set(null);
    const raw = this.promoForm.getRawValue();
    const payload = {
      billerCode: raw.billerCode.trim().toUpperCase(),
      startsAt: this.toIsoUtc(raw.startsAt),
      endsAt: this.toIsoUtc(raw.endsAt),
      reason: raw.reason.trim(),
    };
    const editId = this.editingPromoId();
    const request$ = editId
      ? this.adminConfigApi.updatePromotion(editId, payload)
      : this.adminConfigApi.createPromotion(payload);

    request$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.promoSubmitting.set(false)),
      )
      .subscribe({
        next: () => {
          this.toastService.success(
            editId ? 'Promotion updated' : 'Promotion created',
            `${payload.billerCode} promotion saved.`,
          );
          this.promoSubmitting.set(false);
          this.closePromoModal();
          this.loadAll();
        },
        error: (err: unknown) => this.promoError.set(normalizeHttpError(err).message),
      });
  }

  requestDeletePromo(promo: PromotionView): void {
    if (!promo.id) {
      return;
    }
    this.deletingPromo.set(promo);
  }

  cancelDeletePromo(): void {
    if (!this.deleteSubmitting()) {
      this.deletingPromo.set(null);
    }
  }

  confirmDeletePromo(reason: string): void {
    const target = this.deletingPromo();
    if (!target?.id || this.deleteSubmitting()) {
      return;
    }
    this.deleteSubmitting.set(true);
    this.adminConfigApi
      .deletePromotion(target.id, reason)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.deleteSubmitting.set(false)),
      )
      .subscribe({
        next: () => {
          this.toastService.success('Promotion deleted', `${target.billerCode} promotion removed.`);
          this.deleteSubmitting.set(false);
          this.deletingPromo.set(null);
          this.loadAll();
        },
        error: (err: unknown) =>
          this.toastService.error('Delete failed', normalizeHttpError(err).message),
      });
  }

  protected loadAll(): void {
    this.loading.set(true);
    this.error.set(null);
    forkJoin({
      fees: this.adminConfigApi.getFeeConfig(),
      promotions: this.adminConfigApi.listPromotions(),
      fraudLimits: this.adminConfigApi.getFraudLimits(),
    })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: ({ fees, promotions, fraudLimits }) => {
          this.feeConfig.set(fees);
          this.promotions.set(promotions);
          this.fraudLimits.set(fraudLimits);
          this.feeForm.patchValue({
            fixedFee: fees.fixedFee,
            agentCommissionRate: fees.agentCommissionRate,
            mobilePercentageRate: fees.mobilePercentageRate,
            mobileMinimumFee: fees.mobileMinimumFee,
            internetTierThreshold: fees.internetTierThreshold,
            internetLowTierFee: fees.internetLowTierFee,
            internetHighTierFee: fees.internetHighTierFee,
          });
          this.fraudForm.patchValue({
            singlePaymentMinimum: fraudLimits.singlePaymentMinimum,
            singlePaymentMaximum: fraudLimits.singlePaymentMaximum,
            basicDailyLimit: fraudLimits.basicDailyLimit,
            verifiedDailyLimit: fraudLimits.verifiedDailyLimit,
            maxAttempts: fraudLimits.maxAttempts,
            velocityWindowSeconds: fraudLimits.velocityWindowSeconds,
            velocityBlockDurationSeconds: fraudLimits.velocityBlockDurationSeconds,
          });
        },
        error: (err: unknown) => this.error.set(normalizeHttpError(err).message),
      });
  }

  private applyQueryParams(params: ParamMap): void {
    const tabParam = params.get('tab');
    const tab: ConfigTab =
      tabParam === 'promotions' || tabParam === 'fraud-limits' ? tabParam : 'fees';
    this.activeTab.set(tab);

    const modal = params.get('modal');
    const promoId = params.get('promoId');
    this.promoModalOpen.set(modal === 'create-promo' || (modal === 'edit-promo' && !!promoId));
    if (modal === 'edit-promo' && promoId) {
      this.editingPromoId.set(promoId);
    } else if (modal === 'create-promo') {
      this.editingPromoId.set(null);
    }

    if (!this.loaded) {
      this.loaded = true;
      this.loadAll();
    }
  }

  private toDatetimeLocal(iso: string): string {
    const trimmed = iso.trim();
    if (!trimmed) {
      return '';
    }
    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) {
      return trimmed.slice(0, 16);
    }
    return parsed.toISOString().slice(0, 16);
  }

  private toIsoUtc(value: string): string {
    const trimmed = value.trim();
    if (!trimmed) {
      return '';
    }
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)) {
      return `${trimmed}:00Z`;
    }
    const parsed = new Date(trimmed);
    return Number.isNaN(parsed.getTime()) ? trimmed : parsed.toISOString();
  }
}
