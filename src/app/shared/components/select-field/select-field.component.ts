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
  selector: 'app-select-field',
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
  template: `
    <div class="relative">
      <button
        type="button"
        [attr.id]="inputId()"
        [attr.aria-label]="ariaLabel()"
        [attr.aria-expanded]="isOpen()"
        aria-haspopup="listbox"
        [disabled]="isDisabled()"
        (click)="toggleMenu()"
        class="flex min-h-11 w-full items-center justify-between gap-3 rounded-[24px] border border-dust-taupe bg-white px-4 py-2.5 text-left text-sm text-ink-black transition-colors focus:border-ink-black focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span class="truncate">{{ selectedLabel() }}</span>
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          class="h-4 w-4 shrink-0 text-ink-black transition-transform duration-150"
          [class.rotate-180]="isOpen()"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      @if (isOpen()) {
        <div
          role="listbox"
          [attr.aria-label]="ariaLabel() ?? placeholder()"
          class="card-halo absolute left-0 z-40 mt-2 max-h-64 w-full min-w-[200px] overflow-y-auto rounded-[20px] border border-dust-taupe bg-lifted-cream p-1.5"
        >
          @for (opt of options(); track opt.value) {
            <button
              type="button"
              role="option"
              [attr.aria-selected]="opt.value === activeValue()"
              [disabled]="opt.disabled ?? false"
              (click)="selectOption(opt)"
              class="flex w-full items-center justify-between gap-2 rounded-[14px] px-3.5 py-2.5 text-left text-sm transition-colors hover:bg-canvas-cream disabled:cursor-not-allowed disabled:opacity-45"
              [class.bg-canvas-cream]="opt.value === activeValue()"
              [class.font-medium]="opt.value === activeValue()"
              [class.text-ledger-emerald-dark]="opt.value === activeValue()"
            >
              <span class="min-w-0">
                <span class="block truncate">{{ opt.label }}</span>
                @if (opt.description) {
                  <span class="mt-0.5 block text-xs font-normal text-granite">
                    {{ opt.description }}
                  </span>
                }
              </span>
              @if (opt.value === activeValue()) {
                <app-icon name="check" [size]="15" class="shrink-0 text-ledger-emerald-dark" />
              }
            </button>
          }
        </div>
      }
    </div>
  `,
})
export class SelectFieldComponent implements ControlValueAccessor {
  private readonly elRef = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly options = input.required<readonly SelectOption[]>();
  readonly value = input<string | null>(null);
  readonly placeholder = input<string>('Select an option');
  readonly ariaLabel = input<string | null>(null);
  readonly inputId = input<string | null>(null);
  readonly disabled = input<boolean>(false);

  readonly valueChange = output<string>();

  protected readonly isOpen = signal(false);
  protected readonly cvaDisabled = signal(false);
  protected readonly activeValue = linkedSignal(() => this.value() ?? '');

  protected readonly isDisabled = computed(() => this.disabled() || this.cvaDisabled());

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
    this.isOpen.update((open) => !open);
  }

  selectOption(option: SelectOption): void {
    if (option.disabled) {
      return;
    }
    this.activeValue.set(option.value);
    this.onChange?.(option.value);
    this.onTouched?.();
    this.valueChange.emit(option.value);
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
    this.isOpen.set(false);
    this.onTouched?.();
  }
}
