import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup } from '@angular/forms';
import { PagedAccountsResponse } from '@ledger-lock/core/models';
import { AccountDirectoryComponent } from './account-directory.component';

describe('AccountDirectoryComponent', () => {
  function setup(
    overrides: {
      directory?: PagedAccountsResponse | null;
      loading?: boolean;
      error?: string | null;
    } = {},
  ) {
    const filterForm = new FormGroup({
      query: new FormControl(''),
      role: new FormControl(''),
    });

    const fixture = TestBed.createComponent(AccountDirectoryComponent);
    fixture.componentRef.setInput('filterForm', filterForm);
    fixture.componentRef.setInput('roleOptions', [{ value: '', label: 'All roles' }]);
    fixture.componentRef.setInput('directory', overrides.directory ?? null);
    fixture.componentRef.setInput('loading', overrides.loading ?? false);
    fixture.componentRef.setInput('error', overrides.error ?? null);
    fixture.detectChanges();
    return fixture;
  }

  it('renders account rows, blocked badge, pagination, and emits actions', () => {
    const account = {
      id: '11111111-1111-1111-1111-111111111111',
      role: 'CUSTOMER' as const,
      verificationLevel: 'VERIFIED' as const,
      active: true,
      manuallyBlocked: true,
      velocityBlockedUntil: null,
      fullName: 'Nadia Hassan',
      email: 'nadia@ledgerlock.app',
      phoneNumber: '+201001234567',
    };

    const fixture = setup({
      directory: {
        items: [account],
        page: 0,
        size: 10,
        totalElements: 12,
        totalPages: 2,
      },
    });

    const selected: unknown[] = [];
    const copied: string[] = [];
    const pages: number[] = [];
    fixture.componentInstance.accountSelected.subscribe((a) => selected.push(a));
    fixture.componentInstance.userIdCopied.subscribe((id) => copied.push(id));
    fixture.componentInstance.pageChanged.subscribe((p) => pages.push(p));

    expect(fixture.nativeElement.textContent).toContain('Nadia Hassan');
    expect(fixture.nativeElement.textContent).toContain('BLOCKED');

    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    );
    buttons.find((b) => b.textContent?.includes('Inspect'))?.click();
    expect(selected).toEqual([account]);

    const copyBtn = fixture.nativeElement.querySelector(
      'button[aria-label="Copy user UUID"]',
    ) as HTMLButtonElement;
    copyBtn.click();
    expect(copied).toEqual([account.id]);

    buttons.find((b) => b.textContent?.trim() === 'Next')?.click();
    expect(pages).toEqual([1]);
  });

  it('renders error alert with retry and loading skeleton', () => {
    const errFixture = setup({ error: 'Directory unavailable' });
    const retried: boolean[] = [];
    errFixture.componentInstance.retried.subscribe(() => retried.push(true));

    expect(errFixture.nativeElement.textContent).toContain('Directory unavailable');
    const retryBtn = Array.from(
      errFixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('Retry'));
    retryBtn?.click();
    expect(retried).toEqual([true]);

    const loadFixture = setup({ loading: true });
    expect(loadFixture.nativeElement.querySelectorAll('.animate-pulse').length).toBe(3);
  });
});
