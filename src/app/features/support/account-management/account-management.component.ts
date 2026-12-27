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
import { ActivatedRoute, ParamMap, Router, RouterLink } from '@angular/router';
import {
  Observable,
  catchError,
  debounceTime,
  distinctUntilChanged,
  finalize,
  forkJoin,
  of,
} from 'rxjs';
import {
  AccountDetails,
  AccountProfile,
  AccountRole,
  PagedAccountsResponse,
  ProvisionableRole,
  WalletResponse,
  WalletTransactionsResponse,
  normalizeHttpError,
} from '../../../core/models';
import {
  AdminAccountsApiService,
  AuthService,
  ToastService,
  WalletApiService,
} from '../../../core/services';
import { ConfirmReasonDialogComponent } from '../../../shared/components/confirm-reason-dialog/confirm-reason-dialog.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import {
  SelectFieldComponent,
  SelectOption,
} from '../../../shared/components/select-field/select-field.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { EgpCurrencyPipe } from '../../../shared/pipes/egp-currency.pipe';
import { ShortIdPipe } from '../../../shared/pipes/short-id.pipe';
import {
  PASSWORD_RULES,
  passwordsMatchValidator,
  strongPasswordValidator,
} from '../../../shared/validators/password.validators';

type LifecycleAction = 'upgrade' | 'activate' | 'deactivate' | 'block' | 'unblock';

interface ActionMeta {
  title: string;
  description: string;
  confirmLabel: string;
  destructive: boolean;
}

const ACTION_META: Record<LifecycleAction, ActionMeta> = {
  upgrade: {
    title: 'Upgrade verification to VERIFIED',
    description: 'Raises the account daily payment limit after KYC verification.',
    confirmLabel: 'Upgrade to VERIFIED',
    destructive: false,
  },
  activate: {
    title: 'Activate account',
    description: 'Re-enables login and wallet operations for this account.',
    confirmLabel: 'Activate Account',
    destructive: false,
  },
  deactivate: {
    title: 'Deactivate account',
    description: 'Disables account access until reactivated by an administrator.',
    confirmLabel: 'Deactivate Account',
    destructive: true,
  },
  block: {
    title: 'Apply manual compliance block',
    description: 'Immediately prevents outgoing payments and top-ups for this account.',
    confirmLabel: 'Block Account',
    destructive: true,
  },
  unblock: {
    title: 'Remove manual compliance block',
    description: 'Restores payment and top-up privileges for this account.',
    confirmLabel: 'Unblock Account',
    destructive: false,
  },
};

const DIRECTORY_ROLE_OPTIONS: readonly SelectOption[] = [
  { value: '', label: 'All roles' },
  { value: 'CUSTOMER', label: 'Customer' },
  { value: 'AGENT', label: 'Agent' },
  { value: 'SUPPORT', label: 'Support' },
  { value: 'ADMIN', label: 'Admin' },
];

const PROVISION_ROLE_OPTIONS: readonly SelectOption[] = [
  { value: 'AGENT', label: 'Agent', description: 'Retail cash-in and bill payment operator' },
  { value: 'SUPPORT', label: 'Support', description: 'Refund reviews, blocks, and reconciliation' },
  { value: 'ADMIN', label: 'Admin', description: 'Biller catalog and staff provisioning' },
];

@Component({
  selector: 'll-account-management',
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
    ConfirmReasonDialogComponent,
    EgpCurrencyPipe,
    ShortIdPipe,
  ],
  templateUrl: './account-management.component.html',
})
export class AccountManagementComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly walletApi = inject(WalletApiService);
  private readonly adminAccountsApi = inject(AdminAccountsApiService);
  private readonly authService = inject(AuthService);
  private readonly toastService = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly roleOptions = PROVISION_ROLE_OPTIONS;
  protected readonly directoryRoleOptions = DIRECTORY_ROLE_OPTIONS;
  protected readonly isSupport = computed(() => this.authService.userRole() === 'SUPPORT');
  protected readonly isAdmin = computed(() => this.authService.userRole() === 'ADMIN');

  protected readonly directoryFilterForm = this.fb.nonNullable.group({
    query: [''],
    role: ['' as AccountRole | ''],
  });

  protected readonly provisionForm = this.fb.nonNullable.group(
    {
      firstName: ['', [Validators.required, Validators.maxLength(127)]],
      lastName: ['', [Validators.required, Validators.maxLength(127)]],
      email: ['', [Validators.required, Validators.email, Validators.maxLength(255)]],
      phoneNumber: ['', [Validators.required, Validators.maxLength(32)]],
      password: ['', [Validators.required, strongPasswordValidator]],
      confirmPassword: ['', [Validators.required]],
      role: ['SUPPORT' as ProvisionableRole, [Validators.required]],
      reason: ['', [Validators.required, Validators.maxLength(500)]],
    },
    { validators: passwordsMatchValidator },
  );

  private readonly provisionPasswordValue = toSignal(
    this.provisionForm.controls.password.valueChanges,
    { initialValue: '' },
  );

  protected readonly passwordChecks = computed(() => {
    const val = this.provisionPasswordValue();
    return PASSWORD_RULES.map((rule) => ({
      key: rule.key,
      label: rule.label,
      met: rule.test(val),
    }));
  });

  protected readonly isProvisionModalOpen = signal(false);
  protected readonly provisionSubmitting = signal(false);
  protected readonly provisionError = signal<string | null>(null);
  protected readonly showProvisionPassword = signal(false);
  protected readonly showProvisionConfirmPassword = signal(false);

  protected readonly inspectedUserId = signal('');
  protected readonly directory = signal<PagedAccountsResponse | null>(null);
  protected readonly directoryLoading = signal(false);
  protected readonly directoryError = signal<string | null>(null);
  protected readonly directoryPage = signal(0);
  protected readonly wallet = signal<WalletResponse | null>(null);
  protected readonly transactions = signal<WalletTransactionsResponse | null>(null);
  protected readonly updatedProfile = signal<AccountProfile | null>(null);
  protected readonly inspectedDetails = signal<AccountDetails | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly displayProfile = computed<AccountProfile | null>(
    () => this.updatedProfile() ?? this.inspectedDetails(),
  );
  protected readonly canUpgrade = computed(() => {
    const prof = this.displayProfile();
    return !prof || prof.verificationLevel !== 'VERIFIED';
  });
  protected readonly canActivate = computed(() => {
    const prof = this.displayProfile();
    return !prof || !prof.active;
  });
  protected readonly canDeactivate = computed(() => {
    const prof = this.displayProfile();
    return !prof || prof.active;
  });
  protected readonly canBlock = computed(() => {
    const prof = this.displayProfile();
    return this.isSupport() && (!prof || !prof.manuallyBlocked);
  });
  protected readonly canUnblock = computed(() => {
    const prof = this.displayProfile();
    return this.isSupport() && (!prof || prof.manuallyBlocked);
  });

  protected readonly activeAction = signal<LifecycleAction | null>(null);
  protected readonly actionSubmitting = signal(false);

  protected readonly dialogMeta = computed(() => {
    const action = this.activeAction();
    return action ? ACTION_META[action] : null;
  });

  private lastLoadedUserId = '';
  private lastDirectoryKey = '';

  ngOnInit(): void {
    this.directoryFilterForm.controls.query.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((rawQuery) => {
        if (this.lastLoadedUserId) {
          return;
        }
        const q = rawQuery.trim();
        const currentQ = (this.route.snapshot.queryParamMap.get('q') ?? '').trim();
        if (q === currentQ) {
          return;
        }
        void this.router.navigate([], {
          relativeTo: this.route,
          queryParams: { q: q || null, dirPage: null },
          queryParamsHandling: 'merge',
        });
      });

    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => this.applyQueryParams(params));
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.isProvisionModalOpen() && !this.provisionSubmitting()) {
      this.closeModal();
    }
  }

  searchDirectory(): void {
    const raw = this.directoryFilterForm.getRawValue();
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        q: raw.query.trim() || null,
        role: raw.role || null,
        dirPage: null,
      },
      queryParamsHandling: 'merge',
    });
  }

  resetDirectoryFilters(): void {
    this.directoryFilterForm.reset({ query: '', role: '' });
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { q: null, role: null, dirPage: null },
      queryParamsHandling: 'merge',
    });
  }

  selectDirectoryAccount(account: AccountDetails): void {
    this.updatedProfile.set(account);
    this.inspectedDetails.set(account);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { userId: account.id },
      queryParamsHandling: 'merge',
    });
  }

  clearInspectedAccount(): void {
    this.lastLoadedUserId = '';
    this.inspectedUserId.set('');
    this.wallet.set(null);
    this.transactions.set(null);
    this.updatedProfile.set(null);
    this.inspectedDetails.set(null);
    this.error.set(null);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { userId: null },
      queryParamsHandling: 'merge',
    });
  }

  goToDirectoryPage(page: number): void {
    if (page < 0) {
      return;
    }
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { dirPage: page === 0 ? null : page },
      queryParamsHandling: 'merge',
    });
  }

  copyUserId(userId: string): void {
    if (!navigator.clipboard) {
      return;
    }
    void navigator.clipboard.writeText(userId).then(() => {
      this.toastService.info('User UUID copied', userId);
    });
  }

  retry(): void {
    if (this.lastLoadedUserId) {
      this.loadAccount(this.lastLoadedUserId);
    }
  }

  openAction(action: LifecycleAction): void {
    if ((action === 'block' || action === 'unblock') && !this.isSupport()) {
      return;
    }
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { modal: action },
      queryParamsHandling: 'merge',
    });
  }

  openProvisionModal(): void {
    if (!this.isAdmin()) {
      return;
    }
    this.provisionError.set(null);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { modal: 'provision' },
      queryParamsHandling: 'merge',
    });
  }

  closeModal(): void {
    if (this.actionSubmitting() || this.provisionSubmitting()) {
      return;
    }
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { modal: null },
      queryParamsHandling: 'merge',
    });
  }

  toggleProvisionPassword(): void {
    this.showProvisionPassword.update((v) => !v);
  }

  toggleProvisionConfirmPassword(): void {
    this.showProvisionConfirmPassword.update((v) => !v);
  }

  submitProvisionAccount(): void {
    if (this.provisionForm.invalid || this.provisionSubmitting() || !this.isAdmin()) {
      return;
    }

    this.provisionSubmitting.set(true);
    this.provisionError.set(null);
    const raw = this.provisionForm.getRawValue();
    const fullName = `${raw.firstName.trim()} ${raw.lastName.trim()}`;

    this.adminAccountsApi
      .provisionAccount({
        fullName,
        email: raw.email.trim(),
        phoneNumber: raw.phoneNumber.trim(),
        password: raw.password,
        role: raw.role,
        reason: raw.reason.trim(),
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.provisionSubmitting.set(false)),
      )
      .subscribe({
        next: (created) => {
          this.toastService.success(
            'Account provisioned',
            `${created.fullName} (${created.role}) created.`,
          );
          this.provisionForm.reset({
            firstName: '',
            lastName: '',
            email: '',
            phoneNumber: '',
            password: '',
            confirmPassword: '',
            role: 'SUPPORT',
            reason: '',
          });
          this.updatedProfile.set(created);
          this.provisionSubmitting.set(false);
          void this.router.navigate([], {
            relativeTo: this.route,
            queryParams: { modal: null, userId: created.id },
            queryParamsHandling: 'merge',
          });
        },
        error: (err: unknown) => this.provisionError.set(normalizeHttpError(err).message),
      });
  }

  submitLifecycleAction(reason: string): void {
    const userId = this.inspectedUserId();
    const action = this.activeAction();
    if (!userId || !action || this.actionSubmitting()) {
      return;
    }

    this.actionSubmitting.set(true);
    this.buildActionObservable(action, userId, reason)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.actionSubmitting.set(false)),
      )
      .subscribe({
        next: (profile) => {
          this.updatedProfile.set(profile);
          this.toastService.success('Account updated', `Lifecycle action '${action}' applied.`);
          this.actionSubmitting.set(false);
          this.closeModal();
        },
        error: (err: unknown) =>
          this.toastService.error('Update failed', normalizeHttpError(err).message),
      });
  }

  private buildActionObservable(
    action: LifecycleAction,
    userId: string,
    reason: string,
  ): Observable<AccountProfile> {
    switch (action) {
      case 'upgrade':
        return this.adminAccountsApi.upgradeVerification(userId, reason);
      case 'activate':
        return this.adminAccountsApi.activate(userId, reason);
      case 'deactivate':
        return this.adminAccountsApi.deactivate(userId, reason);
      case 'block':
        return this.adminAccountsApi.block(userId, reason);
      case 'unblock':
        return this.adminAccountsApi.unblock(userId, reason);
    }
  }

  private applyQueryParams(params: ParamMap): void {
    const modal = params.get('modal');
    this.isProvisionModalOpen.set(modal === 'provision' && this.isAdmin());

    const isSupportOnly = modal === 'block' || modal === 'unblock';
    const validAction: LifecycleAction | null =
      modal === 'upgrade' ||
      modal === 'activate' ||
      modal === 'deactivate' ||
      (isSupportOnly && this.isSupport())
        ? modal
        : null;
    this.activeAction.set(validAction);

    const userId = (params.get('userId') ?? '').trim();
    if (userId && userId !== this.lastLoadedUserId) {
      this.lastLoadedUserId = userId;
      this.inspectedUserId.set(userId);
      const cached = this.directory()?.items.find((item) => item.id === userId) ?? null;
      if (this.inspectedDetails()?.id !== userId) {
        this.inspectedDetails.set(cached);
        this.updatedProfile.set(cached);
      }
      this.loadAccount(userId);
    } else if (!userId && this.lastLoadedUserId) {
      this.lastLoadedUserId = '';
      this.inspectedUserId.set('');
      this.wallet.set(null);
      this.transactions.set(null);
      this.updatedProfile.set(null);
      this.inspectedDetails.set(null);
      this.error.set(null);
    }

    const q = (params.get('q') ?? '').trim();
    const roleParam = (params.get('role') ?? '').trim() as AccountRole | '';
    const validRole: AccountRole | '' =
      roleParam === 'CUSTOMER' ||
      roleParam === 'AGENT' ||
      roleParam === 'SUPPORT' ||
      roleParam === 'ADMIN'
        ? roleParam
        : '';
    const rawDirPage = Number(params.get('dirPage') ?? '0');
    const dirPage = Number.isInteger(rawDirPage) && rawDirPage >= 0 ? rawDirPage : 0;
    this.directoryPage.set(dirPage);
    this.directoryFilterForm.patchValue({ query: q, role: validRole }, { emitEvent: false });

    const dirKey = `${q}|${validRole}|${dirPage}`;
    if (!userId && dirKey !== this.lastDirectoryKey) {
      this.lastDirectoryKey = dirKey;
      this.loadDirectory(q, validRole, dirPage);
    }
  }

  protected reloadDirectory(): void {
    const raw = this.directoryFilterForm.getRawValue();
    this.loadDirectory(raw.query.trim(), raw.role, this.directoryPage());
  }

  private loadDirectory(query: string, role: AccountRole | '', page: number): void {
    this.directoryLoading.set(true);
    this.directoryError.set(null);
    this.adminAccountsApi
      .searchAccounts({ query, role, page, size: 10 })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.directoryLoading.set(false)),
      )
      .subscribe({
        next: (res) => this.directory.set(res),
        error: (err: unknown) => this.directoryError.set(normalizeHttpError(err).message),
      });
  }

  private loadAccount(userId: string): void {
    this.loading.set(true);
    this.error.set(null);

    const needsDetails = this.inspectedDetails()?.id !== userId;

    forkJoin({
      wallet: this.walletApi.getUserWallet(userId),
      transactions: this.walletApi.getUserTransactions(userId, { page: 0, size: 10, sort: 'desc' }),
      accountDetails: needsDetails
        ? this.adminAccountsApi.getAccount(userId).pipe(catchError(() => of(null)))
        : of(null),
    })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: ({ wallet, transactions, accountDetails }) => {
          this.wallet.set(wallet);
          this.transactions.set(transactions);
          if (accountDetails) {
            this.inspectedDetails.set(accountDetails);
            if (!this.updatedProfile()) {
              this.updatedProfile.set(accountDetails);
            }
          }
        },
        error: (err: unknown) => {
          this.wallet.set(null);
          this.transactions.set(null);
          this.error.set(normalizeHttpError(err).message);
        },
      });
  }
}
