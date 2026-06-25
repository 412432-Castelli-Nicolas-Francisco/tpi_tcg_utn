import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SessionDisplacedComponent } from './session-displaced.component';
import { AuthService } from '../shared/auth.service';
import { provideTranslateService } from '@ngx-translate/core';
import { signal } from '@angular/core';

describe('SessionDisplacedComponent', () => {
  let fixture: ComponentFixture<SessionDisplacedComponent>;
  let component: SessionDisplacedComponent;
  let authSpy: jasmine.SpyObj<AuthService>;

  beforeEach(async () => {
    authSpy = jasmine.createSpyObj('AuthService', ['reinitializeSession', 'dismissTabSession'], {
      sessionDisplacedByTab: signal(false),
    });

    await TestBed.configureTestingModule({
      imports: [SessionDisplacedComponent],
      providers: [
        provideTranslateService(),
        { provide: AuthService, useValue: authSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SessionDisplacedComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });

  it('useHere() calls reinitializeSession', () => {
    component.useHere();
    expect(authSpy.reinitializeSession).toHaveBeenCalled();
  });

  it('close() calls dismissTabSession', () => {
    component.close();
    expect(authSpy.dismissTabSession).toHaveBeenCalled();
  });

  it('visible reflects sessionDisplacedByTab signal', () => {
    expect(component.visible()).toBe(false);
  });
});
