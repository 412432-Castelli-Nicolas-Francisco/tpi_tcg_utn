import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BetweenTurnsSummaryComponent } from './between-turns-summary.component';
import { EventSequencerService } from '../../services/event-sequencer.service';
import { provideTranslateService } from '@ngx-translate/core';
import { computed, signal } from '@angular/core';

function makeEvent(eventType: string, payload: Record<string, unknown> = {}) {
  return { eventType, gameId: 1, timestamp: new Date().toISOString(), payload };
}

class SequencerStub {
  private _events = signal<any[]>([]);
  private _last = signal<any>(null);
  readonly sequencedEvents = this._events.asReadonly();
  readonly lastSequencedEvent = this._last.asReadonly();
  set(evts: any[]) {
    this._events.set(evts);
    this._last.set(evts[evts.length - 1] ?? null);
  }
}

describe('BetweenTurnsSummaryComponent', () => {
  let fixture: ComponentFixture<BetweenTurnsSummaryComponent>;
  let component: BetweenTurnsSummaryComponent;
  let sequencer: SequencerStub;

  beforeEach(async () => {
    sequencer = new SequencerStub();

    await TestBed.configureTestingModule({
      imports: [BetweenTurnsSummaryComponent],
      providers: [
        provideTranslateService(),
        { provide: EventSequencerService, useValue: sequencer },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(BetweenTurnsSummaryComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => component.ngOnDestroy());

  it('should be created', () => { expect(component).toBeTruthy(); });
  it('items() starts empty', () => { expect(component.items()).toEqual([]); });
  it('visible() is false when no items', () => { expect(component.visible()).toBe(false); });

  it('becomes visible on BETWEEN_TURNS_DAMAGE', () => {
    sequencer.set([makeEvent('BETWEEN_TURNS_DAMAGE', { pokemonName: 'Pikachu', amount: 10, source: 'BURNED' })]);
    fixture.detectChanges();
    expect(component.visible()).toBeTrue();
  });

  it('becomes visible on STATUS_REMOVED with WOKE_UP reason', () => {
    sequencer.set([makeEvent('STATUS_REMOVED', { pokemonName: 'Bulba', condition: 'ASLEEP', reason: 'WOKE_UP' })]);
    fixture.detectChanges();
    expect(component.visible()).toBeTrue();
  });

  it('BETWEEN_TURNS_DAMAGE source BURNED', () => {
    sequencer.set([makeEvent('BETWEEN_TURNS_DAMAGE', { pokemonName: 'P', amount: 20, source: 'BURNED' })]);
    fixture.detectChanges();
    expect(component.items().length).toBeGreaterThan(0);
  });

  it('BETWEEN_TURNS_DAMAGE source POISONED', () => {
    sequencer.set([makeEvent('BETWEEN_TURNS_DAMAGE', { pokemonName: 'P', amount: 10, source: 'POISONED' })]);
    fixture.detectChanges();
    expect(component.items().length).toBeGreaterThan(0);
  });

  it('BETWEEN_TURNS_DAMAGE unknown source falls to default', () => {
    sequencer.set([makeEvent('BETWEEN_TURNS_DAMAGE', { pokemonName: 'P', amount: 5, source: 'WEATHER' })]);
    fixture.detectChanges();
    expect(component.items().length).toBeGreaterThan(0);
  });

  it('STATUS_REMOVED reason WOKE_UP condition ASLEEP', () => {
    sequencer.set([makeEvent('STATUS_REMOVED', { pokemonName: 'P', condition: 'ASLEEP', reason: 'WOKE_UP' })]);
    fixture.detectChanges();
    expect(component.items().length).toBeGreaterThan(0);
  });

  it('STATUS_REMOVED reason PARALYSIS_EXPIRED condition PARALYZED', () => {
    sequencer.set([makeEvent('STATUS_REMOVED', { pokemonName: 'P', condition: 'PARALYZED', reason: 'PARALYSIS_EXPIRED' })]);
    fixture.detectChanges();
    expect(component.items().length).toBeGreaterThan(0);
  });

  it('STATUS_REMOVED condition BURNED with WOKE_UP reason', () => {
    sequencer.set([makeEvent('STATUS_REMOVED', { pokemonName: 'P', condition: 'BURNED', reason: 'WOKE_UP' })]);
    fixture.detectChanges();
    expect(component.items().length).toBeGreaterThan(0);
  });

  it('STATUS_REMOVED condition POISONED with WOKE_UP reason', () => {
    sequencer.set([makeEvent('STATUS_REMOVED', { pokemonName: 'P', condition: 'POISONED', reason: 'WOKE_UP' })]);
    fixture.detectChanges();
    expect(component.items().length).toBeGreaterThan(0);
  });

  it('STATUS_REMOVED condition CONFUSED with WOKE_UP reason', () => {
    sequencer.set([makeEvent('STATUS_REMOVED', { pokemonName: 'P', condition: 'CONFUSED', reason: 'WOKE_UP' })]);
    fixture.detectChanges();
    expect(component.items().length).toBeGreaterThan(0);
  });

  it('STATUS_REMOVED unknown condition falls to default label', () => {
    sequencer.set([makeEvent('STATUS_REMOVED', { pokemonName: 'P', condition: 'FROSTBITE', reason: 'WOKE_UP' })]);
    fixture.detectChanges();
    expect(component.items().length).toBeGreaterThan(0);
  });

  it('STATUS_REMOVED no reason does not add item', () => {
    sequencer.set([makeEvent('STATUS_REMOVED', { pokemonName: 'P', condition: 'ASLEEP' })]);
    fixture.detectChanges();
    expect(component.items().length).toBe(0);
  });

  it('COIN_FLIP source BURNED result HEADS', () => {
    sequencer.set([makeEvent('COIN_FLIP', { source: 'BURNED', result: 'HEADS' })]);
    fixture.detectChanges();
    expect(component.items().length).toBeGreaterThan(0);
  });

  it('COIN_FLIP source BURNED result TAILS', () => {
    sequencer.set([makeEvent('COIN_FLIP', { source: 'BURNED', result: 'TAILS' })]);
    fixture.detectChanges();
    expect(component.items().length).toBeGreaterThan(0);
  });

  it('COIN_FLIP source ASLEEP result HEADS', () => {
    sequencer.set([makeEvent('COIN_FLIP', { source: 'ASLEEP', result: 'HEADS' })]);
    fixture.detectChanges();
    expect(component.items().length).toBeGreaterThan(0);
  });

  it('COIN_FLIP source ASLEEP result TAILS', () => {
    sequencer.set([makeEvent('COIN_FLIP', { source: 'ASLEEP', result: 'TAILS' })]);
    fixture.detectChanges();
    expect(component.items().length).toBeGreaterThan(0);
  });

  it('COIN_FLIP other source ignored', () => {
    sequencer.set([makeEvent('COIN_FLIP', { source: 'OTHER', result: 'HEADS' })]);
    fixture.detectChanges();
    expect(component.items().length).toBe(0);
  });

  it('hides after TURN_START clears items', () => {
    sequencer.set([makeEvent('BETWEEN_TURNS_DAMAGE', { pokemonName: 'P', amount: 10, source: 'BURNED' })]);
    fixture.detectChanges();
    expect(component.visible()).toBeTrue();
    sequencer.set([makeEvent('TURN_START', { turnNumber: 2 })]);
    fixture.detectChanges();
    expect(component.visible()).toBeFalse();
  });

  it('ignores unrelated events', () => {
    sequencer.set([makeEvent('POKEMON_KO', {})]);
    fixture.detectChanges();
    expect(component.visible()).toBeFalse();
  });

  it('ngOnDestroy does not throw', () => {
    expect(() => component.ngOnDestroy()).not.toThrow();
  });
});
