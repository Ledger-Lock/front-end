import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, ParamMap, Router } from '@angular/router';
import { finalize } from 'rxjs';
import { DailyTotalsResponse, normalizeHttpError } from '../../../core/models';
import { AdminConfigApiService } from '../../../core/services';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { EgpCurrencyPipe } from '../../../shared/pipes/egp-currency.pipe';

@Component({
  selector: 'll-daily-totals',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    PageHeaderComponent,
    EmptyStateComponent,
    IconComponent,
    EgpCurrencyPipe,
  ],
  templateUrl: './daily-totals.component.html',
})
export class DailyTotalsComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly adminConfigApi = inject(AdminConfigApiService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly dateForm = this.fb.nonNullable.group({
    date: [''],
  });

  protected readonly summary = signal<DailyTotalsResponse | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  private lastLoadedKey = '__init__';

  ngOnInit(): void {
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => this.applyQueryParams(params));
  }

  applyDate(): void {
    const date = this.dateForm.controls.date.value.trim();
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { date: date || null },
      queryParamsHandling: 'merge',
    });
  }

  resetToToday(): void {
    this.dateForm.controls.date.setValue('');
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { date: null },
      queryParamsHandling: 'merge',
    });
  }

  retry(): void {
    this.loadTotals(this.dateForm.controls.date.value.trim());
  }

  private applyQueryParams(params: ParamMap): void {
    const date = (params.get('date') ?? '').trim();
    this.dateForm.controls.date.setValue(date, { emitEvent: false });
    if (date !== this.lastLoadedKey) {
      this.lastLoadedKey = date;
      this.loadTotals(date);
    }
  }

  private loadTotals(date: string): void {
    this.loading.set(true);
    this.error.set(null);
    this.adminConfigApi
      .getDailyTotals(date || undefined)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (res) => {
          this.summary.set(res);
          if (!date) {
            this.dateForm.controls.date.setValue(res.date, { emitEvent: false });
          }
        },
        error: (err: unknown) => this.error.set(normalizeHttpError(err).message),
      });
  }
}
