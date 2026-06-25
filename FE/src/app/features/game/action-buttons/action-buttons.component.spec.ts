import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActionButtonsComponent } from './action-buttons.component';
import { provideTranslateService } from '@ngx-translate/core';
import { GameAction, ActionType } from '../game-board/game.models';
import { ComponentRef } from '@angular/core';

function setRequiredInputs(ref: ComponentRef<ActionButtonsComponent>, overrides: Record<string, unknown> = {}) {
  ref.setInput('currentState', 'MAIN_PHASE');
  ref.setInput('isMyTurn', true);
  for (const [k, v] of Object.entries(overrides)) {
    ref.setInput(k, v);
  }
}

describe('ActionButtonsComponent', () => {
  let fixture: ComponentFixture<ActionButtonsComponent>;
  let component: ActionButtonsComponent;
  let ref: ComponentRef<ActionButtonsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ActionButtonsComponent],
      providers: [provideTranslateService()],
    }).compileComponents();

    fixture = TestBed.createComponent(ActionButtonsComponent);
    ref = fixture.componentRef;
    component = fixture.componentInstance;
    setRequiredInputs(ref);
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });

  it('canShowEndTurn is true on my turn in MAIN_PHASE', () => {
    expect(component.canShowEndTurn()).toBe(true);
  });

  it('canShowEndTurn is false when not my turn', () => {
    ref.setInput('isMyTurn', false);
    expect(component.canShowEndTurn()).toBe(false);
  });

  it('canShowSecondaryActions is true on my turn in MAIN_PHASE', () => {
    expect(component.canShowSecondaryActions()).toBe(true);
  });

  it('showRetreatDialog starts false', () => {
    expect(component.showRetreatDialog()).toBe(false);
  });

  it('retreat() sets showRetreatDialog to true', () => {
    component.retreat();
    expect(component.showRetreatDialog()).toBe(true);
  });

  it('onRetreatCancelled() sets showRetreatDialog to false', () => {
    component.retreat();
    component.onRetreatCancelled();
    expect(component.showRetreatDialog()).toBe(false);
  });

  it('endTurn() emits END_TURN action', () => {
    const emitted: GameAction[] = [];
    component.actionEmitted.subscribe((a: GameAction) => emitted.push(a));
    component.endTurn();
    expect(emitted[0].type).toBe(ActionType.END_TURN);
  });

  it('confirmSetup() emits CONFIRM_SETUP action', () => {
    const emitted: GameAction[] = [];
    component.actionEmitted.subscribe((a: GameAction) => emitted.push(a));
    component.confirmSetup();
    expect(emitted[0].type).toBe(ActionType.CONFIRM_SETUP);
  });

  it('takePrize() emits TAKE_PRIZE action', () => {
    const emitted: GameAction[] = [];
    component.actionEmitted.subscribe((a: GameAction) => emitted.push(a));
    component.takePrize();
    expect(emitted[0].type).toBe(ActionType.TAKE_PRIZE);
  });

  it('useAbility() emits USE_ABILITY action with correct instanceId', () => {
    const emitted: GameAction[] = [];
    component.actionEmitted.subscribe((a: GameAction) => emitted.push(a));
    component.useAbility('mon-inst', 'Overgrow');
    expect(emitted[0].type).toBe(ActionType.USE_ABILITY);
    expect(emitted[0].targetPokemonId).toBe('mon-inst');
  });
});
