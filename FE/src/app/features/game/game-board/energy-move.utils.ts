import { ActionType, GameAction, GameStateDTO } from './game.models';

export function energyMoveCardImageUrl(cardId: string): string {
  return `/api/cards/${encodeURIComponent(cardId)}/image/small`;
}

export interface EnergyMovePrompt {
  attackName: string;
  availableEnergyIndices: number[];
  availableTargetInstanceIds: string[];
  selectedEnergyIndex: number | null;
  selectedTargetInstanceId: string | null;
}

export function energyMovePromptFromState(
  state: GameStateDTO | null,
  userId: number | null,
): EnergyMovePrompt | null {
  const pending = state?.pendingEnergyMove;
  if (!state?.awaitingEnergyMoveSelection
      || userId === null
      || state.awaitingEnergyMovePlayerId !== userId
      || !pending) {
    return null;
  }
  return {
    attackName: pending.attackName,
    availableEnergyIndices: [...pending.availableEnergyIndices],
    availableTargetInstanceIds: [...pending.availableTargetInstanceIds],
    selectedEnergyIndex: null,
    selectedTargetInstanceId: null,
  };
}

export function buildEnergyMoveAction(
  prompt: EnergyMovePrompt,
  attachedEnergies: string[],
): GameAction | null {
  const energyIndex = prompt.selectedEnergyIndex;
  const targetPokemonId = prompt.selectedTargetInstanceId;
  if (energyIndex === null || targetPokemonId === null) return null;
  if (!prompt.availableEnergyIndices.includes(energyIndex)
      || !prompt.availableTargetInstanceIds.includes(targetPokemonId)) {
    return null;
  }
  const energyCardId = attachedEnergies[energyIndex];
  if (!energyCardId) return null;
  return {
    type: ActionType.SELECT_ENERGY_MOVE,
    targetPokemonId,
    extra: { energyIndex, energyCardId, targetPokemonId },
  };
}
