import {
  buildEnergyMoveAction,
  energyMoveCardImageUrl,
  energyMovePromptFromState,
  EnergyMovePrompt,
} from './energy-move.utils';
import { ActionType, GameStateDTO } from './game.models';

describe('energy move helpers', () => {
  it('builds the card image URL for an offered energy', () => {
    expect(energyMoveCardImageUrl('xy1-130')).toBe('/api/cards/xy1-130/image/small');
  });

  it('restores the Y Cyclone prompt for the awaiting player', () => {
    const state = {
      awaitingEnergyMoveSelection: true,
      awaitingEnergyMovePlayerId: 7,
      pendingEnergyMove: {
        attackerInstanceId: 'attacker',
        attackerCardId: 'xy1-79',
        defenderInstanceId: 'defender',
        attackName: 'Y Cyclone',
        availableEnergyIndices: [0, 2],
        availableTargetInstanceIds: ['bench-a', 'bench-b'],
      },
    } as GameStateDTO;

    const prompt = energyMovePromptFromState(state, 7);

    expect(prompt).toEqual({
      attackName: 'Y Cyclone',
      availableEnergyIndices: [0, 2],
      availableTargetInstanceIds: ['bench-a', 'bench-b'],
      selectedEnergyIndex: null,
      selectedTargetInstanceId: null,
    });
    expect(energyMovePromptFromState(state, 8)).toBeNull();
  });

  it('builds an authoritative action with index, card identity and target', () => {
    const prompt: EnergyMovePrompt = {
      attackName: 'Y Cyclone',
      availableEnergyIndices: [0, 1],
      availableTargetInstanceIds: ['bench-a'],
      selectedEnergyIndex: 1,
      selectedTargetInstanceId: 'bench-a',
    };

    const action = buildEnergyMoveAction(prompt, ['dark-energy', 'xy1-130']);

    expect(action).toEqual({
      type: ActionType.SELECT_ENERGY_MOVE,
      targetPokemonId: 'bench-a',
      extra: {
        energyIndex: 1,
        energyCardId: 'xy1-130',
        targetPokemonId: 'bench-a',
      },
    });
  });

  it('rejects selections that are no longer offered by the server', () => {
    const prompt: EnergyMovePrompt = {
      attackName: 'Y Cyclone',
      availableEnergyIndices: [0],
      availableTargetInstanceIds: ['bench-a'],
      selectedEnergyIndex: 1,
      selectedTargetInstanceId: 'bench-a',
    };

    expect(buildEnergyMoveAction(prompt, ['dark-energy', 'xy1-130'])).toBeNull();
  });
});
