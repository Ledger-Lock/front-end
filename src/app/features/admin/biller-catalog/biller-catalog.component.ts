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
import { ActivatedRoute, ParamMap, Router } from '@angular/router';
import { finalize } from 'rxjs';
import { BillerDto, BillerProtocol, normalizeHttpError } from '../../../core/models';
import { CatalogApiService, ToastService } from '../../../core/services';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import {
  SelectFieldComponent,
  SelectOption,
} from '../../../shared/components/select-field/select-field.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';

const PROTOCOL_OPTIONS: readonly SelectOption[] = [
  { value: 'REST_JSON', label: 'REST_JSON', description: 'Synchronous JSON webhook/REST' },
  { value: 'SOAP_XML', label: 'SOAP_XML', description: 'SOAP XML envelope adapter' },
  { value: 'ASYNC_REST', label: 'ASYNC_REST', description: 'Async callback REST flow' },
  { value: 'BATCH_CSV', label: 'BATCH_CSV', description: 'Outbox CSV batch settlement' },
];

@Component({
  selector: 'll-biller-catalog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    PageHeaderComponent,
    SelectFieldComponent,
    StatusBadgeComponent,
    EmptyStateComponent,
    IconComponent,
  ],
  templateUrl: './biller-catalog.component.html',
})
export class BillerCatalogComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly catalogApi = inject(CatalogApiService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly protocolOptions = PROTOCOL_OPTIONS;

  protected readonly billers = signal<BillerDto[]>([]);
  protected readonly searchQuery = signal('');
  protected readonly statusFilter = signal<'all' | 'active' | 'inactive'>('all');
  protected readonly filteredBillers = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const status = this.statusFilter();
    return this.billers().filter((b) => {
      if (status === 'active' && !b.active) {
        return false;
      }
      if (status === 'inactive' && b.active) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        b.name.toLowerCase().includes(q) ||
        b.code.toLowerCase().includes(q) ||
        b.protocol.toLowerCase().includes(q) ||
        b.services.some((s) => s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q))
      );
    });
  });
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly togglingCode = signal<string | null>(null);

  protected readonly modalMode = signal<'create-biller' | 'edit-biller' | 'add-service' | null>(
    null,
  );
  protected readonly targetBillerCode = signal('');
  protected readonly submitting = signal(false);

  protected readonly billerForm = this.fb.nonNullable.group({
    code: ['', [Validators.required]],
    name: ['', [Validators.required]],
    protocol: ['REST_JSON' as BillerProtocol, [Validators.required]],
  });

  protected readonly serviceForm = this.fb.nonNullable.group({
    code: ['', [Validators.required]],
    name: ['', [Validators.required]],
    minAmount: [5, [Validators.required, Validators.min(1)]],
    maxAmount: [10000, [Validators.required, Validators.min(1)]],
    fieldName: ['accountNumber', [Validators.required]],
    fieldLabel: ['Account Number', [Validators.required]],
  });

  ngOnInit(): void {
    this.loadBillers();
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => this.syncModal(params));
  }

  onSearchInput(event: Event): void {
    const q = (event.target as HTMLInputElement).value;
    this.searchQuery.set(q);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { q: q.trim() || null },
      queryParamsHandling: 'merge',
    });
  }

  setStatusFilter(status: 'all' | 'active' | 'inactive'): void {
    this.statusFilter.set(status);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { status: status === 'all' ? null : status },
      queryParamsHandling: 'merge',
    });
  }

  clearFilters(): void {
    this.searchQuery.set('');
    this.statusFilter.set('all');
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { q: null, status: null },
      queryParamsHandling: 'merge',
    });
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.modalMode() && !this.submitting()) {
      this.closeModal();
    }
  }

  loadBillers(): void {
    this.loading.set(true);
    this.error.set(null);

    this.catalogApi
      .listAllBillers()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (list) => this.billers.set(list),
        error: (err: unknown) => this.error.set(normalizeHttpError(err).message),
      });
  }

  toggleBiller(biller: BillerDto): void {
    if (this.togglingCode()) {
      return;
    }
    this.togglingCode.set(biller.code);
    const request$ = biller.active
      ? this.catalogApi.disableBiller(biller.code)
      : this.catalogApi.enableBiller(biller.code);

    request$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.togglingCode.set(null)),
      )
      .subscribe({
        next: (updated) => {
          this.billers.update((list) =>
            list.map((item) => (item.code === updated.code ? updated : item)),
          );
          this.toastService.success(
            updated.active ? 'Biller enabled' : 'Biller disabled',
            updated.name,
          );
        },
        error: (err: unknown) =>
          this.toastService.error('Toggle failed', normalizeHttpError(err).message),
      });
  }

  openCreateBillerModal(): void {
    this.billerForm.reset({ code: '', name: '', protocol: 'REST_JSON' });
    this.billerForm.controls.code.enable();
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { modal: 'create-biller', biller: null },
      queryParamsHandling: 'merge',
    });
  }

  openEditBillerModal(biller: BillerDto): void {
    this.billerForm.reset({ code: biller.code, name: biller.name, protocol: biller.protocol });
    this.billerForm.controls.code.disable();
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { modal: 'edit-biller', biller: biller.code },
      queryParamsHandling: 'merge',
    });
  }

  openAddServiceModal(billerCode: string): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { modal: 'add-service', biller: billerCode },
      queryParamsHandling: 'merge',
    });
  }

  closeModal(): void {
    if (this.submitting()) {
      return;
    }
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { modal: null, biller: null },
      queryParamsHandling: 'merge',
    });
  }

  submitBiller(): void {
    if (this.billerForm.invalid || this.submitting()) {
      return;
    }
    this.submitting.set(true);
    const raw = this.billerForm.getRawValue();
    const isEdit = this.modalMode() === 'edit-biller';
    const payload = {
      code: raw.code.trim().toUpperCase(),
      name: raw.name.trim(),
      protocol: raw.protocol,
    };

    const request$ = isEdit
      ? this.catalogApi.updateBiller(this.targetBillerCode() || payload.code, payload)
      : this.catalogApi.createBiller(payload);

    request$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.submitting.set(false)),
      )
      .subscribe({
        next: (saved) => {
          this.billers.update((list) =>
            isEdit ? list.map((b) => (b.code === saved.code ? saved : b)) : [...list, saved],
          );
          this.toastService.success(isEdit ? 'Biller updated' : 'Biller created', saved.name);
          this.billerForm.reset({ code: '', name: '', protocol: 'REST_JSON' });
          this.billerForm.controls.code.enable();
          this.submitting.set(false);
          this.closeModal();
        },
        error: (err: unknown) =>
          this.toastService.error(
            isEdit ? 'Update failed' : 'Create failed',
            normalizeHttpError(err).message,
          ),
      });
  }

  submitAddService(): void {
    const billerCode = this.targetBillerCode();
    if (!billerCode || this.serviceForm.invalid || this.submitting()) {
      return;
    }
    this.submitting.set(true);
    const raw = this.serviceForm.getRawValue();

    this.catalogApi
      .addService(billerCode, {
        code: raw.code.trim().toUpperCase(),
        name: raw.name.trim(),
        minAmount: Number(raw.minAmount),
        maxAmount: Number(raw.maxAmount),
        active: true,
        fields: [
          {
            name: raw.fieldName.trim(),
            label: raw.fieldLabel.trim(),
            required: true,
          },
        ],
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.submitting.set(false)),
      )
      .subscribe({
        next: (svc) => {
          this.toastService.success('Service added', `${svc.name} (${billerCode})`);
          this.serviceForm.reset({
            code: '',
            name: '',
            minAmount: 5,
            maxAmount: 10000,
            fieldName: 'accountNumber',
            fieldLabel: 'Account Number',
          });
          this.submitting.set(false);
          this.closeModal();
          this.loadBillers();
        },
        error: (err: unknown) =>
          this.toastService.error('Add service failed', normalizeHttpError(err).message),
      });
  }

  private syncModal(params: ParamMap): void {
    this.searchQuery.set((params.get('q') ?? '').trim());
    const statusParam = params.get('status');
    this.statusFilter.set(
      statusParam === 'active' || statusParam === 'inactive' ? statusParam : 'all',
    );

    const modal = params.get('modal');
    const mode =
      modal === 'create-biller' || modal === 'edit-biller' || modal === 'add-service'
        ? modal
        : null;
    this.modalMode.set(mode);
    const billerCode = params.get('biller') ?? '';
    this.targetBillerCode.set(billerCode);

    if (mode === 'edit-biller' && billerCode) {
      const existing = this.billers().find((b) => b.code === billerCode);
      if (existing) {
        this.billerForm.reset({
          code: existing.code,
          name: existing.name,
          protocol: existing.protocol,
        });
        this.billerForm.controls.code.disable();
      }
    } else if (mode === 'create-biller') {
      this.billerForm.controls.code.enable();
    }
  }
}
