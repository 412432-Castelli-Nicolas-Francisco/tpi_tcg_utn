import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CoinFlipOverlayComponent } from './coin-flip-overlay.component';
import { provideTranslateService } from '@ngx-translate/core';
import { ComponentRef } from '@angular/core';

describe('CoinFlipOverlayComponent', () => {
  let fixture: ComponentFixture<CoinFlipOverlayComponent>;
  let component: CoinFlipOverlayComponent;
  let ref: ComponentRef<CoinFlipOverlayComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CoinFlipOverlayComponent],
      providers: [provideTranslateService()],
    }).compileComponents();
    fixture = TestBed.createComponent(CoinFlipOverlayComponent);
    ref = fixture.componentRef;
    ref.setInput('result', null);
    ref.setInput('results', null);
    ref.setInput('winnerPlayerId', null);
    ref.setInput('myUserId', 1);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => component.ngOnDestroy());

  it('should be created', () => { expect(component).toBeTruthy(); });
  it('chips starts empty', () => { expect(component.chips()).toEqual([]); });
  it('showResult starts false', () => { expect(component.showResult()).toBe(false); });
  it('flipping starts false', () => { expect(component.flipping()).toBe(false); });
  it('isMulti() is false when results is null', () => { expect(component.isMulti()).toBe(false); });
  it('dismissed output emits', () => {
    let emitted = 0;
    component.dismissed.subscribe(() => emitted++);
    component.dismissed.emit();
    expect(emitted).toBe(1);
  });
});
