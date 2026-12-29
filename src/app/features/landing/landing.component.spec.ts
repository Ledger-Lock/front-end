import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '@ledger-lock/core/services';
import { LandingComponent } from './landing.component';

describe('LandingComponent', () => {
  it('renders Sign in and Create account CTAs for guests', () => {
    TestBed.configureTestingModule({
      imports: [LandingComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: { isAuthenticated: () => false },
        },
      ],
    });

    const fixture = TestBed.createComponent(LandingComponent);
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('Pay every bill. Lock every balance.');
    expect(text).toContain('Sign in');
    expect(text).toContain('Get started');
    expect(text).toContain('Immutable EGP Ledger');
  });

  it('renders Dashboard CTA when user is already authenticated', () => {
    TestBed.configureTestingModule({
      imports: [LandingComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: { isAuthenticated: () => true },
        },
      ],
    });

    const fixture = TestBed.createComponent(LandingComponent);
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('Open Dashboard');
    expect(text).toContain('Go to Dashboard');
  });
});
