import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MulliganModalComponent } from './mulligan-modal.component';
import { provideTranslateService } from '@ngx-translate/core';
import { ComponentRef } from '@angular/core';

describe('MulliganModalComponent', () => {
  let fixture: ComponentFixture<MulliganModalComponent>;
  let component: MulliganModalComponent;
  let ref: ComponentRef<MulliganModalComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MulliganModalComponent],
      providers: [provideTranslateService()],
    }).compileComponents();

    fixture = TestBed.createComponent(MulliganModalComponent);
    ref = fixture.componentRef;
    ref.setInput('isOwnMulligan', true);
    ref.setInput('mulliganCount', 1);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => component.ngOnDestroy());

  it('should be created', () => { expect(component).toBeTruthy(); });
  it('isOwnMulligan() returns input', () => { expect(component.isOwnMulligan()).toBe(true); });
  it('mulliganCount() returns input', () => { expect(component.mulliganCount()).toBe(1); });
  it('extraCardsDrawn defaults to 0', () => { expect(component.extraCardsDrawn()).toBe(0); });

  it('dismissed output emits', () => {
    let emitted = 0;
    component.dismissed.subscribe(() => emitted++);
    component.dismissed.emit();
    expect(emitted).toBe(1);
  });
});
