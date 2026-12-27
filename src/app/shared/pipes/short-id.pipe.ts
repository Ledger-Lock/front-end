import { Pipe, PipeTransform } from '@angular/core';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const CATEGORY_LABELS: Record<string, string> = {
  ELECTRICITY: 'Electricity',
  WATER: 'Water',
  MOBILE_TOPUP: 'Mobile Top-Up',
  INTERNET: 'Internet',
};

export function formatShortId(value: string | null | undefined): string {
  if (!value) {
    return '—';
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return '—';
  }

  if (trimmed.startsWith('TOPUP:')) {
    const rest = trimmed.slice('TOPUP:'.length);
    return `Top-Up #${rest.slice(0, 8)}`;
  }

  if (trimmed.startsWith('LL-')) {
    const rest = trimmed.slice('LL-'.length);
    if (UUID_REGEX.test(rest)) {
      return `LL-${rest.slice(0, 8)}`;
    }
    return trimmed;
  }

  if (UUID_REGEX.test(trimmed)) {
    return `#${trimmed.slice(0, 8)}`;
  }

  if (trimmed.length > 24) {
    return `${trimmed.slice(0, 12)}…${trimmed.slice(-4)}`;
  }

  return trimmed;
}

export function isLookupablePaymentRef(value: string | null | undefined): boolean {
  if (!value) {
    return false;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 && !trimmed.startsWith('TOPUP:');
}

export function formatCategoryLabel(category: string | null | undefined): string {
  if (!category) {
    return '—';
  }
  return CATEGORY_LABELS[category.toUpperCase()] ?? category.replaceAll('_', ' ');
}

@Pipe({
  name: 'shortId',
  standalone: true,
})
export class ShortIdPipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    return formatShortId(value);
  }
}
