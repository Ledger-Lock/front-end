import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { BehaviorSubject, of, throwError } from 'rxjs';
import { ApiError, BillerDto, ServiceDto } from '@ledger-lock/core/models';
import { CatalogApiService, ToastService } from '@ledger-lock/core/services';
import { BillerCatalogComponent } from './biller-catalog.component';

function buildBillers(): BillerDto[] {
  return [
    {
      id: 'b-1',
      code: 'ELECTRO_CAIRO',
      name: 'ElectroCo',
      protocol: 'REST_JSON',
      active: true,
      services: [
        {
          code: 'ELEC_BILL',
          name: 'Electricity Bill',
          minAmount: 5,
          maxAmount: 10000,
          active: true,
          fields: [{ name: 'meterNumber', label: 'Meter Number', required: true }],
        },
      ],
    },
  ];
}

describe('BillerCatalogComponent', () => {
  function setup(
    options: {
      initialParams?: Record<string, string>;
      listAllBillers?: () => ReturnType<CatalogApiService['listAllBillers']>;
    } = {},
  ) {
    const queryParamSubject = new BehaviorSubject(convertToParamMap(options.initialParams ?? {}));
    const listAllSpy = vi.fn(options.listAllBillers ?? (() => of(buildBillers())));
    const createBillerSpy = vi.fn((payload) =>
      of({
        id: 'b-2',
        code: payload.code,
        name: payload.name,
        protocol: payload.protocol,
        active: true,
        services: [],
      } satisfies BillerDto),
    );
    const updateBillerSpy = vi.fn((code: string, payload) =>
      of({
        id: 'b-1',
        code,
        name: payload.name,
        protocol: payload.protocol,
        active: true,
        services: [],
      } satisfies BillerDto),
    );
    const enableSpy = vi.fn((code: string) =>
      of({ ...buildBillers()[0], code, active: true } satisfies BillerDto),
    );
    const disableSpy = vi.fn((code: string) =>
      of({ ...buildBillers()[0], code, active: false } satisfies BillerDto),
    );
    const addServiceSpy = vi.fn((_code: string, svc: ServiceDto) => of(svc));
    const toastSpy = {
      success: vi.fn(),
      error: vi.fn(),
      info: vi.fn(),
    };

    TestBed.configureTestingModule({
      imports: [BillerCatalogComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            queryParamMap: queryParamSubject.asObservable(),
            snapshot: { queryParamMap: queryParamSubject.value },
          },
        },
        {
          provide: CatalogApiService,
          useValue: {
            listAllBillers: listAllSpy,
            createBiller: createBillerSpy,
            updateBiller: updateBillerSpy,
            enableBiller: enableSpy,
            disableBiller: disableSpy,
            addService: addServiceSpy,
          },
        },
        {
          provide: ToastService,
          useValue: toastSpy,
        },
      ],
    });

    const router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockImplementation((_commands, extras) => {
      if (extras?.queryParams) {
        const current = queryParamSubject.value.keys.reduce<Record<string, string>>((acc, key) => {
          const val = queryParamSubject.value.get(key);
          if (val !== null) {
            acc[key] = val;
          }
          return acc;
        }, {});
        for (const [k, v] of Object.entries(extras.queryParams)) {
          if (v === null || v === undefined || v === '') {
            delete current[k];
          } else {
            current[k] = String(v);
          }
        }
        queryParamSubject.next(convertToParamMap(current));
      }
      return Promise.resolve(true);
    });

    const fixture = TestBed.createComponent(BillerCatalogComponent);
    fixture.detectChanges();

    return {
      fixture,
      listAllSpy,
      createBillerSpy,
      updateBillerSpy,
      enableSpy,
      disableSpy,
      addServiceSpy,
      toastSpy,
    };
  }

  it('loads all billers, retries on error, and toggles active status', () => {
    let shouldFail = true;
    const { fixture, listAllSpy, disableSpy } = setup({
      listAllBillers: () =>
        shouldFail ? throwError(() => new ApiError(503, 'Admin catalog down')) : of(buildBillers()),
    });

    expect(fixture.nativeElement.textContent).toContain('Admin catalog down');
    shouldFail = false;

    const retryBtn = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('Retry'));
    retryBtn?.click();
    fixture.detectChanges();

    expect(listAllSpy).toHaveBeenCalledTimes(2);
    expect(fixture.nativeElement.textContent).toContain('ElectroCo');

    const disableBtn = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('Disable'));
    disableBtn?.click();
    fixture.detectChanges();

    expect(disableSpy).toHaveBeenCalledWith('ELECTRO_CAIRO');
    expect(fixture.nativeElement.textContent).toContain('INACTIVE');
  });

  it('creates a new biller via ?modal=create-biller dialog', () => {
    const { fixture, createBillerSpy, toastSpy } = setup({
      initialParams: { modal: 'create-biller' },
    });

    const dialog = fixture.nativeElement.querySelector('dialog') as HTMLElement;
    expect(dialog).toBeTruthy();

    const codeInput = dialog.querySelector('input[formControlName="code"]') as HTMLInputElement;
    codeInput.value = 'NETCO';
    codeInput.dispatchEvent(new Event('input'));

    const nameInput = dialog.querySelector('input[formControlName="name"]') as HTMLInputElement;
    nameInput.value = 'NetCo Fiber';
    nameInput.dispatchEvent(new Event('input'));

    const protocolTrigger = dialog.querySelector(
      'button[aria-label="Select protocol"]',
    ) as HTMLButtonElement;
    protocolTrigger.click();
    fixture.detectChanges();
    const batchOption = Array.from(
      dialog.querySelectorAll('button[role="menuitemradio"]') as NodeListOf<HTMLButtonElement>,
    ).find((o) => o.textContent?.includes('BATCH_CSV'));
    batchOption?.click();
    fixture.detectChanges();

    const submitBtn = dialog.querySelector('button[type="submit"]') as HTMLButtonElement;
    submitBtn.click();
    fixture.detectChanges();

    expect(createBillerSpy).toHaveBeenCalledWith({
      code: 'NETCO',
      name: 'NetCo Fiber',
      protocol: 'BATCH_CSV',
    });
    expect(toastSpy.success).toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('dialog')).toBeNull();
  });

  it('adds a service to a biller via ?modal=add-service dialog', () => {
    const { fixture, addServiceSpy, toastSpy } = setup({
      initialParams: { modal: 'add-service', biller: 'ELECTRO_CAIRO' },
    });

    const dialog = fixture.nativeElement.querySelector('dialog') as HTMLElement;
    expect(dialog).toBeTruthy();

    const svcCode = dialog.querySelector('input[formControlName="code"]') as HTMLInputElement;
    svcCode.value = 'HOME_METER';
    svcCode.dispatchEvent(new Event('input'));

    const svcName = dialog.querySelector('input[formControlName="name"]') as HTMLInputElement;
    svcName.value = 'Home Meter';
    svcName.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const submitBtn = dialog.querySelector('button[type="submit"]') as HTMLButtonElement;
    submitBtn.click();
    fixture.detectChanges();

    expect(addServiceSpy).toHaveBeenCalledWith('ELECTRO_CAIRO', {
      code: 'HOME_METER',
      name: 'Home Meter',
      minAmount: 5,
      maxAmount: 10000,
      active: true,
      fields: [{ name: 'accountNumber', label: 'Account Number', required: true }],
    });
    expect(toastSpy.success).toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('dialog')).toBeNull();
  });

  it('edits an existing biller via Edit button and updateBiller', () => {
    const { fixture, updateBillerSpy, toastSpy } = setup();

    const editBtn = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.trim() === 'Edit');
    editBtn?.click();
    fixture.detectChanges();

    const dialog = fixture.nativeElement.querySelector('dialog') as HTMLElement;
    expect(dialog).toBeTruthy();

    const nameInput = dialog.querySelector('input[formControlName="name"]') as HTMLInputElement;
    nameInput.value = 'ElectroCo Updated';
    nameInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const submitBtn = dialog.querySelector('button[type="submit"]') as HTMLButtonElement;
    submitBtn.click();
    fixture.detectChanges();

    expect(updateBillerSpy).toHaveBeenCalledWith('ELECTRO_CAIRO', {
      code: 'ELECTRO_CAIRO',
      name: 'ElectroCo Updated',
      protocol: 'REST_JSON',
    });
    expect(toastSpy.success).toHaveBeenCalled();
  });

  it('filters billers by search query and active/inactive status', () => {
    const { fixture } = setup();

    const searchInput = fixture.nativeElement.querySelector(
      'input[aria-label="Search billers and services"]',
    ) as HTMLInputElement;
    expect(searchInput).toBeTruthy();

    searchInput.value = 'nonexistent';
    searchInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No matching billers');

    const clearBtn = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((b) => b.textContent?.includes('Clear filters'));
    clearBtn?.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('ElectroCo');

    fixture.componentInstance['setStatusFilter']('inactive');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No matching billers');

    fixture.componentInstance['setStatusFilter']('active');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('ElectroCo');
  });
});
