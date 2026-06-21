import {
  ComponentFixture,
  TestBed,
  fakeAsync,
  tick,
} from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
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
});
