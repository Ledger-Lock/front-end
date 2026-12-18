import { Pipe, PipeTransform } from '@angular/core';

const EGP_NUMBER_FORMATTER = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

@Pipe({
  name: 'egpCurrency',
  standalone: true,
})
export class EgpCurrencyPipe implements PipeTransform {
  transform(value: number | string | null | undefined, showCode = true): string {
    if (value === null || value === undefined || value === '') {
      return showCode ? 'EGP 0.00' : '0.00';
    }

    const numeric = typeof value === 'number' ? value : Number(String(value).trim());
    if (!Number.isFinite(numeric)) {
      return showCode ? 'EGP 0.00' : '0.00';
    }

    const formatted = EGP_NUMBER_FORMATTER.format(numeric);
    return showCode ? `EGP ${formatted}` : formatted;
  }
}
