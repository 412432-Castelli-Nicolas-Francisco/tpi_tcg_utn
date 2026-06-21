import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideAnimations } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';

import { TranslateModule } from '@ngx-translate/core';
import { LoginComponent, calcPasswordStrength } from './login.component';
import { AuthService } from '../shared/auth.service';
import { BackgroundCanvasService } from './background-canvas.service';

const MOCK_AUTH_RESPONSE = {
  requires2FA: false as const,
  accessToken: 'tok',
  refreshToken: 'ref',
  expiresIn: 900000,
};

const MOCK_REGISTER_RESPONSE = {
  message: 'User registered successfully',
  accessToken: 'tok_reg',
  refreshToken: 'ref_reg',
  expiresIn: 900000,
};

describe('LoginComponent', () => {
  let component: LoginComponent;
  let fixture: ComponentFixture<LoginComponent>;
  let authServiceSpy: jasmine.SpyObj<AuthService>;
  let canvasSpy: jasmine.SpyObj<BackgroundCanvasService>;
  let router: Router;

  beforeEach(async () => {
    authServiceSpy = jasmine.createSpyObj('AuthService', ['login', 'register', 'getCurrentUser', 'getRememberedUsername']);
    authServiceSpy.getCurrentUser.and.returnValue(null);
    authServiceSpy.getRememberedUsername.and.returnValue(null);
    canvasSpy = jasmine.createSpyObj('BackgroundCanvasService', ['init', 'destroy', 'onResize']);

    await TestBed.configureTestingModule({
      imports: [LoginComponent, TranslateModule.forRoot()],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideAnimations(),
        { provide: AuthService, useValue: authServiceSpy },
        { provide: BackgroundCanvasService, useValue: canvasSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
    fixture.detectChanges();
  });

  // ── calcPasswordStrength ─────────────────────────────────────────────────

  it('calcPasswordStrength_retorna_0_con_cadena_vacia', () => {
    expect(calcPasswordStrength('')).toBe(0);
  });

  it('calcPasswordStrength_retorna_4_con_contraseña_fuerte', () => {
    expect(calcPasswordStrength('Abc123!@')).toBe(4);
  });

  // ── Tab switch ───────────────────────────────────────────────────────────

  it('switchTab_cambia_activeTab_a_register', () => {
    // Given: tab is login
    expect(component.activeTab()).toBe('login');

    // When
    component.switchTab('register');

    // Then
    expect(component.activeTab()).toBe('register');
  });

  it('switchTab_limpia_errorMessage', () => {
    // Given
    component.errorMessage.set('some error');

    // When
    component.switchTab('register');

    // Then
    expect(component.errorMessage()).toBe('');
  });

  // ── Login — form inválido ────────────────────────────────────────────────

  it('onSubmit_login_no_llama_al_servicio_si_form_invalido', () => {
    // Given: login tab, empty form
    component.activeTab.set('login');
    component.loginForm.setValue({ usernameOrEmail: '', password: '', rememberMe: false });

    // When
    component.onSubmit();

    // Then
    expect(authServiceSpy.login).not.toHaveBeenCalled();
    expect(component.loginForm.touched).toBeTrue();
  });

  // ── Login — error 401 ─────────────────────────────────────────────────────

  it('onSubmit_login_muestra_error_en_credenciales_invalidas', fakeAsync(() => {
    // Given
    authServiceSpy.login.and.returnValue(
      throwError(() => new HttpErrorResponse({
        status: 401,
        error: { message: 'Invalid credentials' },
      }))
    );
    component.activeTab.set('login');
    component.loginForm.setValue({ usernameOrEmail: 'user', password: 'password123', rememberMe: false });

    // When
    component.onSubmit();
    tick();

    // Then
    expect(component.errorMessage()).toBe('Invalid credentials');
    expect(component.isLoading()).toBeFalse();
  }));

  // ── Login — éxito ─────────────────────────────────────────────────────────

  it('onSubmit_login_navega_a_launcher_en_exito', fakeAsync(() => {
    // Given
    authServiceSpy.login.and.returnValue(of(MOCK_AUTH_RESPONSE));
    spyOn(router, 'navigateByUrl').and.returnValue(Promise.resolve(true));
    component.activeTab.set('login');
    component.loginForm.setValue({ usernameOrEmail: 'user', password: 'password123', rememberMe: false });

    // When
    component.onSubmit();
    tick(2300);

    // Then
    expect(component.showSuccess()).toBeTrue();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/launcher/home');
  }));

  // ── Register — form inválido ──────────────────────────────────────────────

  it('onSubmit_register_no_llama_al_servicio_si_form_invalido', () => {
    // Given: register tab, empty form
    component.activeTab.set('register');
    component.registerForm.patchValue({
      username: '', email: '', password: '', confirmPassword: '', acceptTerms: false,
    });

    // When
    component.onSubmit();

    // Then
    expect(authServiceSpy.register).not.toHaveBeenCalled();
    expect(component.registerForm.touched).toBeTrue();
  });

  // ── Register — error 409 ──────────────────────────────────────────────────

  it('onSubmit_register_muestra_error_409_email_duplicado', fakeAsync(() => {
    // Given
    authServiceSpy.register.and.returnValue(
      throwError(() => new HttpErrorResponse({
        status: 409,
        error: { error: 'EMAIL_TAKEN', message: 'Email is already registered.' },
      }))
    );
    component.activeTab.set('register');
    component.registerForm.setValue({
      username: 'ash', email: 'duplicate@test.com',
      password: 'Password1!', confirmPassword: 'Password1!', acceptTerms: true,
    });

    // When
    component.onSubmit();
    tick();

    // Then
    expect(component.errorMessage()).toBe('Email is already registered.');
    expect(component.isLoading()).toBeFalse();
  }));

  // ── Register — éxito ──────────────────────────────────────────────────────

  it('onSubmit_register_navega_a_verify_email_en_exito', fakeAsync(() => {
    // Given
    authServiceSpy.register.and.returnValue(of(MOCK_REGISTER_RESPONSE));
    spyOn(router, 'navigate');
    component.activeTab.set('register');
    component.registerForm.setValue({
      username: 'ash', email: 'ash@pokemon.com',
      password: 'Password1!', confirmPassword: 'Password1!', acceptTerms: true,
    });

    // When
    component.onSubmit();
    tick();

    // Then
    expect(component.isLoading()).toBeFalse();
    expect(router.navigate).toHaveBeenCalledWith(['/auth/verify-email']);
  }));

  // ── passwordStrength computed ─────────────────────────────────────────────

  it('passwordStrength_es_0_con_contraseña_vacia', () => {
    // Given
    component.registerForm.get('password')!.setValue('');

    // Then
    expect(component.passwordStrength()).toBe(0);
  });

  it('passwordStrength_es_4_con_contraseña_fuerte', () => {
    // Given
    component.registerForm.get('password')!.setValue('Abc123!@');

    // Then
    expect(component.passwordStrength()).toBe(4);
  });
});
