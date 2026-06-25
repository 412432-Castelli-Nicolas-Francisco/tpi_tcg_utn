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
});
