import {
  ComponentFixture,
  TestBed,
  fakeAsync,
  tick,
} from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of, throwError } from 'rxjs';
import { TranslateModule } from '@ngx-translate/core';

import { VerifyEmailComponent } from './verify-email.component';
import { AuthService } from '../shared/auth.service';

describe('VerifyEmailComponent', () => {
  let component: VerifyEmailComponent;
  let fixture: ComponentFixture<VerifyEmailComponent>;
  let authServiceSpy: jasmine.SpyObj<AuthService>;

  beforeEach(async () => {
    authServiceSpy = jasmine.createSpyObj('AuthService', [
      'verifyEmail',
      'resendCode',
      'getCurrentUser',
    ]);
    authServiceSpy.getCurrentUser.and.returnValue(null);

    await TestBed.configureTestingModule({
      imports: [VerifyEmailComponent, TranslateModule.forRoot()],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: authServiceSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(VerifyEmailComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    component.ngOnDestroy();
  });

  // ── VerifyEmailComponent.countdown_decrementa_cada_segundo ────────────────

  it('countdown_decrementa_cada_segundo', fakeAsync(() => {
    // Given
    fixture.detectChanges(); // triggers ngOnInit → startCountdown

    // When: advance 3 seconds
    tick(3000);

    // Then
    expect(component.resendCountdown()).toBe(57);

    // Cleanup
    tick(60000); // exhaust the interval to avoid leaks
  }));

  // ── VerifyEmailComponent.limpia_interval_en_destroy ───────────────────────

  it('limpia_interval_en_destroy', fakeAsync(() => {
    // Given
    fixture.detectChanges(); // start interval
    tick(5000);
    const countdownBefore = component.resendCountdown();

    // When
    component.ngOnDestroy();
    tick(10000); // additional time after destroy

    // Then: countdown should NOT have changed after destroy
    expect(component.resendCountdown()).toBe(countdownBefore);
  }));

  it('6 digit signals are defined', () => {
    fixture.detectChanges();
    expect(component.digits.length).toBe(6);
    component.ngOnDestroy();
  });

  it('errorMessage starts empty', () => {
    fixture.detectChanges();
    expect(component.errorMessage()).toBe('');
    component.ngOnDestroy();
  });

  it('isLoading starts false', () => {
    fixture.detectChanges();
    expect(component.isLoading()).toBe(false);
    component.ngOnDestroy();
  });

  it('isResending starts false', () => {
    fixture.detectChanges();
    expect(component.isResending()).toBe(false);
    component.ngOnDestroy();
  });

  it('expiryMinutes() and expirySeconds() compute correctly', fakeAsync(() => {
    fixture.detectChanges();
    expect(component.expiryMinutes()).toBe(30);
    expect(typeof component.expirySeconds()).toBe('string');
    component.ngOnDestroy();
  }));

  it('email is loaded from sessionStorage if set', fakeAsync(() => {
    sessionStorage.setItem('codemon_pending_verification_email', 'test@example.com');
    fixture.detectChanges();
    expect(component.email()).toBe('test@example.com');
    sessionStorage.removeItem('codemon_pending_verification_email');
    component.ngOnDestroy();
  }));

  it('email is loaded from currentUser if not in sessionStorage', fakeAsync(() => {
    sessionStorage.removeItem('codemon_pending_verification_email');
    authServiceSpy.getCurrentUser.and.returnValue({ email: 'user@ex.com' } as any);
    fixture.detectChanges();
    expect(component.email()).toBe('user@ex.com');
    component.ngOnDestroy();
  }));
});
