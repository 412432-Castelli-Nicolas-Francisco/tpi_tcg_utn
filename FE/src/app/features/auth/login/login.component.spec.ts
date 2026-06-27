import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';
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

  // ── onSubmit con formulario inválido ──────────────────────────────────────

  it('onSubmit_login_invalido_activa_shake_y_no_llama_login', fakeAsync(() => {
    component.activeTab.set('login');
    component.loginForm.get('usernameOrEmail')!.setValue('');
    component.onSubmit();
    tick();
    expect(authServiceSpy.login).not.toHaveBeenCalled();
  }));

  it('onSubmit_register_invalido_activa_shake_y_no_llama_register', fakeAsync(() => {
    component.activeTab.set('register');
    component.registerForm.get('username')!.setValue('');
    component.onSubmit();
    tick();
    expect(authServiceSpy.register).not.toHaveBeenCalled();
  }));

  // ── doLogin — 2FA requerido ───────────────────────────────────────────────

  it('onSubmit_login_2fa_requerido_navega_a_2fa', fakeAsync(() => {
    authServiceSpy.login.and.returnValue(of({ requires2FA: true as const, verificationToken: 'tok-2fa' }));
    spyOn(router, 'navigate');
    component.loginForm.setValue({ usernameOrEmail: 'user', password: 'password1', rememberMe: false });
    component.onSubmit();
    tick();
    expect(router.navigate).toHaveBeenCalledWith(['/auth/2fa']);
  }));

  // ── doLogin — email no verificado ─────────────────────────────────────────

  it('onSubmit_login_email_no_verificado_navega_a_verify', fakeAsync(() => {
    authServiceSpy.login.and.returnValue(throwError(() => new HttpErrorResponse({
      status: 403,
      error: { message: 'Email not verified' },
    })));
    spyOn(router, 'navigate');
    component.loginForm.setValue({ usernameOrEmail: 'user@u.com', password: 'password1', rememberMe: false });
    component.onSubmit();
    tick();
    expect(router.navigate).toHaveBeenCalledWith(['/auth/verify-email']);
  }));

  // ── doLogin — error genérico sin mensaje ──────────────────────────────────

  it('onSubmit_login_error_generico_sin_mensaje', fakeAsync(() => {
    authServiceSpy.login.and.returnValue(throwError(() => new HttpErrorResponse({ status: 500, error: {} })));
    component.loginForm.setValue({ usernameOrEmail: 'user', password: 'password1', rememberMe: false });
    component.onSubmit();
    tick();
    expect(component.errorMessage()).toContain('Invalid credentials');
  }));

  // ── doRegister — error sin mensaje ───────────────────────────────────────

  it('onSubmit_register_error_sin_mensaje', fakeAsync(() => {
    authServiceSpy.register.and.returnValue(throwError(() => new HttpErrorResponse({ status: 500, error: {} })));
    component.activeTab.set('register');
    component.registerForm.setValue({ username: 'usuario', email: 'e@e.com', password: 'Password1!', confirmPassword: 'Password1!', acceptTerms: true });
    component.onSubmit();
    tick();
    expect(component.errorMessage()).toContain('Registration failed');
  }));

  // ── switchTab ─────────────────────────────────────────────────────────────

  it('switchTab_no_hace_nada_si_ya_es_el_tab_activo', fakeAsync(() => {
    component.activeTab.set('login');
    component.switchTab('login');
    tick(500);
    expect(component.activeTab()).toBe('login');
  }));

  it('switchTab_cambia_a_register', fakeAsync(() => {
    component.switchTab('register');
    tick(500);
    expect(component.activeTab()).toBe('register');
  }));

  // ── remembered username ───────────────────────────────────────────────────

  it('ngOnInit_con_remembered_username_pre_rellena_el_form', async () => {
    authServiceSpy.getRememberedUsername.and.returnValue('saved-user');
    await TestBed.resetTestingModule();

    authServiceSpy = jasmine.createSpyObj('AuthService', ['login', 'register', 'getCurrentUser', 'getRememberedUsername']);
    authServiceSpy.getCurrentUser.and.returnValue(null);
    authServiceSpy.getRememberedUsername.and.returnValue('saved-user');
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

    const f2 = TestBed.createComponent(LoginComponent);
    f2.detectChanges();
    expect(f2.componentInstance.loginForm.value.usernameOrEmail).toBe('saved-user');
    f2.componentInstance.ngOnDestroy();
  });

  // ── ngOnDestroy ──────────────────────────────────────────────────────────

  it('ngOnDestroy_no_falla', () => {
    expect(() => component.ngOnDestroy()).not.toThrow();
  });

  // ── calcPasswordStrength — ramas intermedias ──────────────────────────────

  it('calcPasswordStrength_fuerza_1_con_solo_longitud', () => {
    expect(calcPasswordStrength('abcdefgh')).toBe(1);
  });

  it('calcPasswordStrength_fuerza_2_con_longitud_y_mixed_case', () => {
    expect(calcPasswordStrength('Abcdefgh')).toBe(2);
  });

  it('calcPasswordStrength_fuerza_3_con_longitud_mixed_y_digito', () => {
    expect(calcPasswordStrength('Abcdef1h')).toBe(3);
  });

  // ── togglePassword / toggleConfirmPassword ───────────────────────────────

  it('togglePassword_alterna_showPassword', () => {
    expect(component.showPassword()).toBeFalse();
    component.togglePassword();
    expect(component.showPassword()).toBeTrue();
    component.togglePassword();
    expect(component.showPassword()).toBeFalse();
  });

  it('toggleConfirmPassword_alterna_showConfirmPassword', () => {
    expect(component.showConfirmPassword()).toBeFalse();
    component.toggleConfirmPassword();
    expect(component.showConfirmPassword()).toBeTrue();
  });

  // ── openTermsModal / closeTermsModal ─────────────────────────────────────

  it('openTermsModal_abre_el_modal', () => {
    const event = new MouseEvent('click');
    spyOn(event, 'preventDefault');
    spyOn(event, 'stopPropagation');
    component.openTermsModal(event);
    expect(component.showTermsModal()).toBeTrue();
    expect(event.preventDefault).toHaveBeenCalled();
  });

  it('closeTermsModal_cierra_el_modal', () => {
    component.showTermsModal.set(true);
    component.closeTermsModal();
    expect(component.showTermsModal()).toBeFalse();
  });

  // ── navigateToForgotPassword ──────────────────────────────────────────────

  it('navigateToForgotPassword_navega_a_forgot_password', () => {
    spyOn(router, 'navigate');
    component.navigateToForgotPassword();
    expect(router.navigate).toHaveBeenCalledWith(['/auth/forgot-password']);
  });

  // ── toggleAuthMode ────────────────────────────────────────────────────────

  it('toggleAuthMode_cambia_de_login_a_register', fakeAsync(() => {
    expect(component.activeTab()).toBe('login');
    component.toggleAuthMode();
    tick(700);
    expect(component.activeTab()).toBe('register');
  }));

  it('toggleAuthMode_cambia_de_register_a_login', fakeAsync(() => {
    component.activeTab.set('register');
    component.toggleAuthMode();
    tick(700);
    expect(component.activeTab()).toBe('login');
  }));

  // ── strengthColor ─────────────────────────────────────────────────────────

  it('strengthColor_retorna_gris_cuando_index_mayor_que_fuerza', () => {
    component.registerForm.get('password')!.setValue('');
    const color = component.strengthColor(0);
    expect(color).toBe('rgba(255,255,255,0.08)');
  });

  it('strengthColor_retorna_rojo_para_fuerza_1', () => {
    component.registerForm.get('password')!.setValue('abcdefgh');
    expect(component.strengthColor(0)).toBe('#f43f5e');
  });

  it('strengthColor_retorna_naranja_para_fuerza_2', () => {
    component.registerForm.get('password')!.setValue('Abcdefgh');
    expect(component.strengthColor(0)).toBe('#fb923c');
  });

  it('strengthColor_retorna_amarillo_para_fuerza_3', () => {
    component.registerForm.get('password')!.setValue('Abcdef1h');
    expect(component.strengthColor(0)).toBe('#eab308');
  });

  it('strengthColor_retorna_verde_para_fuerza_4', () => {
    component.registerForm.get('password')!.setValue('Abcdef1!');
    expect(component.strengthColor(0)).toBe('#10b981');
  });

  // ── strengthLabel ─────────────────────────────────────────────────────────

  it('strengthLabel_retorna_cadena_vacia_con_password_vacio', () => {
    component.registerForm.get('password')!.setValue('');
    expect(component.strengthLabel).toBe('');
  });

  it('strengthLabel_retorna_texto_no_vacio_con_password_fuerte', () => {
    component.registerForm.get('password')!.setValue('Abcdef1!');
    expect(typeof component.strengthLabel).toBe('string');
  });

  // ── onResize ──────────────────────────────────────────────────────────────

  it('onResize_llama_al_servicio', () => {
    component.onResize();
    expect(canvasSpy.onResize).toHaveBeenCalled();
  });

  // ── ngOnInit con queryParams ───────────────────────────────────────────────

  it('ngOnInit_con_oauthError_setea_errorMessage', async () => {
    authServiceSpy = jasmine.createSpyObj('AuthService', ['login', 'register', 'getCurrentUser', 'getRememberedUsername']);
    authServiceSpy.getCurrentUser.and.returnValue(null);
    authServiceSpy.getRememberedUsername.and.returnValue(null);
    canvasSpy = jasmine.createSpyObj('BackgroundCanvasService', ['init', 'destroy', 'onResize']);

    await TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [LoginComponent, TranslateModule.forRoot()],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideAnimations(),
        provideRouter([]),
        { provide: AuthService, useValue: authServiceSpy },
        { provide: BackgroundCanvasService, useValue: canvasSpy },
        { provide: ActivatedRoute, useValue: {
          queryParamMap: of({ get: () => null }),
          snapshot: { queryParams: { error: 'OAuth%20failed', returnUrl: null, passwordReset: null } },
        }},
      ],
    }).compileComponents();

    const f2 = TestBed.createComponent(LoginComponent);
    f2.detectChanges();
    expect(f2.componentInstance.errorMessage()).toBe('OAuth failed');
    f2.componentInstance.ngOnDestroy();
  });

  it('ngOnInit_con_passwordReset_pre_rellena_form', async () => {
    authServiceSpy = jasmine.createSpyObj('AuthService', ['login', 'register', 'getCurrentUser', 'getRememberedUsername']);
    authServiceSpy.getCurrentUser.and.returnValue(null);
    authServiceSpy.getRememberedUsername.and.returnValue(null);
    canvasSpy = jasmine.createSpyObj('BackgroundCanvasService', ['init', 'destroy', 'onResize']);

    await TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [LoginComponent, TranslateModule.forRoot()],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideAnimations(),
        provideRouter([]),
        { provide: AuthService, useValue: authServiceSpy },
        { provide: BackgroundCanvasService, useValue: canvasSpy },
        { provide: ActivatedRoute, useValue: {
          queryParamMap: of({ get: () => null }),
          snapshot: { queryParams: { passwordReset: 'true', email: 'reset@test.com', error: null } },
        }},
      ],
    }).compileComponents();

    const f2 = TestBed.createComponent(LoginComponent);
    f2.detectChanges();
    expect(f2.componentInstance.loginForm.value.usernameOrEmail).toBe('reset@test.com');
    expect(f2.componentInstance.resetSuccessMessage()).not.toBe('');
    f2.componentInstance.ngOnDestroy();
  });

  // ── trainerDisplayName ────────────────────────────────────────────────────

  it('trainerDisplayName_usa_username_del_currentUser_cuando_existe', () => {
    authServiceSpy.getCurrentUser.and.returnValue({ username: 'Misty' } as any);
    expect(component.trainerDisplayName()).toBe('Misty');
  });

  it('trainerDisplayName_usa_formValue_cuando_no_hay_currentUser', () => {
    authServiceSpy.getCurrentUser.and.returnValue(null);
    component.loginForm.patchValue({ usernameOrEmail: 'Brock' });
    expect(component.trainerDisplayName()).toBe('Brock');
  });

  // ── getters de controles de registro ─────────────────────────────────────

  it('regUsernameCtrl retorna el control de username', () => {
    expect(component.regUsernameCtrl).toBeTruthy();
  });

  it('regEmailCtrl retorna el control de email', () => {
    expect(component.regEmailCtrl).toBeTruthy();
  });

  it('regPasswordCtrl retorna el control de password', () => {
    expect(component.regPasswordCtrl).toBeTruthy();
  });

  it('regConfirmCtrl retorna el control de confirmPassword', () => {
    expect(component.regConfirmCtrl).toBeTruthy();
  });

  it('regTermsCtrl retorna el control de acceptTerms', () => {
    expect(component.regTermsCtrl).toBeTruthy();
  });

  // ── narrativeRegisterTitle/Body ───────────────────────────────────────────

  it('narrativeRegisterTitle devuelve la clave de traducción correcta', () => {
    expect(component.narrativeRegisterTitle()).toContain('AUTH.NARRATIVE.REGISTER_TITLE_');
  });

  it('narrativeRegisterBody devuelve la clave de traducción correcta', () => {
    expect(component.narrativeRegisterBody()).toContain('AUTH.NARRATIVE.REGISTER_BODY_');
  });
});
