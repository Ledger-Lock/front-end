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
  template: `
    <ll-page-header
      eyebrow="Payments"
      title="Pay a Bill"
      subtitle="Select a biller service, inquire the live amount and fee quote, and settle idempotently."
    >
      <button
        type="button"
        (click)="copyIdempotencyKey()"
        class="btn-outlined-pill min-h-11 px-4 font-mono text-xs"
        aria-label="Copy idempotency key"
      >
        <ll-icon name="copy" [size]="14" />
        <span>Copy Idempotency Key</span>
      </button>
    </ll-page-header>

    @if (catalogError(); as cErr) {
      <div
        role="alert"
        class="surface-stadium flex flex-col items-start justify-between gap-4 border border-rose-300 bg-rose-50 p-6 text-rose-950 sm:flex-row sm:items-center"
      >
        <div>
          <h2 class="font-semibold">Unable to load biller catalog</h2>
          <p class="mt-1 text-sm text-rose-900">{{ cErr }}</p>
        </div>
        <button
          type="button"
          (click)="loadCatalog()"
          class="btn-outlined-pill min-h-11 px-4 text-sm"
        >
          <ll-icon name="refresh" [size]="15" />
          <span>Retry</span>
        </button>
      </div>
    } @else if (catalogLoading()) {
      <div class="grid gap-8 lg:grid-cols-12">
        <div
          class="surface-stadium h-80 animate-pulse bg-lifted-cream p-8 lg:col-span-7 card-halo"
        ></div>
        <div
          class="surface-stadium h-80 animate-pulse bg-lifted-cream p-8 lg:col-span-5 card-halo"
        ></div>
      </div>
    } @else if (billers().length === 0) {
      <ll-empty-state
        icon="building"
        title="No active billers available"
        description="Check back later or contact support if no utility billers are enabled."
      />
    } @else {
      <div class="grid gap-8 lg:grid-cols-12">
        <!-- Step 1: Biller, Service & Dynamic Fields -->
        <section
          class="surface-stadium border border-dust-taupe/70 bg-lifted-cream p-7 lg:col-span-7 card-halo"
        >
          <span class="eyebrow-label">Step 1 · Bill Inquiry</span>
          <h2 class="mt-2 text-2xl font-medium tracking-[-0.02em] text-ink-black">
            Enter biller &amp; account details
          </h2>

          <div class="mt-6 grid gap-5 sm:grid-cols-2">
            <div>
              <span class="block text-sm font-medium text-ink-black">Biller</span>
              <div class="mt-2">
                <ll-select-field
                  ariaLabel="Select biller"
                  [options]="billerOptions()"
                  [value]="selectedBillerCode()"
                  (valueChange)="onBillerChange($event)"
                />
              </div>
            </div>

            <div>
              <span class="block text-sm font-medium text-ink-black">Service</span>
              <div class="mt-2">
                <ll-select-field
                  ariaLabel="Select service"
                  [options]="serviceOptions()"
                  [value]="selectedServiceCode()"
                  (valueChange)="onServiceChange($event)"
                />
              </div>
            </div>
          </div>

          @if (selectedService(); as service) {
            <div
              class="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-[18px] bg-canvas-cream px-4 py-3 text-xs text-granite"
            >
              <div class="flex flex-wrap items-center gap-2">
                <span>{{ service.name }}</span>
                <span
                  data-testid="service-category-badge"
                  class="rounded-full border border-dust-taupe/70 bg-white px-3 py-0.5 font-medium text-ink-black"
                >
                  {{ categoryLabel() }}
                </span>
              </div>
              <span class="tabular-nums">
                Allowed range: {{ service.minAmount | egpCurrency }} –
                {{ service.maxAmount | egpCurrency }}
              </span>
            </div>

            <form [formGroup]="dynamicForm()" (ngSubmit)="inquire()" class="mt-6 space-y-5">
              @for (field of service.fields; track field.name) {
                <div>
                  <label
                    [attr.for]="'field-' + field.name"
                    class="block text-sm font-medium text-ink-black"
                  >
                    {{ field.label }}
                    @if (field.required) {
                      <span class="text-rose-700">*</span>
                    }
                  </label>
                  <input
                    [id]="'field-' + field.name"
                    type="text"
                    [formControlName]="field.name"
                    [placeholder]="'Enter ' + field.label.toLowerCase()"
                    class="mt-2 w-full rounded-[24px] border border-dust-taupe bg-white px-4 py-3 text-sm text-ink-black focus:border-ink-black focus:outline-none"
                  />
                  @if (isFieldInvalid(field.name)) {
                    <p class="mt-1.5 text-xs text-rose-700">
                      Please enter a valid {{ field.label.toLowerCase() }}.
                    </p>
                  }
                </div>
              }

              @if (inquiryError(); as iErr) {
                <div
                  role="alert"
                  class="rounded-[18px] border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-950"
                >
                  {{ iErr }}
                </div>
              }

              <div class="pt-2">
                <button
                  type="submit"
                  [disabled]="dynamicForm().invalid || inquiring() || authService.isBlocked()"
                  class="btn-ink-pill min-h-11 px-6 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                >
                  @if (inquiring()) {
                    <span>Inquiring...</span>
                  } @else {
                    <span>Inquire Quote</span>
                    <ll-icon name="arrow-right" [size]="16" />
                  }
                </button>
              </div>
            </form>
          }
        </section>

        <!-- Step 2: Quote & Execute Payment -->
        <section
          class="surface-stadium border border-dust-taupe/70 bg-lifted-cream p-7 lg:col-span-5 card-halo"
        >
          <span class="eyebrow-label">Step 2 · Quote &amp; Settle</span>
          <h2 class="mt-2 text-2xl font-medium tracking-[-0.02em] text-ink-black">
            Payment summary
          </h2>

          @if (quote(); as q) {
            <div class="mt-6 space-y-4">
              <div class="rounded-[20px] bg-canvas-cream p-5">
                <div class="flex items-center justify-between gap-2 text-xs text-granite">
                  <span>Customer / Account</span>
                  <ll-status-badge status="FUNDS_HELD" label="QUOTE READY" />
                </div>
                <div class="mt-1.5 text-base font-medium text-ink-black">{{ q.customerName }}</div>
                <div class="mt-0.5 font-mono text-xs text-granite">Ref: {{ q.billReference }}</div>
              </div>

              <dl class="space-y-2.5 text-sm">
                <div class="flex items-center justify-between">
                  <dt class="text-granite">Bill amount</dt>
                  <dd class="font-medium text-ink-black tabular-nums">
                    {{ q.billAmount | egpCurrency }}
                  </dd>
                </div>
                <div class="flex items-center justify-between">
                  <dt class="text-granite">Service fee</dt>
                  <dd class="font-medium text-ink-black tabular-nums">
                    {{ q.serviceFee | egpCurrency }}
                  </dd>
                </div>
                <div
                  class="flex items-center justify-between border-t border-dust-taupe/70 pt-3 text-base font-semibold text-ink-black"
                >
                  <dt>Total debit</dt>
                  <dd class="tabular-nums">{{ q.totalAmount | egpCurrency }}</dd>
                </div>
              </dl>

              @if (isAgent()) {
                <div class="pt-2">
                  <label for="agent-payer-id" class="block text-xs font-medium text-ink-black">
                    Payer customer UUID (optional for agent)
                  </label>
                  <input
                    id="agent-payer-id"
                    aria-label="Payer user UUID"
                    type="text"
                    [value]="agentPayerUserId()"
                    (input)="onAgentPayerChange($event)"
                    placeholder="Defaults to your agent account"
                    class="mt-1.5 w-full rounded-[20px] border border-dust-taupe bg-white px-4 py-2.5 font-mono text-xs text-ink-black focus:border-ink-black focus:outline-none"
                  />
                </div>
              }

              <div class="rounded-[16px] border border-dust-taupe/60 bg-white px-4 py-3 text-xs">
                <span class="text-granite">Idempotency Key</span>
                <div class="mt-0.5 truncate font-mono text-ink-black">{{ idempotencyKey() }}</div>
              </div>

              @if (payError(); as pErr) {
                <div
                  role="alert"
                  class="rounded-[18px] border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-950"
                >
                  {{ pErr }}
                </div>
              }

              <button
                type="button"
                (click)="executePayment()"
                [disabled]="paying() || authService.isBlocked()"
                class="btn-ink-pill min-h-11 w-full justify-center text-sm disabled:cursor-not-allowed disabled:opacity-50"
              >
                @if (paying()) {
                  <span>Settling payment...</span>
                } @else {
                  <span>Pay Now</span>
                  <ll-icon name="check" [size]="16" />
                }
              </button>
            </div>
          } @else {
            <div class="mt-6">
              <ll-empty-state
                icon="receipt"
                title="No quote yet"
                description="Complete the bill inquiry form to view the exact bill amount, fee, and total before paying."
              />
            </div>
          }
        </section>
      </div>
    }
  `,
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
    return Boolean(ctrl && ctrl.touched && ctrl.invalid);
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
