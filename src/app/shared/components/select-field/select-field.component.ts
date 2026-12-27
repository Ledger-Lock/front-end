import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  computed,
  forwardRef,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { IconComponent } from '../icon/icon.component';

export interface SelectOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

@Component({
  selector: 'll-select-field',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => SelectFieldComponent),
      multi: true,
    },
  ],
  templateUrl: './select-field.component.html',
})
export class SelectFieldComponent implements ControlValueAccessor {
  private readonly elRef = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly options = input.required<readonly SelectOption[]>();
  readonly value = input<string | null>(null);
  readonly placeholder = input<string>('Select an option');
  readonly ariaLabel = input<string | null>(null);
  readonly inputId = input<string | null>(null);
  readonly disabled = input<boolean>(false);
  readonly searchable = input<boolean>(false);
  readonly searchPlaceholder = input<string>('Filter options...');

  readonly valueChange = output<string>();

  protected readonly isOpen = signal(false);
  protected readonly cvaDisabled = signal(false);
  protected readonly activeValue = linkedSignal(() => this.value() ?? '');
  protected readonly filterText = signal('');

  protected readonly isDisabled = computed(() => this.disabled() || this.cvaDisabled());
  protected readonly showSearchInput = computed(
    () => this.searchable() || this.options().length >= 6,
  );
  protected readonly filteredOptions = computed(() => {
    const q = this.filterText().trim().toLowerCase();
    if (!q) {
      return this.options();
    }
    return this.options().filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        opt.value.toLowerCase().includes(q) ||
        (opt.description?.toLowerCase().includes(q) ?? false),
    );
  });

  protected readonly selectedLabel = computed(() => {
    const current = this.activeValue();
    const match = this.options().find((opt) => opt.value === current);
    return match?.label ?? this.placeholder();
  });

  private onChange: ((value: string) => void) | null = null;
  private onTouched: (() => void) | null = null;

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.isOpen() && !this.elRef.nativeElement.contains(event.target as Node)) {
      this.closeMenu();
    }
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.isOpen()) {
      this.closeMenu();
    }
  }

  toggleMenu(): void {
    if (this.isDisabled()) {
      return;
    }
    this.isOpen.update((open) => {
      const next = !open;
      if (!next) {
        this.filterText.set('');
      }
      return next;
    });
  }

  onFilterInput(event: Event): void {
    this.filterText.set((event.target as HTMLInputElement).value);
  }

  selectOption(option: SelectOption): void {
    if (option.disabled) {
      return;
    }
    this.activeValue.set(option.value);
    this.onChange?.(option.value);
    this.onTouched?.();
    this.valueChange.emit(option.value);
    this.filterText.set('');
    this.isOpen.set(false);
  }

  writeValue(value: string | null): void {
    this.activeValue.set(value ?? '');
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.cvaDisabled.set(isDisabled);
    if (isDisabled) {
      this.isOpen.set(false);
    }
  }

  private closeMenu(): void {
    this.filterText.set('');
    this.isOpen.set(false);
    this.onTouched?.();
  }
}
