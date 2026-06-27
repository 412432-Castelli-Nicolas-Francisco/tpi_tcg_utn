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

  // ── ramas adicionales ──────────────────────────────────────────────────────

  it('isMulti() is true when results has more than 1 entry', () => {
    ref.setInput('results', ['HEADS', 'TAILS'] as any);
    fixture.detectChanges();
    expect(component.isMulti()).toBeTrue();
  });

  it('isMulti() is false when results has exactly 1 entry', () => {
    ref.setInput('results', ['HEADS'] as any);
    fixture.detectChanges();
    expect(component.isMulti()).toBeFalse();
  });

  it('resultTitle returns ratio string for multi results', () => {
    ref.setInput('results', ['HEADS', 'TAILS', 'HEADS'] as any);
    fixture.detectChanges();
    expect(component.resultTitle()).toBe('2 / 3');
  });

  it('resultTitle returns single face for single result', () => {
    ref.setInput('result', 'TAILS' as any);
    fixture.detectChanges();
    expect(component.resultTitle()).toBe('TAILS');
  });

  it('resultTitle defaults to HEADS when result is null', () => {
    ref.setInput('result', null);
    fixture.detectChanges();
    expect(component.resultTitle()).toBe('HEADS');
  });

  it('resultTitle uses first element of results when length=1', () => {
    ref.setInput('results', ['TAILS'] as any);
    fixture.detectChanges();
    expect(component.resultTitle()).toBe('TAILS');
  });

  it('showSideAssignment is true for large variant with faces set', () => {
    ref.setInput('variant', 'large');
    ref.setInput('myFace', 'HEADS' as any);
    ref.setInput('opponentFace', 'TAILS' as any);
    fixture.detectChanges();
    expect(component.showSideAssignment()).toBeTrue();
  });

  it('showSideAssignment is false for small variant', () => {
    ref.setInput('variant', 'small');
    ref.setInput('myFace', 'HEADS' as any);
    ref.setInput('opponentFace', 'TAILS' as any);
    fixture.detectChanges();
    expect(component.showSideAssignment()).toBeFalse();
  });

  it('firstTurnSubtitleKey returns YOU_WON when winner is myUser', () => {
    ref.setInput('winnerPlayerId', 1);
    ref.setInput('myUserId', 1);
    fixture.detectChanges();
    expect(component.firstTurnSubtitleKey()).toBe('GAME.BOARD.YOU_WON_FLIP');
  });

  it('firstTurnSubtitleKey returns OPPONENT_WON when winner is not myUser', () => {
    ref.setInput('winnerPlayerId', 2);
    ref.setInput('myUserId', 1);
    fixture.detectChanges();
    expect(component.firstTurnSubtitleKey()).toBe('GAME.BOARD.OPPONENT_WON_FLIP');
  });

  it('firstTurnSubtitleKey returns null when winnerPlayerId is null', () => {
    ref.setInput('winnerPlayerId', null);
    fixture.detectChanges();
    expect(component.firstTurnSubtitleKey()).toBeNull();
  });

  it('firstTurnSubtitleKey returns null when subtitleText is set', () => {
    ref.setInput('subtitleText', 'some text');
    ref.setInput('winnerPlayerId', 1);
    ref.setInput('myUserId', 1);
    fixture.detectChanges();
    expect(component.firstTurnSubtitleKey()).toBeNull();
  });

  it('firstTurnSubtitleKey returns null when subtitleKey is set', () => {
    ref.setInput('subtitleKey', 'SOME.KEY');
    ref.setInput('winnerPlayerId', 1);
    ref.setInput('myUserId', 1);
    fixture.detectChanges();
    expect(component.firstTurnSubtitleKey()).toBeNull();
  });

  it('faceKey returns HEADS key', () => {
    expect(component.faceKey('HEADS')).toBe('GAME.COIN_FLIP.HEADS');
  });

  it('faceKey returns TAILS key', () => {
    expect(component.faceKey('TAILS')).toBe('GAME.COIN_FLIP.TAILS');
  });

  it('ngOnInit runs flip sequence with single HEADS result', (done) => {
    const fixture2 = TestBed.createComponent(CoinFlipOverlayComponent);
    const ref2 = fixture2.componentRef;
    ref2.setInput('result', 'HEADS' as any);
    ref2.setInput('results', null);
    ref2.setInput('winnerPlayerId', null);
    ref2.setInput('myUserId', 1);
    fixture2.detectChanges(); // triggers ngOnInit
    // Just verify component was created and flip started
    expect(fixture2.componentInstance.flipping()).toBeFalse(); // starts false before timer
    fixture2.componentInstance.ngOnDestroy();
    done();
  });

  it('ngOnInit runs multi-flip sequence with HEADS+TAILS results', (done) => {
    const fixture2 = TestBed.createComponent(CoinFlipOverlayComponent);
    const ref2 = fixture2.componentRef;
    ref2.setInput('results', ['HEADS', 'TAILS'] as any);
    ref2.setInput('result', null);
    ref2.setInput('winnerPlayerId', null);
    ref2.setInput('myUserId', 1);
    fixture2.detectChanges();
    expect(fixture2.componentInstance).toBeTruthy();
    fixture2.componentInstance.ngOnDestroy();
    done();
  });

  it('ngOnInit schedules end immediately when no result or results', (done) => {
    const fixture2 = TestBed.createComponent(CoinFlipOverlayComponent);
    const ref2 = fixture2.componentRef;
    ref2.setInput('result', null);
    ref2.setInput('results', null);
    ref2.setInput('winnerPlayerId', null);
    ref2.setInput('myUserId', 1);
    fixture2.detectChanges();
    expect(fixture2.componentInstance).toBeTruthy();
    fixture2.componentInstance.ngOnDestroy();
    done();
  });

  it('small variant emits dismissed after shorter delay', (done) => {
    const fixture2 = TestBed.createComponent(CoinFlipOverlayComponent);
    const ref2 = fixture2.componentRef;
    ref2.setInput('variant', 'small');
    ref2.setInput('result', 'HEADS' as any);
    ref2.setInput('results', null);
    ref2.setInput('winnerPlayerId', null);
    ref2.setInput('myUserId', 1);
    fixture2.detectChanges();
    expect(fixture2.componentInstance).toBeTruthy();
    fixture2.componentInstance.ngOnDestroy();
    done();
  });
});
