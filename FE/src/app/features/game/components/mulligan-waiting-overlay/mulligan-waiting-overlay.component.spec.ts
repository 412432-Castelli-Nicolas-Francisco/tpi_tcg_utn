import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MulliganWaitingOverlayComponent } from './mulligan-waiting-overlay.component';
import { provideTranslateService } from '@ngx-translate/core';
import { ComponentRef } from '@angular/core';

describe('MulliganWaitingOverlayComponent', () => {
  let fixture: ComponentFixture<MulliganWaitingOverlayComponent>;
  let component: MulliganWaitingOverlayComponent;
  let ref: ComponentRef<MulliganWaitingOverlayComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MulliganWaitingOverlayComponent],
      providers: [provideTranslateService()],
    }).compileComponents();
    fixture = TestBed.createComponent(MulliganWaitingOverlayComponent);
    ref = fixture.componentRef;
    ref.setInput('deadlineEpochMs', Date.now() + 30000);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => component.ngOnDestroy());

  it('should be created', () => { expect(component).toBeTruthy(); });
  it('secondsLeft() is a non-negative number', () => {
    expect(component.secondsLeft()).toBeGreaterThanOrEqual(0);
  });
});
