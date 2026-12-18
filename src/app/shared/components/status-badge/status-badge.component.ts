import { Component, computed, input } from '@angular/core';

type BadgeTone = 'emerald' | 'amber' | 'rose' | 'blue' | 'neutral';

const TONE_MAP: Record<string, BadgeTone> = {
  COMPLETED: 'emerald',
  VERIFIED: 'emerald',
  SENT: 'emerald',
  ACTIVE: 'emerald',
  TOP_UP: 'emerald',
  REFUND: 'emerald',
  AGENT_COMMISSION: 'emerald',

  FUNDS_HELD: 'amber',
  SENT_TO_BILLER: 'amber',
  UNKNOWN: 'amber',
  PENDING: 'amber',
  REFUND_REQUESTED: 'amber',
  HOLD: 'amber',
  STATUS_MISMATCH: 'amber',
  AMOUNT_MISMATCH: 'amber',

  REJECTED: 'rose',
  FAILED: 'rose',
  UNDELIVERED: 'rose',
  BLOCKED: 'rose',
  MISSING_IN_LEDGERLOCK: 'rose',
  MISSING_IN_BILLER_FILE: 'rose',
  COMMISSION_REVERSAL: 'rose',
  COMMISSION_RECOVERY: 'rose',

  REST_JSON: 'blue',
  SOAP_XML: 'blue',
  ASYNC_REST: 'blue',
  BATCH_CSV: 'blue',
  FEE_REVENUE: 'blue',
  CAPTURE: 'blue',
};

const TONE_CLASSES: Record<BadgeTone, string> = {
  emerald: 'bg-ledger-emerald/15 text-ledger-pine border-ledger-emerald/40',
  amber: 'bg-amber-100 text-amber-900 border-amber-300',
  rose: 'bg-rose-100 text-rose-900 border-rose-300',
  blue: 'bg-link-blue/10 text-link-blue border-link-blue/30',
  neutral: 'bg-canvas-cream text-charcoal border-dust-taupe',
};

@Component({
  selector: 'app-status-badge',
  standalone: true,
  template: `
    <span
      class="inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium tracking-wide uppercase"
      [class]="badgeClasses()"
    >
      {{ formattedLabel() }}
    </span>
  `,
})
export class StatusBadgeComponent {
  readonly status = input.required<string>();
  readonly label = input<string>();

  protected readonly formattedLabel = computed(
    () => this.label() ?? this.status().replaceAll('_', ' '),
  );

  protected readonly badgeClasses = computed(() => {
    const tone = TONE_MAP[this.status().toUpperCase()] ?? 'neutral';
    return TONE_CLASSES[tone];
  });
}
