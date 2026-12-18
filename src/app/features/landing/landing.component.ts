import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services';
import { BrandLogoComponent } from '../../shared/components/brand-logo/brand-logo.component';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge/status-badge.component';

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [RouterLink, BrandLogoComponent, IconComponent, StatusBadgeComponent],
  template: `
    <div class="min-h-screen flex flex-col bg-canvas-cream text-ink-black">
      <!-- Floating Pill Navigation -->
      <header class="sticky top-4 z-30 mx-auto w-full max-w-7xl px-4 sm:px-6">
        <nav
          aria-label="Landing navigation"
          class="floating-nav-pill flex items-center justify-between gap-4 px-5 py-3 md:px-10"
        >
          <a routerLink="/" aria-label="Ledger Lock home" class="flex items-center">
            <app-brand-logo />
          </a>

          <div class="hidden items-center gap-8 text-sm font-medium text-ink-black md:flex">
            <a href="#features" class="inline-flex min-h-11 items-center hover:opacity-70">
              Platform
            </a>
            <a href="#how-it-works" class="inline-flex min-h-11 items-center hover:opacity-70">
              How it works
            </a>
            <a href="#security" class="inline-flex min-h-11 items-center hover:opacity-70">
              Reliability
            </a>
          </div>

          <div class="flex items-center gap-3">
            @if (authService.isAuthenticated()) {
              <a routerLink="/dashboard" class="btn-ink-pill min-h-11">
                <span>Open Dashboard</span>
                <app-icon name="arrow-right" [size]="16" />
              </a>
            } @else {
              <a routerLink="/login" class="btn-outlined-pill min-h-11 px-4 text-sm">Sign in</a>
              <a routerLink="/register" class="btn-ink-pill min-h-11 px-5 text-sm">
                Create account
              </a>
            }
          </div>
        </nav>
      </header>

      <main class="mx-auto w-full max-w-7xl flex-1 px-4 pt-10 pb-20 sm:px-6">
        <!-- Stadium Hero with Product Preview -->
        <section
          class="surface-stadium relative flex min-h-[calc(100svh-7.5rem)] items-center overflow-hidden bg-lifted-cream p-8 md:p-14 card-halo"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 800 220"
            fill="none"
            class="pointer-events-none absolute -top-6 -right-16 h-56 w-[46rem] opacity-65"
          >
            <path
              d="M 20 190 C 210 20, 520 10, 790 120"
              stroke="var(--color-ledger-emerald)"
              stroke-width="1.25"
              stroke-linecap="round"
            />
          </svg>

          <div class="relative z-10 grid w-full gap-10 lg:grid-cols-12 lg:items-center">
            <div class="lg:col-span-7">
              <span class="eyebrow-label">EGP Digital Wallet &amp; Bill Payments</span>
              <h1
                class="mt-5 text-4xl font-medium tracking-[-0.02em] text-ink-black sm:text-5xl lg:text-h1"
              >
                Pay every bill. Lock every balance.
              </h1>
              <p class="mt-5 max-w-xl text-body-paragraph text-granite">
                Ledger Lock brings together an append-only digital ledger, real-time biller quotes,
                and idempotent payment settlement for customers, retail agents, and operations
                teams.
              </p>

              <div class="mt-8 flex flex-wrap items-center gap-4">
                @if (authService.isAuthenticated()) {
                  <a routerLink="/dashboard" class="btn-ink-pill min-h-11">
                    <span>Go to Dashboard</span>
                    <app-icon name="arrow-right" [size]="16" />
                  </a>
                } @else {
                  <a routerLink="/register" class="btn-ink-pill min-h-11">
                    <span>Get started</span>
                    <app-icon name="arrow-right" [size]="16" />
                  </a>
                  <a routerLink="/login" class="btn-outlined-pill min-h-11">Sign in</a>
                }
              </div>
            </div>

            <!-- Live Product Preview Card -->
            <div class="lg:col-span-5">
              <div
                class="rounded-[28px] border border-dust-taupe/80 bg-canvas-cream/85 p-6 space-y-4"
              >
                <div class="flex items-center justify-between">
                  <span class="eyebrow-label">Wallet Snapshot</span>
                  <app-status-badge status="COMPLETED" label="VERIFIED" />
                </div>

                <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
                  <div class="rounded-[20px] bg-white p-4 border border-dust-taupe/60">
                    <div class="text-xs font-medium uppercase tracking-wider text-slate-gray">
                      Available Balance
                    </div>
                    <div class="tabular-nums mt-1 font-mono text-2xl font-medium text-ink-black">
                      EGP 4,850.00
                    </div>
                  </div>
                  <div class="rounded-[20px] bg-white p-4 border border-dust-taupe/60">
                    <div class="flex items-center justify-between text-xs text-slate-gray">
                      <span>ElectroCo &middot; Electricity</span>
                      <app-status-badge status="FUNDS_HELD" />
                    </div>
                    <div class="tabular-nums mt-1 font-mono text-lg font-medium text-charcoal">
                      EGP 352.50
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- Platform Capabilities -->
        <section id="features" class="mt-14">
          <div class="mb-8">
            <span class="eyebrow-label">Platform Capabilities</span>
            <h2 class="mt-3 text-3xl font-medium tracking-[-0.02em] text-ink-black sm:text-h2">
              Built around financial integrity
            </h2>
          </div>

          <div class="grid gap-6 md:grid-cols-3">
            <article class="surface-stadium border border-dust-taupe/70 bg-lifted-cream p-7">
              <div
                class="flex h-11 w-11 items-center justify-center rounded-full bg-canvas-cream text-ink-black"
              >
                <app-icon name="wallet" [size]="20" />
              </div>
              <h3 class="mt-5 text-xl font-medium tracking-[-0.01em] text-ink-black">
                Immutable EGP Ledger
              </h3>
              <p class="mt-2 text-sm text-granite">
                Every top-up, hold, release, capture, and refund is recorded as an append-only
                ledger entry with pessimistic wallet locking.
              </p>
            </article>

            <article class="surface-stadium border border-dust-taupe/70 bg-lifted-cream p-7">
              <div
                class="flex h-11 w-11 items-center justify-center rounded-full bg-canvas-cream text-ink-black"
              >
                <app-icon name="receipt" [size]="20" />
              </div>
              <h3 class="mt-5 text-xl font-medium tracking-[-0.01em] text-ink-black">
                Idempotent Bill Payments
              </h3>
              <p class="mt-2 text-sm text-granite">
                Inquire live biller amounts with transparent fee quotes and execute payments safely
                using client-scoped idempotency keys.
              </p>
            </article>

            <article class="surface-stadium border border-dust-taupe/70 bg-lifted-cream p-7">
              <div
                class="flex h-11 w-11 items-center justify-center rounded-full bg-canvas-cream text-ink-black"
              >
                <app-icon name="file-spreadsheet" [size]="20" />
              </div>
              <h3 class="mt-5 text-xl font-medium tracking-[-0.01em] text-ink-black">
                Settlement Reconciliation
              </h3>
              <p class="mt-2 text-sm text-granite">
                Support and admin teams verify daily biller CSV files, resolve refunds with audit
                reasons, and manage biller catalogs.
              </p>
            </article>
          </div>
        </section>

        <!-- How It Works -->
        <section
          id="how-it-works"
          class="surface-stadium mt-14 border border-dust-taupe/70 bg-lifted-cream p-8 md:p-12"
        >
          <span class="eyebrow-label">How It Works</span>
          <h2 class="mt-3 text-3xl font-medium tracking-[-0.02em] text-ink-black sm:text-h2">
            Three steps from top-up to settled receipt
          </h2>

          <div class="mt-8 grid gap-6 md:grid-cols-3">
            <div class="rounded-[24px] bg-canvas-cream/80 p-6">
              <span class="font-mono text-xs font-semibold text-ledger-emerald-dark">01</span>
              <h3 class="mt-2 text-lg font-medium text-ink-black">Fund your wallet</h3>
              <p class="mt-1.5 text-sm text-granite">
                Top up in EGP via card simulation or authorized retail agent cash-in.
              </p>
            </div>
            <div class="rounded-[24px] bg-canvas-cream/80 p-6">
              <span class="font-mono text-xs font-semibold text-ledger-emerald-dark">02</span>
              <h3 class="mt-2 text-lg font-medium text-ink-black">Inquire &amp; confirm fee</h3>
              <p class="mt-1.5 text-sm text-granite">
                Select a biller, enter meter or account details, and review exact fee totals.
              </p>
            </div>
            <div class="rounded-[24px] bg-canvas-cream/80 p-6">
              <span class="font-mono text-xs font-semibold text-ledger-emerald-dark">03</span>
              <h3 class="mt-2 text-lg font-medium text-ink-black">Track full lifecycle</h3>
              <p class="mt-1.5 text-sm text-granite">
                Inspect state transitions, immutable ledger postings, and SMS/push delivery logs.
              </p>
            </div>
          </div>
        </section>

        <!-- Security & Reliability -->
        <section id="security" class="mt-14 grid gap-6 md:grid-cols-2">
          <div class="surface-stadium border border-dust-taupe/70 bg-lifted-cream p-8">
            <span class="eyebrow-label">Fraud &amp; Velocity Protection</span>
            <h3 class="mt-3 text-2xl font-medium tracking-[-0.01em] text-ink-black">
              Tiered daily limits &amp; automatic safeguards
            </h3>
            <p class="mt-2 text-sm text-granite">
              BASIC accounts support up to EGP 5,000.00 daily; VERIFIED accounts unlock EGP
              30,000.00 daily with velocity monitoring and support compliance controls.
            </p>
          </div>
          <div class="surface-stadium border border-dust-taupe/70 bg-lifted-cream p-8">
            <span class="eyebrow-label">Audit Trail</span>
            <h3 class="mt-3 text-2xl font-medium tracking-[-0.01em] text-ink-black">
              Every state change is traceable
            </h3>
            <p class="mt-2 text-sm text-granite">
              Refund requests, support approvals, and account lifecycle actions capture mandatory
              audit reasons and immutable payment transition records.
            </p>
          </div>
        </section>
      </main>

      <!-- Warm Ink Black Footer -->
      <footer class="bg-ink-black px-6 pt-12 pb-14 text-white">
        <div class="mx-auto max-w-7xl">
          <div class="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <h2 class="max-w-lg text-2xl font-medium tracking-[-0.02em] text-white sm:text-h2">
              Built for reliable digital payments.
            </h2>
            <div class="flex flex-wrap gap-6 text-footer-link text-white/80">
              <a routerLink="/login" class="transition-colors hover:text-white">Sign in</a>
              <a routerLink="/register" class="transition-colors hover:text-white"
                >Create account</a
              >
              <a href="#features" class="transition-colors hover:text-white">Platform</a>
              <a href="#security" class="transition-colors hover:text-white">Reliability</a>
            </div>
          </div>
          <div
            class="mt-8 flex flex-col gap-3 border-t border-white/20 pt-6 text-footer-link text-white/60 sm:flex-row sm:items-center sm:justify-between"
          >
            <span>&copy; 2026 Ledger Lock. All rights reserved.</span>
            <span>EGP Digital Wallet &amp; Bill Payments</span>
          </div>
        </div>
      </footer>
    </div>
  `,
})
export class LandingComponent {
  protected readonly authService = inject(AuthService);
}
