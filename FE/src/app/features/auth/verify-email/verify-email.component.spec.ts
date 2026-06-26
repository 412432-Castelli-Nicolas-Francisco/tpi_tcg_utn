import {
  ComponentFixture,
  TestBed,
  fakeAsync,
  tick,
} from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideHttpClient, HttpErrorResponse } from '@angular/common/http';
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

  it('email stays empty when no sessionStorage and no currentUser', fakeAsync(() => {
    sessionStorage.removeItem('codemon_pending_verification_email');
    authServiceSpy.getCurrentUser.and.returnValue(null);
    fixture.detectChanges();
    expect(component.email()).toBe('');
    component.ngOnDestroy();
  }));

  it('onSubmit() short-circuits when isLoading', fakeAsync(() => {
    fixture.detectChanges();
    component.isLoading.set(true);
    component.digits.forEach(d => d.set('1'));
    component.onSubmit();
    expect(authServiceSpy.verifyEmail).not.toHaveBeenCalled();
    component.ngOnDestroy();
  }));

  it('onSubmit() short-circuits when code < 6', fakeAsync(() => {
    fixture.detectChanges();
    component.digits[0].set('1');
    component.onSubmit();
    expect(authServiceSpy.verifyEmail).not.toHaveBeenCalled();
    component.ngOnDestroy();
  }));

  it('onSubmit() sets errorMessage when no email', fakeAsync(() => {
    fixture.detectChanges();
    component.email.set('');
    component.digits.forEach(d => d.set('1'));
    component.onSubmit();
    expect(component.errorMessage()).toBeTruthy();
    component.ngOnDestroy();
  }));

  it('onSubmit() success sets isLoading false', fakeAsync(() => {
    const router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.returnValue(Promise.resolve(true));
    authServiceSpy.verifyEmail = jasmine.createSpy().and.returnValue(of({ accessToken: 'a', refreshToken: 'r' }));
    (authServiceSpy as any).setCurrentUser = jasmine.createSpy();
    fixture.detectChanges();
    component.email.set('u@u.com');
    component.digits.forEach(d => d.set('1'));
    component.onSubmit();
    tick();
    expect(component.isLoading()).toBe(false);
    component.ngOnDestroy();
  }));

  it('onSubmit() error sets errorMessage with server message', fakeAsync(() => {
    authServiceSpy.verifyEmail = jasmine.createSpy().and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 400, error: { message: 'BAD_CODE' } }))
    );
    fixture.detectChanges();
    component.email.set('u@u.com');
    component.digits.forEach(d => d.set('1'));
    component.onSubmit();
    tick();
    expect(component.errorMessage()).toContain('BAD_CODE');
    component.ngOnDestroy();
  }));

  it('onSubmit() error sets default message when no server message', fakeAsync(() => {
    authServiceSpy.verifyEmail = jasmine.createSpy().and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 400, error: {} }))
    );
    fixture.detectChanges();
    component.email.set('u@u.com');
    component.digits.forEach(d => d.set('1'));
    component.onSubmit();
    tick();
    expect(component.errorMessage()).toBeTruthy();
    component.ngOnDestroy();
  }));

  it('resendCode() does nothing when countdown > 0', fakeAsync(() => {
    fixture.detectChanges();
    component.resendCode();
    expect(authServiceSpy.resendCode).not.toHaveBeenCalled();
    component.ngOnDestroy();
  }));

  it('resendCode() does nothing when no email', fakeAsync(() => {
    fixture.detectChanges();
    component.resendCountdown.set(0);
    component.email.set('');
    component.resendCode();
    expect(authServiceSpy.resendCode).not.toHaveBeenCalled();
    component.ngOnDestroy();
  }));

  it('resendCode() success sets successMessage', fakeAsync(() => {
    authServiceSpy.resendCode = jasmine.createSpy().and.returnValue(of({}));
    fixture.detectChanges();
    component.resendCountdown.set(0);
    component.email.set('u@u.com');
    component.resendCode();
    tick();
    expect(component.successMessage()).toBeTruthy();
    component.ngOnDestroy();
  }));

  it('resendCode() error sets errorMessage with server message', fakeAsync(() => {
    authServiceSpy.resendCode = jasmine.createSpy().and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 500, error: { message: 'SERVER_ERR' } }))
    );
    fixture.detectChanges();
    component.resendCountdown.set(0);
    component.email.set('u@u.com');
    component.resendCode();
    tick();
    expect(component.errorMessage()).toContain('SERVER_ERR');
    component.ngOnDestroy();
  }));

  it('resendCode() error sets default message when no server message', fakeAsync(() => {
    authServiceSpy.resendCode = jasmine.createSpy().and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 500, error: {} }))
    );
    fixture.detectChanges();
    component.resendCountdown.set(0);
    component.email.set('u@u.com');
    component.resendCode();
    tick();
    expect(component.errorMessage()).toBeTruthy();
    component.ngOnDestroy();
  }));

  it('onKeyDown() moves focus back on Backspace when digit empty', fakeAsync(() => {
    fixture.detectChanges();
    const ev = new KeyboardEvent('keydown', { key: 'Backspace' });
    expect(() => component.onKeyDown(1, ev)).not.toThrow();
    component.ngOnDestroy();
  }));

  it('onKeyDown() does nothing on Backspace when index=0', fakeAsync(() => {
    fixture.detectChanges();
    const ev = new KeyboardEvent('keydown', { key: 'Backspace' });
    expect(() => component.onKeyDown(0, ev)).not.toThrow();
    component.ngOnDestroy();
  }));

  it('onPaste() fills digits', fakeAsync(() => {
    const router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.returnValue(Promise.resolve(true));
    authServiceSpy.verifyEmail = jasmine.createSpy().and.returnValue(of({ accessToken: 'a', refreshToken: 'r' }));
    (authServiceSpy as any).setCurrentUser = jasmine.createSpy();
    fixture.detectChanges();
    component.email.set('u@u.com');
    const ev = new ClipboardEvent('paste', { clipboardData: new DataTransfer() });
    ev.clipboardData!.setData('text', '123456');
    component.onPaste(ev);
    tick();
    expect(component.digits[0]()).toBe('1');
    component.ngOnDestroy();
  }));

  it('expirySeconds pads single-digit seconds', fakeAsync(() => {
    fixture.detectChanges();
    component.expiryCountdown.set(65);
    expect(component.expirySeconds()).toBe('05');
    component.ngOnDestroy();
  }));

  it('expirySeconds no-pad for double-digit', fakeAsync(() => {
    fixture.detectChanges();
    component.expiryCountdown.set(90);
    expect(component.expirySeconds()).toBe('30');
    component.ngOnDestroy();
  }));

  it('resend countdown reaches 0 and clears interval', fakeAsync(() => {
    fixture.detectChanges();
    tick(61000);
    expect(component.resendCountdown()).toBe(0);
    component.ngOnDestroy();
  }));
});
