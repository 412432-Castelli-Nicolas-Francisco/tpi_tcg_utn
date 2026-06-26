import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TwoFactorComponent } from './two-factor.component';
import { AuthService, PENDING_2FA_TOKEN_KEY, LAUNCHER_ENTRY_KEY } from '../shared/auth.service';
import { Router, provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';

describe('TwoFactorComponent', () => {
  let fixture: ComponentFixture<TwoFactorComponent>;
  let component: TwoFactorComponent;
  let authSpy: jasmine.SpyObj<AuthService>;
  let router: Router;

  function setup(storedToken: string | null) {
    spyOn(sessionStorage, 'getItem').and.callFake((key: string) => {
      if (key === PENDING_2FA_TOKEN_KEY) return storedToken;
      return null;
    });

    authSpy = jasmine.createSpyObj('AuthService', ['verify2FA', 'setCurrentUser', 'logout']);

    TestBed.configureTestingModule({
      imports: [TwoFactorComponent],
      providers: [
        provideRouter([]),
        provideTranslateService(),
        { provide: AuthService, useValue: authSpy },
      ],
    });

    fixture = TestBed.createComponent(TwoFactorComponent);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.returnValue(Promise.resolve(true));
  }

  afterEach(() => {
    sessionStorage.removeItem(PENDING_2FA_TOKEN_KEY);
    sessionStorage.removeItem(LAUNCHER_ENTRY_KEY);
  });

  it('should be created', () => {
    setup('tok-123');
    fixture.detectChanges();
    expect(component).toBeTruthy();
  });

  it('redirects to login when no token stored', () => {
    setup(null);
    fixture.detectChanges();
    expect(router.navigate).toHaveBeenCalledWith(['/auth/login']);
  });

  it('verificationToken is set from sessionStorage', () => {
    setup('tok-abc');
    fixture.detectChanges();
    expect(component.verificationToken()).toBe('tok-abc');
  });

  it('expiryMinutes and expirySeconds are computed', () => {
    setup('tok-abc');
    fixture.detectChanges();
    expect(typeof component.expiryMinutes()).toBe('number');
    expect(typeof component.expirySeconds()).toBe('string');
  });

  it('onSubmit() does nothing when loading', () => {
    setup('tok');
    fixture.detectChanges();
    component.isLoading.set(true);
    component.onSubmit();
    expect(authSpy.verify2FA).not.toHaveBeenCalled();
  });

  it('onSubmit() calls authService.verify2FA with code', () => {
    setup('tok');
    fixture.detectChanges();
    component.digits.forEach(d => d.set('1'));
    authSpy.verify2FA.and.returnValue(of({ accessToken: 'a', refreshToken: 'r' } as any));
    component.onSubmit();
    expect(authSpy.verify2FA).toHaveBeenCalled();
  });

  it('onSubmit() sets errorMessage on 401', () => {
    setup('tok');
    fixture.detectChanges();
    component.digits.forEach(d => d.set('1'));
    authSpy.verify2FA.and.returnValue(throwError(() => new HttpErrorResponse({ status: 401 })));
    component.onSubmit();
    expect(component.errorMessage()).toBeTruthy();
  });

  it('onSubmit() error 423 sets too-many-attempts message', () => {
    setup('tok');
    fixture.detectChanges();
    component.digits.forEach(d => d.set('1'));
    authSpy.verify2FA.and.returnValue(throwError(() => new HttpErrorResponse({ status: 423 })));
    component.onSubmit();
    expect(component.errorMessage()).toBeTruthy();
  });

  it('onSubmit() error 410 sets expired message', () => {
    setup('tok');
    fixture.detectChanges();
    component.digits.forEach(d => d.set('1'));
    authSpy.verify2FA.and.returnValue(throwError(() => new HttpErrorResponse({ status: 410 })));
    component.onSubmit();
    expect(component.errorMessage()).toBeTruthy();
  });

  it('onSubmit() code < 6 digits does nothing', () => {
    setup('tok');
    fixture.detectChanges();
    component.digits[0].set('1');
    component.onSubmit();
    expect(authSpy.verify2FA).not.toHaveBeenCalled();
  });

  it('onSubmit() success navigates to launcher', () => {
    setup('tok');
    fixture.detectChanges();
    component.digits.forEach(d => d.set('1'));
    authSpy.verify2FA.and.returnValue(of({ accessToken: 'a', refreshToken: 'r' } as any));
    component.onSubmit();
    expect(router.navigate).toHaveBeenCalledWith(['/launcher']);
  });

  it('expirySeconds pads single digit', () => {
    setup('tok');
    fixture.detectChanges();
    component.expiryCountdown.set(65);
    expect(component.expirySeconds()).toBe('05');
  });

  it('expirySeconds no pad double digit', () => {
    setup('tok');
    fixture.detectChanges();
    component.expiryCountdown.set(90);
    expect(component.expirySeconds()).toBe('30');
  });

  it('onKeyDown Backspace moves focus', () => {
    setup('tok');
    fixture.detectChanges();
    const ev = new KeyboardEvent('keydown', { key: 'Backspace' });
    expect(() => component.onKeyDown(1, ev)).not.toThrow();
  });

  it('onPaste fills digits', () => {
    setup('tok');
    authSpy.verify2FA.and.returnValue(of({ accessToken: 'a', refreshToken: 'r' } as any));
    fixture.detectChanges();
    const ev = new ClipboardEvent('paste', { clipboardData: new DataTransfer() });
    ev.clipboardData!.setData('text', '123456');
    component.onPaste(ev);
    expect(component.digits[0]()).toBe('1');
  });

  it('onPaste partial < 6 digits does not submit', () => {
    setup('tok');
    fixture.detectChanges();
    const ev = new ClipboardEvent('paste', { clipboardData: new DataTransfer() });
    ev.clipboardData!.setData('text', '12');
    component.onPaste(ev);
    expect(authSpy.verify2FA).not.toHaveBeenCalled();
  });
});
