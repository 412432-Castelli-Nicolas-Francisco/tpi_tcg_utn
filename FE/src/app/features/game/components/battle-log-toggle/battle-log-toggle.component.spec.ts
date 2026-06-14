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
});

function event(eventType: string, payload: Record<string, unknown>): GameEvent {
  return {
    eventType,
    gameId: 1,
    timestamp: '2026-06-14T12:00:00Z',
    payload,
  };
}
