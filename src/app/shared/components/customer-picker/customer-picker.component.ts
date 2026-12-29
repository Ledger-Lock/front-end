import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  OnInit,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, debounceTime, distinctUntilChanged, of, switchMap, tap } from 'rxjs';
import { CustomerLookupItem, normalizeHttpError } from '@ledger-lock/core/models';
import { WalletApiService } from '@ledger-lock/core/services';
import { IconComponent } from '../icon/icon.component';
import { StatusBadgeComponent } from '../status-badge/status-badge.component';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Component({
  selector: 'll-customer-picker',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, StatusBadgeComponent],
  templateUrl: './customer-picker.component.html',
})
export class CustomerPickerComponent implements OnInit {
  private readonly walletApi = inject(WalletApiService);
  private readonly elRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly label = input<string>('Customer');
  readonly placeholder = input<string>('Search customer by name, phone, or email...');
  readonly inputId = input<string>('customer-picker-input');

  readonly customerSelected = output<string>();

  protected readonly searchTerm = signal('');
  protected readonly results = signal<CustomerLookupItem[]>([]);
  protected readonly searching = signal(false);
  protected readonly dropdownOpen = signal(false);
  protected readonly searchError = signal<string | null>(null);
  protected readonly selectedCustomer = signal<CustomerLookupItem | null>(null);

  private readonly search$ = new Subject<string>();

  ngOnInit(): void {
    this.search$
      .pipe(
        debounceTime(250),
        distinctUntilChanged(),
        tap((term) => {
          this.searchError.set(null);
          if (term.trim().length < 2) {
            this.results.set([]);
            this.searching.set(false);
          } else {
            this.searching.set(true);
          }
        }),
        switchMap((term) => {
          const trimmed = term.trim();
          if (trimmed.length < 2) {
            return of([] as CustomerLookupItem[]);
          }
          return this.walletApi.searchCustomers(trimmed).pipe(
            catchError((err: unknown) => {
              this.searchError.set(normalizeHttpError(err).message);
              return of([] as CustomerLookupItem[]);
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((list) => {
        this.searching.set(false);
        this.results.set(list);
      });
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.dropdownOpen() && !this.elRef.nativeElement.contains(event.target as Node)) {
      this.dropdownOpen.set(false);
    }
  }

  onSearchInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.searchTerm.set(value);
    this.dropdownOpen.set(true);

    const trimmed = value.trim();
    if (UUID_REGEX.test(trimmed)) {
      this.customerSelected.emit(trimmed);
    }
    this.search$.next(value);
  }

  selectCustomer(customer: CustomerLookupItem): void {
    this.selectedCustomer.set(customer);
    this.searchTerm.set('');
    this.results.set([]);
    this.dropdownOpen.set(false);
    this.customerSelected.emit(customer.id);
  }

  clearSelection(): void {
    this.selectedCustomer.set(null);
    this.searchTerm.set('');
    this.results.set([]);
    this.searchError.set(null);
    this.customerSelected.emit('');
  }
}
