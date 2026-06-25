import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MulliganRevealModalComponent } from './mulligan-reveal-modal.component';
import { provideTranslateService } from '@ngx-translate/core';
import { ComponentRef } from '@angular/core';

describe('MulliganRevealModalComponent', () => {
  let fixture: ComponentFixture<MulliganRevealModalComponent>;
  let component: MulliganRevealModalComponent;
  let ref: ComponentRef<MulliganRevealModalComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MulliganRevealModalComponent],
      providers: [provideTranslateService()],
    }).compileComponents();

    fixture = TestBed.createComponent(MulliganRevealModalComponent);
    ref = fixture.componentRef;
    ref.setInput('handCards', ['card-1', 'card-2']);
    ref.setInput('mulliganCount', 1);
    ref.setInput('deadlineEpochMs', Date.now() + 30000);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => component.ngOnDestroy());

  it('should be created', () => { expect(component).toBeTruthy(); });
  it('handCards() returns input', () => { expect(component.handCards().length).toBe(2); });
  it('mulliganCount() returns input', () => { expect(component.mulliganCount()).toBe(1); });
  it('secondsLeft() is a number', () => { expect(typeof component.secondsLeft()).toBe('number'); });
  it('continueClicked output emits', () => {
    let emitted = 0;
    component.continueClicked.subscribe(() => emitted++);
    component.continueClicked.emit();
    expect(emitted).toBe(1);
  });
});
