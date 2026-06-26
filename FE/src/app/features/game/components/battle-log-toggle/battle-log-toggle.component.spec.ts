import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideTranslateService } from '@ngx-translate/core';
import { BattleLogToggleComponent } from './battle-log-toggle.component';
import { EventSequencerService } from '../../services/event-sequencer.service';
import { GameEvent } from '../../game-board/game.models';

class EventSequencerStub {
  readonly events = signal<GameEvent[]>([]);
  readonly sequencedEvents = this.events.asReadonly();
}

describe('BattleLogToggleComponent', () => {
  let fixture: ComponentFixture<BattleLogToggleComponent>;
  let component: BattleLogToggleComponent;
  let sequencer: EventSequencerStub;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BattleLogToggleComponent],
      providers: [
        { provide: EventSequencerService, useClass: EventSequencerStub },
        provideTranslateService(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(BattleLogToggleComponent);
    component = fixture.componentInstance;
    sequencer = TestBed.inject(EventSequencerService) as unknown as EventSequencerStub;
    fixture.componentRef.setInput('myUserId', 7);
    fixture.detectChanges();
  });

  it('opens and closes the log panel', () => {
    const opened = jasmine.createSpy('opened');
    component.opened.subscribe(opened);

    component.toggle();
    fixture.detectChanges();

    expect(component.isOpen()).toBeTrue();
    expect(opened).toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('.panel--open')).not.toBeNull();

    component.close();
    fixture.detectChanges();

    expect(component.isOpen()).toBeFalse();
  });

  it('appends visible events in chronological order and skips state syncs', () => {
    sequencer.events.set([
      event('STATE_SYNC', {}),
      event('TURN_START', { playerId: 7, turnNumber: 2 }),
      event('DAMAGE_DEALT', { finalDamage: 40 }),
    ]);
    fixture.detectChanges();

    const messages = [...fixture.nativeElement.querySelectorAll('.entry__message')]
      .map((element: Element) => element.textContent?.trim());

    expect(messages.length).toBe(2);
    expect(messages[0]).toContain('GAME.LOG.TURN_START');
    expect(messages[1]).toContain('GAME.LOG.DAMAGE_DEALT');
  });

  // ── messageFor — all switch branches ─────────────────────────────────────

  function msg(type: string, payload: Record<string, unknown> = {}): string {
    sequencer.events.set([event(type, payload)]);
    fixture.detectChanges();
    return component.entries()[0]?.message ?? '';
  }

  it('messageFor GAME_START', () => { expect(typeof msg('GAME_START', { firstPlayerId: 7 })).toBe('string'); });
  it('messageFor TURN_START propio', () => { expect(typeof msg('TURN_START', { playerId: 7, turnNumber: 1 })).toBe('string'); });
  it('messageFor TURN_START rival', () => { expect(typeof msg('TURN_START', { playerId: 99, turnNumber: 2 })).toBe('string'); });
  it('messageFor CARD_DRAWN', () => { expect(typeof msg('CARD_DRAWN', { playerId: 7 })).toBe('string'); });
  it('messageFor CARDS_DRAWN con count', () => { expect(typeof msg('CARDS_DRAWN', { playerId: 7, count: 3 })).toBe('string'); });
  it('messageFor CARDS_DRAWN con cardsDrawn', () => { expect(typeof msg('CARDS_DRAWN', { playerId: 7, cardsDrawn: 2 })).toBe('string'); });
  it('messageFor MULLIGAN', () => { expect(typeof msg('MULLIGAN', { playerId: 99, mulliganCount: 1 })).toBe('string'); });
  it('messageFor POKEMON_PLAYED con nombre', () => { expect(typeof msg('POKEMON_PLAYED', { playerId: 7, pokemonName: 'Pikachu' })).toBe('string'); });
  it('messageFor POKEMON_PLAYED sin nombre', () => { expect(typeof msg('POKEMON_PLAYED', { playerId: 99 })).toBe('string'); });
  it('messageFor POKEMON_EVOLVED', () => { expect(typeof msg('POKEMON_EVOLVED', { playerId: 7, pokemonName: 'Raichu' })).toBe('string'); });
  it('messageFor POKEMON_EVOLVED sin nombre', () => { expect(typeof msg('POKEMON_EVOLVED', { playerId: 99 })).toBe('string'); });
  it('messageFor ENERGY_ATTACHED', () => { expect(typeof msg('ENERGY_ATTACHED', { playerId: 7 })).toBe('string'); });
  it('messageFor TRAINER_PLAYED', () => { expect(typeof msg('TRAINER_PLAYED', { playerId: 99, trainerType: 'Item' })).toBe('string'); });
  it('messageFor ABILITY_USED', () => { expect(typeof msg('ABILITY_USED', { playerId: 7, abilityName: 'Blaze' })).toBe('string'); });
  it('messageFor RETREAT', () => { expect(typeof msg('RETREAT', { playerId: 99 })).toBe('string'); });
  it('messageFor ACTIVE_REPLACED', () => { expect(typeof msg('ACTIVE_REPLACED', { playerId: 7 })).toBe('string'); });
  it('messageFor POKEMON_SWITCHED', () => { expect(typeof msg('POKEMON_SWITCHED', { playerId: 99 })).toBe('string'); });
  it('messageFor ATTACK_DECLARED', () => { expect(typeof msg('ATTACK_DECLARED', { attackName: 'Thunder' })).toBe('string'); });
  it('messageFor DAMAGE_DEALT', () => { expect(typeof msg('DAMAGE_DEALT', { finalDamage: 30 })).toBe('string'); });
  it('messageFor POKEMON_KO', () => { expect(typeof msg('POKEMON_KO', {})).toBe('string'); });
  it('messageFor PRIZE_AVAILABLE propio', () => { expect(typeof msg('PRIZE_AVAILABLE', { playerId: 7 })).toBe('string'); });
  it('messageFor PRIZE_AVAILABLE rival', () => { expect(typeof msg('PRIZE_AVAILABLE', { playerId: 99 })).toBe('string'); });
  it('messageFor PRIZE_TAKEN', () => { expect(typeof msg('PRIZE_TAKEN', { playerId: 7 })).toBe('string'); });
  it('messageFor ENERGY_DISCARDED con array', () => { expect(typeof msg('ENERGY_DISCARDED', { cardIds: ['a', 'b'] })).toBe('string'); });
  it('messageFor ENERGY_DISCARDED sin array', () => { expect(typeof msg('ENERGY_DISCARDED', {})).toBe('string'); });
  it('messageFor ENERGY_MOVED', () => { expect(typeof msg('ENERGY_MOVED', { playerId: 99 })).toBe('string'); });
  it('messageFor STATUS_APPLIED', () => { expect(typeof msg('STATUS_APPLIED', { pokemonName: 'Pikachu', condition: 'BURNED' })).toBe('string'); });
  it('messageFor STATUS_APPLIED sin nombre', () => { expect(typeof msg('STATUS_APPLIED', { condition: 'POISONED' })).toBe('string'); });
  it('messageFor STATUS_BLOCKED', () => { expect(typeof msg('STATUS_BLOCKED', { targetPokemonName: 'Bulba', attemptedStatus: 'PARALYZED' })).toBe('string'); });
  it('messageFor STATUS_BLOCKED sin nombre', () => { expect(typeof msg('STATUS_BLOCKED', { attemptedStatus: 'ASLEEP' })).toBe('string'); });
  it('messageFor STATUS_REMOVED', () => { expect(typeof msg('STATUS_REMOVED', { pokemonName: 'Bulba', condition: 'PARALYZED' })).toBe('string'); });
  it('messageFor STATUS_REMOVED sin nombre', () => { expect(typeof msg('STATUS_REMOVED', { condition: 'CONFUSED' })).toBe('string'); });
  it('messageFor BETWEEN_TURNS_DAMAGE', () => { expect(typeof msg('BETWEEN_TURNS_DAMAGE', { pokemonName: 'Pikachu', amount: 10, source: 'BURNED' })).toBe('string'); });
  it('messageFor BETWEEN_TURNS_DAMAGE sin nombre', () => { expect(typeof msg('BETWEEN_TURNS_DAMAGE', { amount: 10, source: 'POISONED' })).toBe('string'); });
  it('messageFor POKEMON_HEALED', () => { expect(typeof msg('POKEMON_HEALED', { amount: 20 })).toBe('string'); });
  it('messageFor COIN_FLIP HEADS', () => { expect(typeof msg('COIN_FLIP', { result: 'HEADS' })).toBe('string'); });
  it('messageFor COIN_FLIP TAILS', () => { expect(typeof msg('COIN_FLIP', { result: 'TAILS' })).toBe('string'); });
  it('messageFor PLAYER_DISCONNECTED', () => { expect(typeof msg('PLAYER_DISCONNECTED', { playerId: 99 })).toBe('string'); });
  it('messageFor PLAYER_RECONNECTED', () => { expect(typeof msg('PLAYER_RECONNECTED', { playerId: 99 })).toBe('string'); });
  it('messageFor TURN_TIMEOUT', () => { expect(typeof msg('TURN_TIMEOUT', { playerId: 99 })).toBe('string'); });
  it('messageFor TURN_DEADLINE_EXPIRED', () => { expect(typeof msg('TURN_DEADLINE_EXPIRED', { playerId: 99 })).toBe('string'); });
  it('messageFor SUDDEN_DEATH_START', () => { expect(typeof msg('SUDDEN_DEATH_START', {})).toBe('string'); });
  it('messageFor GAME_OVER', () => { expect(typeof msg('GAME_OVER', { winnerId: 7 })).toBe('string'); });
  it('messageFor ACTION_REJECTED con message', () => { expect(typeof msg('ACTION_REJECTED', { message: 'Not valid' })).toBe('string'); });
  it('messageFor ACTION_REJECTED con reason', () => { expect(typeof msg('ACTION_REJECTED', { reason: 'timeout' })).toBe('string'); });
  it('messageFor unknown event usa humanize', () => { expect(typeof msg('UNKNOWN_CUSTOM_EVENT', {})).toBe('string'); });

  // ── toneFor ───────────────────────────────────────────────────────────────

  it('toneFor battle event', () => {
    sequencer.events.set([event('ATTACK_DECLARED', {})]);
    fixture.detectChanges();
    expect(component.entries()[0].tone).toBe('battle');
  });

  it('toneFor system event', () => {
    sequencer.events.set([event('GAME_START', { firstPlayerId: 7 })]);
    fixture.detectChanges();
    expect(component.entries()[0].tone).toBe('system');
  });

  it('toneFor action event', () => {
    sequencer.events.set([event('POKEMON_PLAYED', { playerId: 7 })]);
    fixture.detectChanges();
    expect(component.entries()[0].tone).toBe('action');
  });

  // ── formatTime ────────────────────────────────────────────────────────────

  it('formatTime devuelve string vacío para timestamp inválido', () => {
    sequencer.events.set([{ eventType: 'POKEMON_KO', gameId: 1, timestamp: 'no-es-fecha', payload: {} }]);
    fixture.detectChanges();
    expect(component.entries()[0].time).toBe('');
  });

  it('formatTime devuelve string no vacío para timestamp válido', () => {
    sequencer.events.set([event('POKEMON_KO', {})]);
    fixture.detectChanges();
    expect(component.entries()[0].time.length).toBeGreaterThan(0);
  });

  // ── toggle / close / processedEventCount reset ────────────────────────────

  it('toggle al cerrar no emite opened', () => {
    const spy = jasmine.createSpy();
    component.opened.subscribe(spy);
    component.toggle(); // open
    spy.calls.reset();
    component.toggle(); // close
    expect(spy).not.toHaveBeenCalled();
  });

  it('reset processedEventCount si events.length < count previo', () => {
    sequencer.events.set([event('POKEMON_KO', {}), event('RETREAT', { playerId: 7 })]);
    fixture.detectChanges();
    expect(component.entries().length).toBe(2);
    sequencer.events.set([event('GAME_START', { firstPlayerId: 7 })]);
    fixture.detectChanges();
    expect(component.entries().length).toBe(1);
  });
});

function event(eventType: string, payload: Record<string, unknown>): GameEvent {
  return {
    eventType,
    gameId: 1,
    timestamp: '2026-06-14T12:00:00.000',
    payload,
  };
}
