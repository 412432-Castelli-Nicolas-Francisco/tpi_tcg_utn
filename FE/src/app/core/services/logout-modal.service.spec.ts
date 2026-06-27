import { TestBed } from '@angular/core/testing';
import { LogoutModalService } from './logout-modal.service';
import { AuthService } from '../../features/auth/shared/auth.service';

describe('LogoutModalService', () => {
  let service: LogoutModalService;
  let authSpy: jasmine.SpyObj<AuthService>;

  beforeEach(() => {
    authSpy = jasmine.createSpyObj('AuthService', ['logout']);

    TestBed.configureTestingModule({
      providers: [
        LogoutModalService,
        { provide: AuthService, useValue: authSpy },
      ],
    });
    service = TestBed.inject(LogoutModalService);
  });

  it('should be created', () => { expect(service).toBeTruthy(); });

  it('isOpen starts as false', () => {
    expect(service.isOpen()).toBe(false);
  });

  it('show() sets isOpen to true', () => {
    service.show();
    expect(service.isOpen()).toBe(true);
  });

  it('hide() sets isOpen to false', () => {
    service.show();
    service.hide();
    expect(service.isOpen()).toBe(false);
  });

  it('confirm() calls hide and authService.logout()', () => {
    service.show();
    service.confirm();
    expect(service.isOpen()).toBe(false);
    expect(authSpy.logout).toHaveBeenCalled();
  });

  it('modalConfig contains expected keys', () => {
    expect(service.modalConfig.title).toBeTruthy();
    expect(service.modalConfig.confirmLabel).toBeTruthy();
    expect(service.modalConfig.cancelLabel).toBeTruthy();
  });
});
