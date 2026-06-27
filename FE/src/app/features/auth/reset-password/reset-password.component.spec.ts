import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { ResetPasswordComponent } from './reset-password.component';
import { AuthService, PENDING_RESET_EMAIL_KEY } from '../shared/auth.service';
import { Router, provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';

describe('ResetPasswordComponent', () => {
  let fixture: ComponentFixture<ResetPasswordComponent>;
  let component: ResetPasswordComponent;
  let authSpy: jasmine.SpyObj<AuthService>;
  let router: Router;

  function setup(storedEmail: string | null) {
    spyOn(sessionStorage, 'getItem').and.callFake((key: string) => {
      if (key === PENDING_RESET_EMAIL_KEY) return storedEmail;
      return null;
    });

    authSpy = jasmine.createSpyObj('AuthService', [
      'verifyResetCode', 'resetPassword', 'forgotPassword',
    ]);

    TestBed.configureTestingModule({
      imports: [ResetPasswordComponent],
      providers: [
        provideRouter([]),
        provideTranslateService(),
        { provide: AuthService, useValue: authSpy },
      ],
    });

    fixture = TestBed.createComponent(ResetPasswordComponent);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.returnValue(Promise.resolve(true));
  }

  afterEach(() => {
    sessionStorage.removeItem(PENDING_RESET_EMAIL_KEY);
    component.ngOnDestroy();
  });

  it('should be created', () => {
    setup('test@test.com');
    fixture.detectChanges();
    expect(component).toBeTruthy();
  });

  it('redirects to forgot-password when no email stored', () => {
    setup(null);
    fixture.detectChanges();
    expect(router.navigate).toHaveBeenCalledWith(['/auth/forgot-password']);
  });

  it('sets email from sessionStorage', () => {
    setup('me@test.com');
    fixture.detectChanges();
    expect(component.email()).toBe('me@test.com');
  });

  it('expiryMinutes and expirySeconds are computed', () => {
    setup('me@test.com');
    fixture.detectChanges();
    expect(typeof component.expiryMinutes()).toBe('number');
    expect(typeof component.expirySeconds()).toBe('string');
  });

  it('passwordMismatch is false when passwords match', () => {
    setup('me@test.com');
    fixture.detectChanges();
    component.newPassword.set('abc123');
    component.confirmPassword.set('abc123');
    expect(component.passwordMismatch()).toBe(false);
  });

  it('passwordMismatch is true when passwords differ', () => {
    setup('me@test.com');
    fixture.detectChanges();
    component.newPassword.set('abc');
    component.confirmPassword.set('xyz');
    expect(component.passwordMismatch()).toBe(true);
  });

  it('verifyCode() calls authService.verifyResetCode', () => {
    setup('me@test.com');
    fixture.detectChanges();
    authSpy.verifyResetCode.and.returnValue(of({ message: 'ok' } as any));
    component.digits.forEach(d => d.set('1'));
    component.verifyCode();
    expect(authSpy.verifyResetCode).toHaveBeenCalled();
  });

  it('verifyCode() sets errorMessage on error', () => {
    setup('me@test.com');
    fixture.detectChanges();
    authSpy.verifyResetCode.and.returnValue(throwError(() => new HttpErrorResponse({ status: 400 })));
    component.digits.forEach(d => d.set('1'));
    component.verifyCode();
    expect(component.errorMessage()).toBeTruthy();
  });

  it('onSubmit() does nothing when loading', () => {
    setup('me@test.com');
    fixture.detectChanges();
    component.isLoading.set(true);
    component.onSubmit();
    expect(authSpy.resetPassword).not.toHaveBeenCalled();
  });

  it('resendCode() does nothing when countdown > 0', () => {
    setup('me@test.com');
    fixture.detectChanges();
    component.resendCode();
    expect(authSpy.forgotPassword).not.toHaveBeenCalled();
  });

  it('codeVerified starts false', () => {
    setup('me@test.com');
    fixture.detectChanges();
    expect(component.codeVerified()).toBe(false);
  });

  it('isResending starts false', () => {
    setup('me@test.com');
    fixture.detectChanges();
    expect(component.isResending()).toBe(false);
  });

  it('successMessage starts empty', () => {
    setup('me@test.com');
    fixture.detectChanges();
    expect(component.successMessage()).toBe('');
  });

  it('digits array has 6 entries', () => {
    setup('me@test.com');
    fixture.detectChanges();
    expect(component.digits.length).toBe(6);
  });

  it('newPassword and confirmPassword start empty', () => {
    setup('me@test.com');
    fixture.detectChanges();
    expect(component.newPassword()).toBe('');
    expect(component.confirmPassword()).toBe('');
  });

  it('onSubmit() does nothing when passwords mismatch', () => {
    setup('me@test.com');
    fixture.detectChanges();
    component.codeVerified.set(true);
    component.newPassword.set('abc');
    component.confirmPassword.set('xyz');
    component.onSubmit();
    expect(authSpy.resetPassword).not.toHaveBeenCalled();
  });

  it('onSubmit() sets error when no newPassword', () => {
    setup('me@test.com');
    fixture.detectChanges();
    component.codeVerified.set(true);
    component.newPassword.set('');
    component.onSubmit();
    expect(component.errorMessage()).toBeTruthy();
    expect(authSpy.resetPassword).not.toHaveBeenCalled();
  });

  it('onSubmit() sets error when password too short', () => {
    setup('me@test.com');
    fixture.detectChanges();
    component.codeVerified.set(true);
    component.newPassword.set('abc');
    component.confirmPassword.set('abc');
    component.onSubmit();
    expect(component.errorMessage()).toBeTruthy();
  });

  it('onSubmit() success navigates', fakeAsync(() => {
    setup('me@test.com');
    authSpy.resetPassword.and.returnValue(of(void 0 as any));
    fixture.detectChanges();
    component.codeVerified.set(true);
    component.newPassword.set('Password1!');
    component.confirmPassword.set('Password1!');
    component.digits.forEach(d => d.set('1'));
    component.onSubmit();
    tick();
    expect(router.navigate).toHaveBeenCalledWith(['/auth/login'], jasmine.any(Object));
  }));

  it('onSubmit() error CODE_EXPIRED sets message', fakeAsync(() => {
    setup('me@test.com');
    authSpy.resetPassword.and.returnValue(throwError(() => new HttpErrorResponse({ status: 400, error: { message: 'CODE_EXPIRED' } })));
    fixture.detectChanges();
    component.codeVerified.set(true);
    component.newPassword.set('Password1!');
    component.confirmPassword.set('Password1!');
    component.digits.forEach(d => d.set('1'));
    component.onSubmit();
    tick();
    expect(component.errorMessage()).toContain('expired');
  }));

  it('onSubmit() error TOO_MANY_ATTEMPTS sets message', fakeAsync(() => {
    setup('me@test.com');
    authSpy.resetPassword.and.returnValue(throwError(() => new HttpErrorResponse({ status: 400, error: { message: 'TOO_MANY_ATTEMPTS' } })));
    fixture.detectChanges();
    component.codeVerified.set(true);
    component.newPassword.set('Password1!');
    component.confirmPassword.set('Password1!');
    component.digits.forEach(d => d.set('1'));
    component.onSubmit();
    tick();
    expect(component.errorMessage()).toContain('attempts');
  }));

  it('onSubmit() error generic sets message', fakeAsync(() => {
    setup('me@test.com');
    authSpy.resetPassword.and.returnValue(throwError(() => new HttpErrorResponse({ status: 400, error: {} })));
    fixture.detectChanges();
    component.codeVerified.set(true);
    component.newPassword.set('Password1!');
    component.confirmPassword.set('Password1!');
    component.digits.forEach(d => d.set('1'));
    component.onSubmit();
    tick();
    expect(component.errorMessage()).toBeTruthy();
  }));

  it('verifyCode() CODE_EXPIRED sets message', fakeAsync(() => {
    setup('me@test.com');
    authSpy.verifyResetCode.and.returnValue(throwError(() => new HttpErrorResponse({ status: 400, error: { message: 'CODE_EXPIRED' } })));
    fixture.detectChanges();
    component.digits.forEach(d => d.set('1'));
    component.verifyCode();
    tick();
    expect(component.errorMessage()).toContain('expired');
  }));

  it('verifyCode() TOO_MANY_ATTEMPTS sets message', fakeAsync(() => {
    setup('me@test.com');
    authSpy.verifyResetCode.and.returnValue(throwError(() => new HttpErrorResponse({ status: 400, error: { message: 'TOO_MANY_ATTEMPTS' } })));
    fixture.detectChanges();
    component.digits.forEach(d => d.set('1'));
    component.verifyCode();
    tick();
    expect(component.errorMessage()).toContain('attempts');
  }));

  it('verifyCode() generic error sets invalid-code message', fakeAsync(() => {
    setup('me@test.com');
    authSpy.verifyResetCode.and.returnValue(throwError(() => new HttpErrorResponse({ status: 400, error: {} })));
    fixture.detectChanges();
    component.digits.forEach(d => d.set('1'));
    component.verifyCode();
    tick();
    expect(component.errorMessage()).toContain('Invalid');
  }));

  it('resendCode() success sets successMessage', fakeAsync(() => {
    setup('me@test.com');
    authSpy.forgotPassword.and.returnValue(of(void 0 as any));
    fixture.detectChanges();
    component.resendCountdown.set(0);
    component.resendCode();
    tick();
    expect(component.successMessage()).toBeTruthy();
  }));

  it('resendCode() error sets errorMessage with server message', fakeAsync(() => {
    setup('me@test.com');
    authSpy.forgotPassword.and.returnValue(throwError(() => new HttpErrorResponse({ status: 500, error: { message: 'FAIL' } })));
    fixture.detectChanges();
    component.resendCountdown.set(0);
    component.resendCode();
    tick();
    expect(component.errorMessage()).toContain('FAIL');
  }));

  it('resendCode() error sets default message when no server message', fakeAsync(() => {
    setup('me@test.com');
    authSpy.forgotPassword.and.returnValue(throwError(() => new HttpErrorResponse({ status: 500, error: {} })));
    fixture.detectChanges();
    component.resendCountdown.set(0);
    component.resendCode();
    tick();
    expect(component.errorMessage()).toBeTruthy();
  }));

  it('resendCode() no-ops when email empty', fakeAsync(() => {
    setup(null);
    fixture.detectChanges();
    component.resendCountdown.set(0);
    // email stays empty since no stored email and redirected
    component.resendCode();
    expect(authSpy.forgotPassword).not.toHaveBeenCalled();
  }));

  it('onKeyDown() Backspace moves to previous', fakeAsync(() => {
    setup('me@test.com');
    fixture.detectChanges();
    const ev = new KeyboardEvent('keydown', { key: 'Backspace' });
    expect(() => component.onKeyDown(1, ev)).not.toThrow();
  }));

  it('onPaste() fills digits from clipboard', fakeAsync(() => {
    setup('me@test.com');
    authSpy.verifyResetCode.and.returnValue(of(void 0 as any));
    fixture.detectChanges();
    const ev = new ClipboardEvent('paste', { clipboardData: new DataTransfer() });
    ev.clipboardData!.setData('text', '654321');
    component.onPaste(ev);
    tick();
    expect(component.digits[0]()).toBe('6');
  }));

  it('onPaste() with < 6 digits does not verify', fakeAsync(() => {
    setup('me@test.com');
    fixture.detectChanges();
    const ev = new ClipboardEvent('paste', { clipboardData: new DataTransfer() });
    ev.clipboardData!.setData('text', '12');
    component.onPaste(ev);
    expect(authSpy.verifyResetCode).not.toHaveBeenCalled();
  }));

  it('expirySeconds pads single digit', () => {
    setup('me@test.com');
    fixture.detectChanges();
    component.expiryCountdown.set(65);
    expect(component.expirySeconds()).toBe('05');
  });

  it('expirySeconds no pad double digit', () => {
    setup('me@test.com');
    fixture.detectChanges();
    component.expiryCountdown.set(90);
    expect(component.expirySeconds()).toBe('30');
  });
});
