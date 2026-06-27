import {
  attachSelectionDescriptionKey,
  buildAttachTargetsAction,
  discardEnergyAttachPromptFromState,
} from './discard-energy-attach.utils';
import { ActionType, GameStateDTO } from './game.models';

describe('discard Energy attach utilities', () => {
  it('uses a fixed-effect description for Oblivion Wing', () => {
    expect(attachSelectionDescriptionKey(false, 'FIXED'))
      .toBe('GAME.MODAL.ATTACH_FROM_DISCARD_FIXED_DESCRIPTION');
  });

  it('preserves the coin-flip and Geomancy descriptions', () => {
    expect(attachSelectionDescriptionKey(false, 'COIN_FLIP'))
      .toBe('GAME.MODAL.ATTACH_FROM_DISCARD_DESCRIPTION');
    expect(attachSelectionDescriptionKey(true, 'FIXED'))
      .toBe('GAME.MODAL.GEOMANCY_DESCRIPTION');
  });

  it('builds SELECT_ATTACH_TARGETS only with the required number of targets', () => {
    expect(buildAttachTargetsAction([], 1)).toBeNull();
    expect(buildAttachTargetsAction(['bench-1'], 1)).toEqual({
      type: ActionType.SELECT_ATTACH_TARGETS,
      extra: { selectedInstanceIds: ['bench-1'] },
    });
  });

  it('rebuilds an Oblivion Wing prompt from reconnect state', () => {
    const state = {
      awaitingAttachSelection: true,
      awaitingAttachSelectionPlayerId: 1,
      pendingDiscardEnergyAttach: {
        attackerInstanceId: 'yveltal',
        attackerCardId: 'xy1-78',
        attackName: 'Oblivion Wing',
        energyType: 'Darkness',
        selectionMode: 'FIXED',
        headsCount: 0,
        energyCardIds: ['darkness-energy'],
        count: 1,
        sourceZone: 'DISCARD',
        distinctTargets: false,
      },
      player1: { userId: 1, bench: [{ instanceId: 'bench-1' }] },
      player2: { userId: 2, bench: [] },
    } as unknown as GameStateDTO;

    expect(discardEnergyAttachPromptFromState(state, 1)).toEqual({
      attackName: 'Oblivion Wing',
      energyType: 'Darkness',
      count: 1,
      headsCount: 0,
      selectionMode: 'FIXED',
      energyCardIds: ['darkness-energy'],
      availableInstanceIds: ['bench-1'],
      distinctTargets: false,
      selected: [],
    });
    expect(discardEnergyAttachPromptFromState(state, 2)).toBeNull();
  });
});
