import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, ParamMap, Router } from '@angular/router';
import { finalize } from 'rxjs';
import {
  BillerDto,
  FieldDto,
  PaymentInquiryResponse,
  ServiceCategory,
  ServiceDto,
  normalizeHttpError,
} from '../../../core/models';
import {
  AuthService,
  CatalogApiService,
  IdempotencyService,
  PaymentApiService,
  ToastService,
} from '../../../core/services';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import {
  SelectFieldComponent,
  SelectOption,
} from '../../../shared/components/select-field/select-field.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { EgpCurrencyPipe } from '../../../shared/pipes/egp-currency.pipe';

const CATEGORY_LABELS: Record<ServiceCategory, string> = {
  ELECTRICITY: 'Electricity',
  WATER: 'Water',
  MOBILE_TOPUP: 'Mobile Top-Up',
  INTERNET: 'Internet',
};

@Component({
  selector: 'll-pay-bill',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    PageHeaderComponent,
    SelectFieldComponent,
    StatusBadgeComponent,
    EmptyStateComponent,
    IconComponent,
    EgpCurrencyPipe,
  ],
  templateUrl: './pay-bill.component.html',
})
export class PayBillComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly catalogApi = inject(CatalogApiService);
  private readonly paymentApi = inject(PaymentApiService);
  private readonly idempotency = inject(IdempotencyService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly authService = inject(AuthService);

  protected readonly isAgent = computed(() => this.authService.userRole() === 'AGENT');

  protected readonly billers = signal<BillerDto[]>([]);
  protected readonly catalogLoading = signal(true);
  protected readonly catalogError = signal<string | null>(null);

  protected readonly selectedBillerCode = signal('');
  protected readonly selectedServiceCode = signal('');
  protected readonly selectedCategory = signal<ServiceCategory>('ELECTRICITY');
  protected readonly categoryLabel = computed(() => CATEGORY_LABELS[this.selectedCategory()]);

  protected readonly selectedBiller = computed(
    () => this.billers().find((b) => b.code === this.selectedBillerCode()) ?? null,
  );

  protected readonly activeServices = computed<readonly ServiceDto[]>(() => {
    const biller = this.selectedBiller();
    return biller ? biller.services.filter((s) => s.active !== false) : [];
  });

  protected readonly selectedService = computed(
    () => this.activeServices().find((s) => s.code === this.selectedServiceCode()) ?? null,
  );

  protected readonly billerOptions = computed<readonly SelectOption[]>(() =>
    this.billers().map((b) => ({ value: b.code, label: b.name, description: b.code })),
  );

  protected readonly serviceOptions = computed<readonly SelectOption[]>(() =>
    this.activeServices().map((s) => ({ value: s.code, label: s.name, description: s.code })),
  );

  protected readonly dynamicForm = signal<FormGroup>(new FormGroup({}));
  protected readonly inquiring = signal(false);
  protected readonly inquiryError = signal<string | null>(null);
  protected readonly quote = signal<PaymentInquiryResponse | null>(null);

  protected readonly idempotencyKey = signal(this.idempotency.generateKey('pay'));
  protected readonly agentPayerUserId = signal('');
  protected readonly paying = signal(false);
  protected readonly payError = signal<string | null>(null);

  private queryBillerParam = '';
  private queryServiceParam = '';

  ngOnInit(): void {
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => this.syncFromQueryParams(params));

    this.loadCatalog();
  }

  loadCatalog(): void {
    this.catalogLoading.set(true);
    this.catalogError.set(null);

    this.catalogApi
      .listActiveBillers()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.catalogLoading.set(false)),
      )
      .subscribe({
        next: (list) => {
          const active = list.filter((b) => b.active);
          this.billers.set(active);
          this.applySelection(this.queryBillerParam, this.queryServiceParam);
        },
        error: (err: unknown) => this.catalogError.set(normalizeHttpError(err).message),
      });
  }

  onBillerChange(billerCode: string): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { biller: billerCode || null, service: null },
      queryParamsHandling: 'merge',
    });
  }

  onServiceChange(serviceCode: string): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { service: serviceCode || null },
      queryParamsHandling: 'merge',
    });
  }

  onAgentPayerChange(event: Event): void {
    this.agentPayerUserId.set((event.target as HTMLInputElement).value);
  }

  isFieldInvalid(name: string): boolean {
    const ctrl = this.dynamicForm().get(name);
    return Boolean(ctrl?.touched && ctrl.invalid);
  }

  inquire(): void {
    const form = this.dynamicForm();
    if (form.invalid || this.inquiring() || this.authService.isBlocked()) {
      return;
    }

    const billerCode = this.selectedBillerCode();
    const serviceCode = this.selectedServiceCode();
    if (!billerCode || !serviceCode) {
      return;
    }

    this.inquiring.set(true);
    this.inquiryError.set(null);

    this.paymentApi
      .inquire(
        {
          billerCode,
          serviceCode,
          fields: form.getRawValue() as Record<string, string>,
        },
        this.isAgent(),
      )
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.inquiring.set(false)),
      )
      .subscribe({
        next: (response) => {
          this.quote.set(response);
          this.idempotencyKey.set(this.idempotency.generateKey('pay'));
          this.payError.set(null);
        },
        error: (err: unknown) => this.inquiryError.set(normalizeHttpError(err).message),
      });
  }

  executePayment(): void {
    const q = this.quote();
    if (!q || this.paying() || this.authService.isBlocked()) {
      return;
    }

    const currentUserId = this.authService.currentUser()?.id ?? '';
    const customPayer = this.agentPayerUserId().trim();
    const payerUserId = this.isAgent() && customPayer ? customPayer : currentUserId;
    const key = this.idempotencyKey();

    this.paying.set(true);
    this.payError.set(null);

    this.paymentApi
      .executePayment(
        {
          idempotencyKey: key,
          payerUserId,
          billerCode: q.billerCode,
          serviceCategory: this.selectedCategory(),
          billAmount: q.billAmount,
          customerIdentifier: q.billReference,
          fields: this.dynamicForm().getRawValue() as Record<string, string>,
        },
        key,
      )
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.paying.set(false)),
      )
      .subscribe({
        next: (payment) => {
          this.toastService.success(
            'Payment submitted',
            `Reference ${payment.paymentReference} (${payment.status})`,
          );
          void this.router.navigate(['/payments/lookup'], {
            queryParams: { ref: payment.paymentReference },
          });
        },
        error: (err: unknown) => this.payError.set(normalizeHttpError(err).message),
      });
  }

  copyIdempotencyKey(): void {
    const key = this.idempotencyKey();
    if (!navigator.clipboard) {
      return;
    }
    void navigator.clipboard.writeText(key).then(() => {
      this.toastService.info('Idempotency key copied', key);
    });
  }

  private syncFromQueryParams(params: ParamMap): void {
    this.queryBillerParam = params.get('biller') ?? '';
    this.queryServiceParam = params.get('service') ?? '';

    if (this.billers().length > 0) {
      this.applySelection(this.queryBillerParam, this.queryServiceParam);
    }
  }

  private applySelection(billerParam: string, serviceParam: string): void {
    const list = this.billers();
    if (list.length === 0) {
      return;
    }

    const biller = list.find((b) => b.code === billerParam) ?? list[0];
    this.selectedBillerCode.set(biller.code);

    const services = biller.services.filter((s) => s.active !== false);
    const service = services.find((s) => s.code === serviceParam) ?? services[0] ?? null;
    this.selectedServiceCode.set(service?.code ?? '');
    this.selectedCategory.set(this.inferServiceCategory(biller, service));

    this.rebuildDynamicForm(service);
    this.quote.set(null);
    this.inquiryError.set(null);
    this.payError.set(null);
  }

  private rebuildDynamicForm(service: ServiceDto | null): void {
    const controls: Record<string, FormControl<string>> = {};
    for (const field of service?.fields ?? []) {
      controls[field.name] = new FormControl('', {
        nonNullable: true,
        validators: this.buildFieldValidators(field),
      });
    }
    this.dynamicForm.set(new FormGroup(controls));
  }

  private buildFieldValidators(field: FieldDto): ValidatorFn[] {
    const validators: ValidatorFn[] = [];
    if (field.required) {
      validators.push(Validators.required);
    }
    if (field.pattern) {
      validators.push(Validators.pattern(field.pattern));
    }
    return validators;
  }

  private inferServiceCategory(biller: BillerDto, service: ServiceDto | null): ServiceCategory {
    const text =
      `${biller.code} ${biller.name} ${service?.code ?? ''} ${service?.name ?? ''}`.toUpperCase();
    if (text.includes('WATER') || text.includes('AQUA')) {
      return 'WATER';
    }
    if (
      text.includes('MOBILE') ||
      text.includes('TOPUP') ||
      text.includes('TELECOM') ||
      text.includes('AIRTIME')
    ) {
      return 'MOBILE_TOPUP';
    }
    if (
      text.includes('INTERNET') ||
      text.includes('NETCO') ||
      text.includes('FIBER') ||
      text.includes('DSL') ||
      text.includes('BROADBAND')
    ) {
      return 'INTERNET';
    }
    return 'ELECTRICITY';
  }
}
