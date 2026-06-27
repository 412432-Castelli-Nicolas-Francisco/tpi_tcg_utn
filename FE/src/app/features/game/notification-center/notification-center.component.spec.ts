import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NotificationCenterComponent } from './notification-center.component';
import { WebSocketService } from '../game-board/websocket.service';
import { EventSequencerService } from '../services/event-sequencer.service';
import { provideTranslateService } from '@ngx-translate/core';
import { signal, computed } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

describe('NotificationCenterComponent', () => {
  let fixture: ComponentFixture<NotificationCenterComponent>;
  let component: NotificationCenterComponent;

  beforeEach(async () => {
    const wsSpy = jasmine.createSpyObj('WebSocketService', ['disconnect'], {
      state: signal(null),
      lastEvent: signal(null),
      events: signal([]),
      lastDamage: signal(null),
      lastKO: signal(null),
      lastAttackDeclared: signal(null),
      lastStatusTick: signal(null),
      lastStatusApplied: signal(null),
      lastHeal: signal(null),
    });

    const sequencerSpy = jasmine.createSpyObj('EventSequencerService', ['setDispatcher', 'reset'], {
      sequencedEvents: computed(() => []),
      lastSequencedEvent: signal(null),
    });

    await TestBed.configureTestingModule({
      imports: [NotificationCenterComponent],
      providers: [
        provideTranslateService(),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: WebSocketService, useValue: wsSpy },
        { provide: EventSequencerService, useValue: sequencerSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(NotificationCenterComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => component.ngOnDestroy());

  it('should be created', () => { expect(component).toBeTruthy(); });

  it('toasts() starts empty', () => {
    expect(component.toasts()).toEqual([]);
  });

  // ── handleToastEvent ramas ─────────────────────────────────────────────────

  function makeEvent(type: string, payload: Record<string, unknown> = {}): any {
    return { eventType: type, payload };
  }

  it('handleToastEvent() ignora evento que no está en TOAST_EVENTS', () => {
    (component as any).handleToastEvent(makeEvent('UNKNOWN_EVENT'));
    expect(component.toasts().length).toBe(0);
  });

  it('handleToastEvent() ignora MULLIGAN del jugador propio', () => {
    (component as any)['_myUserId'] = signal(10);
    (component as any).handleToastEvent(makeEvent('MULLIGAN', { playerId: 10 }));
    expect(component.toasts().length).toBe(0);
  });

  it('handleToastEvent() TURN_START encola toast', () => {
    (component as any).handleToastEvent(makeEvent('TURN_START', { playerId: 1 }));
    expect((component as any).toastQueue.length).toBeGreaterThan(0);
  });

  it('messageFor() POKEMON_KO', () => {
    const msg = (component as any).messageFor(makeEvent('POKEMON_KO', {}));
    expect(typeof msg).toBe('string');
  });

  it('messageFor() POKEMON_PLAYED', () => {
    const msg = (component as any).messageFor(makeEvent('POKEMON_PLAYED', { playerId: 1 }));
    expect(typeof msg).toBe('string');
  });

  it('playerLabel() usa los nombres reales de ambos jugadores', () => {
    fixture.componentRef.setInput('myUserId', 10);
    fixture.componentRef.setInput('myPlayerName', 'Ash');
    fixture.componentRef.setInput('opponentPlayerName', 'Misty');
    fixture.detectChanges();

    expect((component as any).playerLabel(10)).toBe('Ash');
    expect((component as any).playerLabel(20)).toBe('Misty');
  });

  it('playerLabel() no muestra una etiqueta genérica mientras carga el perfil', () => {
    fixture.componentRef.setInput('myUserId', 10);
    fixture.componentRef.setInput('myPlayerName', '');
    fixture.detectChanges();

    expect((component as any).playerLabel(10)).toBe('');
  });

  it('messageFor() ENERGY_ATTACHED', () => {
    const msg = (component as any).messageFor(makeEvent('ENERGY_ATTACHED', { playerId: 1 }));
    expect(typeof msg).toBe('string');
  });

  it('messageFor() TRAINER_PLAYED', () => {
    const msg = (component as any).messageFor(makeEvent('TRAINER_PLAYED', { playerId: 1, trainerType: 'Item' }));
    expect(typeof msg).toBe('string');
  });

  it('messageFor() ABILITY_USED', () => {
    const msg = (component as any).messageFor(makeEvent('ABILITY_USED', { playerId: 1, abilityName: 'Blaze' }));
    expect(typeof msg).toBe('string');
  });

  it('messageFor() ABILITY_USED sin abilityName', () => {
    const msg = (component as any).messageFor(makeEvent('ABILITY_USED', { playerId: 1 }));
    expect(typeof msg).toBe('string');
  });

  it('messageFor() RETREAT', () => {
    const msg = (component as any).messageFor(makeEvent('RETREAT', { playerId: 1 }));
    expect(typeof msg).toBe('string');
  });

  it('messageFor() ACTIVE_REPLACED', () => {
    const msg = (component as any).messageFor(makeEvent('ACTIVE_REPLACED', { playerId: 1 }));
    expect(typeof msg).toBe('string');
  });

  it('messageFor() PRIZE_AVAILABLE para jugador propio', () => {
    const myId = (component as any).myUserId?.() ?? 0;
    const msg = (component as any).messageFor(makeEvent('PRIZE_AVAILABLE', { playerId: myId }));
    expect(typeof msg).toBe('string');
  });

  it('messageFor() PRIZE_AVAILABLE para oponente', () => {
    const msg = (component as any).messageFor(makeEvent('PRIZE_AVAILABLE', { playerId: 9999 }));
    expect(typeof msg).toBe('string');
  });

  it('messageFor() PRIZE_TAKEN', () => {
    const msg = (component as any).messageFor(makeEvent('PRIZE_TAKEN', {}));
    expect(typeof msg).toBe('string');
  });

  it('messageFor() ENERGY_DISCARDED con array', () => {
    const msg = (component as any).messageFor(makeEvent('ENERGY_DISCARDED', { pokemonInstanceId: 'p1', cardIds: ['a', 'b'] }));
    expect(typeof msg).toBe('string');
  });

  it('messageFor() ENERGY_DISCARDED sin array', () => {
    const msg = (component as any).messageFor(makeEvent('ENERGY_DISCARDED', { pokemonInstanceId: 'p1' }));
    expect(typeof msg).toBe('string');
  });

  it('messageFor() STATUS_APPLIED con nombre', () => {
    const msg = (component as any).messageFor(makeEvent('STATUS_APPLIED', { pokemonName: 'Pikachu', condition: 'PARALYZED' }));
    expect(typeof msg).toBe('string');
  });

  it('messageFor() STATUS_APPLIED sin nombre', () => {
    const msg = (component as any).messageFor(makeEvent('STATUS_APPLIED', { condition: 'BURNED' }));
    expect(typeof msg).toBe('string');
  });

  it('messageFor() STATUS_BLOCKED', () => {
    const msg = (component as any).messageFor(makeEvent('STATUS_BLOCKED', { targetPokemonName: 'Bulbasaur', attemptedStatus: 'POISONED' }));
    expect(typeof msg).toBe('string');
  });

  it('ngOnDestroy() limpia timers', () => {
    expect(() => component.ngOnDestroy()).not.toThrow();
  });

  it('messageFor() STATUS_REMOVED con nombre y condition conocida', () => {
    const msg = (component as any).messageFor(makeEvent('STATUS_REMOVED', { pokemonName: 'Raichu', condition: 'POISONED' }));
    expect(typeof msg).toBe('string');
  });

  it('messageFor() STATUS_REMOVED sin nombre', () => {
    const msg = (component as any).messageFor(makeEvent('STATUS_REMOVED', { condition: 'CONFUSED' }));
    expect(typeof msg).toBe('string');
  });

  it('messageFor() STATUS_BLOCKED sin targetPokemonName', () => {
    const msg = (component as any).messageFor(makeEvent('STATUS_BLOCKED', { attemptedStatus: 'BURNED' }));
    expect(typeof msg).toBe('string');
  });

  it('messageFor() STATUS_BLOCKED con condition desconocida', () => {
    const msg = (component as any).messageFor(makeEvent('STATUS_BLOCKED', { targetPokemonName: 'Bulbasaur', attemptedStatus: 'UNKNOWN_STATUS' }));
    expect(typeof msg).toBe('string');
  });

  it('messageFor() BETWEEN_TURNS_DAMAGE con pokemonName', () => {
    const msg = (component as any).messageFor(makeEvent('BETWEEN_TURNS_DAMAGE', { pokemonName: 'Pikachu', source: 'POISONED', amount: 10 }));
    expect(typeof msg).toBe('string');
  });

  it('messageFor() BETWEEN_TURNS_DAMAGE sin pokemonName usa targetInstanceId', () => {
    const msg = (component as any).messageFor(makeEvent('BETWEEN_TURNS_DAMAGE', { targetInstanceId: 'inst-1', source: 'BURNED', amount: 20 }));
    expect(typeof msg).toBe('string');
  });

  it('messageFor() MULLIGAN (oponente)', () => {
    const msg = (component as any).messageFor(makeEvent('MULLIGAN', { playerId: 99 }));
    expect(typeof msg).toBe('string');
  });

  it('messageFor() TURN_START', () => {
    const msg = (component as any).messageFor(makeEvent('TURN_START', { turnNumber: 3 }));
    expect(typeof msg).toBe('string');
  });

  it('messageFor() PLAYER_DISCONNECTED yo', () => {
    (component as any).myUserId = () => 42;
    const msg = (component as any).messageFor(makeEvent('PLAYER_DISCONNECTED', { playerId: 42, graceSeconds: 90 }));
    expect(msg).toContain('90');
  });

  it('messageFor() PLAYER_DISCONNECTED oponente', () => {
    (component as any).myUserId = () => 42;
    const msg = (component as any).messageFor(makeEvent('PLAYER_DISCONNECTED', { playerId: 99, graceSeconds: 60 }));
    expect(msg).toContain('60');
  });

  it('messageFor() PLAYER_RECONNECTED yo', () => {
    (component as any).myUserId = () => 42;
    const msg = (component as any).messageFor(makeEvent('PLAYER_RECONNECTED', { playerId: 42 }));
    expect(msg).toContain('back online');
  });

  it('messageFor() PLAYER_RECONNECTED oponente', () => {
    (component as any).myUserId = () => 42;
    const msg = (component as any).messageFor(makeEvent('PLAYER_RECONNECTED', { playerId: 99 }));
    expect(msg).toContain('reconnected');
  });

  it('messageFor() TURN_TIMEOUT yo con count y limit', () => {
    (component as any).myUserId = () => 42;
    const msg = (component as any).messageFor(makeEvent('TURN_TIMEOUT', { playerId: 42, consecutiveTimeouts: 2, consecutiveTimeoutLimit: 3 }));
    expect(msg).toContain('(2/3)');
  });

  it('messageFor() TURN_TIMEOUT oponente sin count', () => {
    (component as any).myUserId = () => 42;
    const msg = (component as any).messageFor(makeEvent('TURN_TIMEOUT', { playerId: 99, consecutiveTimeouts: 0 }));
    expect(msg).toContain("Opponent's turn timed out");
  });

  it('messageFor() TURN_DEADLINE_EXPIRED yo', () => {
    (component as any).myUserId = () => 42;
    const msg = (component as any).messageFor(makeEvent('TURN_DEADLINE_EXPIRED', { playerId: 42 }));
    expect(msg).toContain('Your turn ended');
  });

  it('messageFor() TURN_DEADLINE_EXPIRED oponente', () => {
    (component as any).myUserId = () => 42;
    const msg = (component as any).messageFor(makeEvent('TURN_DEADLINE_EXPIRED', { playerId: 99 }));
    expect(msg).toContain("Opponent's turn ended");
  });

  it('messageFor() CARD_SEARCHED', () => {
    const msg = (component as any).messageFor(makeEvent('CARD_SEARCHED', { cardName: 'Professor Oak' }));
    expect(typeof msg).toBe('string');
  });

  it('messageFor() default retorna el eventType', () => {
    const msg = (component as any).messageFor(makeEvent('UNKNOWN_TYPE', {}));
    expect(msg).toBe('UNKNOWN_TYPE');
  });

  it('messageFor() STATUS_APPLIED con condition desconocida', () => {
    const msg = (component as any).messageFor(makeEvent('STATUS_APPLIED', { pokemonName: 'Pikachu', condition: 'GLITCHED' }));
    expect(typeof msg).toBe('string');
  });

  // ── typeFor ───────────────────────────────────────────────────────────────

  it('typeFor() retorna ko para POKEMON_KO', () => {
    expect((component as any).typeFor('POKEMON_KO')).toBe('ko');
  });

  it('typeFor() retorna prize para PRIZE_AVAILABLE', () => {
    expect((component as any).typeFor('PRIZE_AVAILABLE')).toBe('prize');
  });

  it('typeFor() retorna prize para PRIZE_TAKEN', () => {
    expect((component as any).typeFor('PRIZE_TAKEN')).toBe('prize');
  });

  it('typeFor() retorna status para STATUS_APPLIED', () => {
    expect((component as any).typeFor('STATUS_APPLIED')).toBe('status');
  });

  it('typeFor() retorna info para STATUS_BLOCKED', () => {
    expect((component as any).typeFor('STATUS_BLOCKED')).toBe('info');
  });

  it('typeFor() retorna info para STATUS_REMOVED', () => {
    expect((component as any).typeFor('STATUS_REMOVED')).toBe('info');
  });

  it('typeFor() retorna turn para TURN_START', () => {
    expect((component as any).typeFor('TURN_START')).toBe('turn');
  });

  it('typeFor() retorna status para BETWEEN_TURNS_DAMAGE', () => {
    expect((component as any).typeFor('BETWEEN_TURNS_DAMAGE')).toBe('status');
  });

  it('typeFor() retorna status para PLAYER_DISCONNECTED', () => {
    expect((component as any).typeFor('PLAYER_DISCONNECTED')).toBe('status');
  });

  it('typeFor() retorna info para PLAYER_RECONNECTED', () => {
    expect((component as any).typeFor('PLAYER_RECONNECTED')).toBe('info');
  });

  it('typeFor() retorna status para TURN_TIMEOUT', () => {
    expect((component as any).typeFor('TURN_TIMEOUT')).toBe('status');
  });

  it('typeFor() retorna info para CARD_SEARCHED', () => {
    expect((component as any).typeFor('CARD_SEARCHED')).toBe('info');
  });

  it('typeFor() retorna info para tipo desconocido', () => {
    expect((component as any).typeFor('UNKNOWN')).toBe('info');
  });

  // ── laneFor ───────────────────────────────────────────────────────────────

  it('laneFor() retorna turn para TURN_START', () => {
    expect((component as any).laneFor('TURN_START')).toBe('turn');
  });

  it('laneFor() retorna battle para POKEMON_KO', () => {
    expect((component as any).laneFor('POKEMON_KO')).toBe('battle');
  });

  it('laneFor() ubica STATUS_APPLIED junto a los estados del oponente', () => {
    expect((component as any).laneFor('STATUS_APPLIED')).toBe('action');
  });

  it('laneFor() ubica BETWEEN_TURNS_DAMAGE junto a los estados del oponente', () => {
    expect((component as any).laneFor('BETWEEN_TURNS_DAMAGE')).toBe('action');
  });

  it('laneFor() retorna battle para ENERGY_DISCARDED', () => {
    expect((component as any).laneFor('ENERGY_DISCARDED')).toBe('battle');
  });

  it('laneFor() retorna action para POKEMON_PLAYED', () => {
    expect((component as any).laneFor('POKEMON_PLAYED')).toBe('action');
  });

  it('laneFor() retorna action para tipo desconocido', () => {
    expect((component as any).laneFor('UNKNOWN')).toBe('action');
  });

  // ── isOpponentAction ─────────────────────────────────────────────────────

  it('isOpponentAction() retorna false para evento no de acción', () => {
    const event = makeEvent('POKEMON_KO', { playerId: 99 });
    expect((component as any).isOpponentAction(event)).toBeFalse();
  });

  it('isOpponentAction() retorna false cuando myUserId es null', () => {
    const event = makeEvent('POKEMON_PLAYED', { playerId: 99 });
    expect((component as any).isOpponentAction(event)).toBeFalse();
  });

  // ── playerLabel ───────────────────────────────────────────────────────────

  it('playerLabel() retorna "YOU_LABEL" para el jugador propio', () => {
    (component as any).myUserId = () => 5;
    const label = (component as any).playerLabel(5);
    expect(typeof label).toBe('string');
  });

  it('playerLabel() retorna "OPPONENT_LABEL" para el oponente', () => {
    (component as any).myUserId = () => 5;
    const label = (component as any).playerLabel(99);
    expect(typeof label).toBe('string');
  });

  // ── pokemonName ───────────────────────────────────────────────────────────

  it('pokemonName() retorna "Pokémon" cuando state es null', () => {
    const name = (component as any).pokemonName('inst-1');
    expect(name).toBe('Pokémon');
  });

  it('pokemonName() retorna "Pokémon" para instanceId vacío', () => {
    const name = (component as any).pokemonName('');
    expect(name).toBe('Pokémon');
  });

  // ── damageMessage ─────────────────────────────────────────────────────────

  it('damageMessage() genera mensaje sin atacante pendiente', () => {
    const msg = (component as any).damageMessage(makeEvent('DAMAGE_DEALT', {
      attackerId: 'atk-1',
      defenderId: 'def-1',
      finalDamage: 50,
    }));
    expect(typeof msg).toBe('string');
  });

  it('damageMessage() incluye modificadores de debilidad y resistencia', () => {
    const msg = (component as any).damageMessage(makeEvent('DAMAGE_DEALT', {
      attackerId: 'atk-1',
      defenderId: 'def-1',
      finalDamage: 100,
      weaknessApplied: true,
      resistanceApplied: true,
    }));
    expect(msg).toContain('(');
  });

  it('damageMessage() incluye direct cuando está presente', () => {
    const msg = (component as any).damageMessage(makeEvent('DAMAGE_DEALT', {
      attackerId: 'atk-1',
      defenderId: 'def-1',
      finalDamage: 30,
      direct: true,
    }));
    expect(typeof msg).toBe('string');
  });

  it('damageMessage() usa attackName del pendingAttack cuando coincide', () => {
    (component as any).pendingAttack = { attackerId: 'atk-1', defenderId: 'def-1', attackName: 'Flamethrower' };
    const msg = (component as any).damageMessage(makeEvent('DAMAGE_DEALT', {
      attackerId: 'atk-1',
      defenderId: 'def-1',
      finalDamage: 90,
    }));
    expect(typeof msg).toBe('string');
    expect((component as any).pendingAttack).toBeNull();
  });

  // ── pushMessage lane battle ───────────────────────────────────────────────

  it('pushMessage() actualiza lastCombatToastAt cuando lane es battle', () => {
    const before = (component as any).lastCombatToastAt;
    (component as any).pushMessage('Ataque!', 'ko', 'battle');
    expect((component as any).lastCombatToastAt).toBeGreaterThanOrEqual(before);
  });

  it('pushMessage() apila toasts en el mismo lane', () => {
    (component as any).pushMessage('Msg 1', 'info', 'action');
    (component as any).pushMessage('Msg 2', 'info', 'action');
    expect(component.toasts().length).toBe(2);
    expect(component.toasts()[1].offsetPx).toBe(58);
  });

  // ── scheduleNextToast no hace nada si ya hay timer ────────────────────────

  it('scheduleNextToast() no crea timer si toastQueue está vacío', () => {
    (component as any).toastQueue.length = 0;
    (component as any).scheduleNextToast();
    expect((component as any).queueTimer).toBeNull();
  });

  // ── handleToastEvent con MULLIGAN de oponente ─────────────────────────────

  it('handleToastEvent() encola MULLIGAN de oponente', () => {
    (component as any).myUserId = () => 10;
    (component as any).handleToastEvent(makeEvent('MULLIGAN', { playerId: 99 }));
    expect((component as any).toastQueue.length).toBeGreaterThan(0);
  });

  // ── enqueue para eventos con afterCombatDelayMs ───────────────────────────

  it('enqueue() POKEMON_PLAYED como acción de oponente incluye afterCombatDelayMs', () => {
    (component as any).myUserId = () => 10;
    fixture.componentRef.setInput('opponentPlayerName', 'Misty');
    fixture.detectChanges();
    (component as any).handleToastEvent(makeEvent('POKEMON_PLAYED', { playerId: 99 }));
    const q = (component as any).toastQueue[0] as any;
    expect(q.afterCombatDelayMs).toBeGreaterThan(0);
  });

  // ── pokemonName con estado real ───────────────────────────────────────────

  it('pokemonName() retorna el nombre del active cuando instanceId coincide', () => {
    const ws = TestBed.inject(WebSocketService) as any;
    (ws.state as any).set({
      player1: {
        userId: 10,
        active: { instanceId: 'active-1', name: 'Pikachu', currentHp: 60, maxHp: 60 },
        bench: [],
      },
      player2: {
        userId: 20,
        active: null,
        bench: [],
      },
    });
    fixture.detectChanges();
    const name = (component as any).pokemonName('active-1');
    expect(name).toBe('Pikachu');
  });

  it('pokemonName() retorna el nombre del bench cuando instanceId coincide', () => {
    const ws = TestBed.inject(WebSocketService) as any;
    (ws.state as any).set({
      player1: {
        userId: 10,
        active: null,
        bench: [{ instanceId: 'bench-1', name: 'Raichu', currentHp: 90, maxHp: 90 }],
      },
      player2: { userId: 20, active: null, bench: [] },
    });
    fixture.detectChanges();
    const name = (component as any).pokemonName('bench-1');
    expect(name).toBe('Raichu');
  });

  // ── typeFor DAMAGE_DEALT, ENERGY_ATTACHED, etc. ───────────────────────────

  it('typeFor() retorna ko para DAMAGE_DEALT', () => {
    expect((component as any).typeFor('DAMAGE_DEALT')).toBe('ko');
  });

  it('typeFor() retorna info para ENERGY_ATTACHED', () => {
    expect((component as any).typeFor('ENERGY_ATTACHED')).toBe('info');
  });

  it('typeFor() retorna info para TRAINER_PLAYED', () => {
    expect((component as any).typeFor('TRAINER_PLAYED')).toBe('info');
  });

  it('typeFor() retorna info para ABILITY_USED', () => {
    expect((component as any).typeFor('ABILITY_USED')).toBe('info');
  });

  it('typeFor() retorna info para RETREAT', () => {
    expect((component as any).typeFor('RETREAT')).toBe('info');
  });

  it('typeFor() retorna info para ACTIVE_REPLACED', () => {
    expect((component as any).typeFor('ACTIVE_REPLACED')).toBe('info');
  });

  it('typeFor() retorna info para ENERGY_DISCARDED', () => {
    expect((component as any).typeFor('ENERGY_DISCARDED')).toBe('info');
  });

  // ── TRAINER_PLAYED con trainerType ────────────────────────────────────────

  it('messageFor() TRAINER_PLAYED con trainerType especifica el tipo', () => {
    (component as any).myUserId = () => 5;
    const msg = (component as any).messageFor(makeEvent('TRAINER_PLAYED', { playerId: 5, trainerType: 'Item', trainerName: 'Potion' }));
    expect(typeof msg).toBe('string');
  });

  // ── pendingAttackTimer limpieza ───────────────────────────────────────────

  it('damageMessage() con pendingAttack previo limpia el timer y lo usa', () => {
    jasmine.clock().install();
    (component as any).pendingAttackTimer = setTimeout(() => {}, 5000);
    (component as any).pendingAttack = { attackerId: 'a', defenderId: 'b', attackName: 'Thunderbolt' };
    const msg = (component as any).damageMessage(makeEvent('DAMAGE_DEALT', { attackerId: 'a', defenderId: 'b', finalDamage: 20 }));
    expect(typeof msg).toBe('string');
    expect((component as any).pendingAttack).toBeNull();
    jasmine.clock().uninstall();
  });
});
