import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ForgotPasswordComponent } from './forgot-password.component';
import { AuthService, PENDING_RESET_EMAIL_KEY } from '../shared/auth.service';
import { Router, provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';

describe('ForgotPasswordComponent', () => {
  let fixture: ComponentFixture<ForgotPasswordComponent>;
  let component: ForgotPasswordComponent;
  let authSpy: jasmine.SpyObj<AuthService>;
  let router: Router;

  beforeEach(async () => {
    authSpy = jasmine.createSpyObj('AuthService', ['forgotPassword']);

    await TestBed.configureTestingModule({
      imports: [ForgotPasswordComponent],
      providers: [
        provideRouter([]),
        provideTranslateService(),
        { provide: AuthService, useValue: authSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ForgotPasswordComponent);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.returnValue(Promise.resolve(true));
    fixture.detectChanges();
  });

  afterEach(() => sessionStorage.removeItem(PENDING_RESET_EMAIL_KEY));

  it('should be created', () => { expect(component).toBeTruthy(); });

  it('onSubmit() does nothing when email is empty', () => {
    component.onSubmit();
    expect(authSpy.forgotPassword).not.toHaveBeenCalled();
  });

  it('onSubmit() does nothing when already loading', () => {
    component.email.set('test@test.com');
    component.isLoading.set(true);
    component.onSubmit();
    expect(authSpy.forgotPassword).not.toHaveBeenCalled();
  });

  it('onSubmit() navigates to reset-password on success', () => {
    authSpy.forgotPassword.and.returnValue(of(void 0));
    component.email.set('test@test.com');
    component.onSubmit();
    expect(router.navigate).toHaveBeenCalledWith(['/auth/reset-password']);
  });

  it('onSubmit() shows error on 429', () => {
    const err = new HttpErrorResponse({ status: 429 });
    authSpy.forgotPassword.and.returnValue(throwError(() => err));
    component.email.set('test@test.com');
    component.onSubmit();
    expect(component.errorMessage()).toContain('wait');
  });

  it('onSubmit() navigates on non-429 error', () => {
    const err = new HttpErrorResponse({ status: 404 });
    authSpy.forgotPassword.and.returnValue(throwError(() => err));
    component.email.set('test@test.com');
    component.onSubmit();
    expect(router.navigate).toHaveBeenCalledWith(['/auth/reset-password']);
  });
});
