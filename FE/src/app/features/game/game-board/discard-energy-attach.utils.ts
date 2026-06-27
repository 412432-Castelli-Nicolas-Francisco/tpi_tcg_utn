import { ActionType, GameAction, GameStateDTO } from './game.models';

export type AttachSelectionMode = 'FIXED' | 'COIN_FLIP';

export interface DiscardEnergyAttachPrompt {
  attackName: string;
  energyType: string;
  count: number;
  headsCount: number;
  selectionMode: AttachSelectionMode;
  energyCardIds: string[];
  availableInstanceIds: string[];
  distinctTargets: boolean;
  selected: string[];
}

export function discardEnergyAttachPromptFromState(
  state: GameStateDTO | null,
  userId: number | null,
): DiscardEnergyAttachPrompt | null {
  const pending = state?.pendingDiscardEnergyAttach;
  if (!state?.awaitingAttachSelection
      || userId === null
      || state.awaitingAttachSelectionPlayerId !== userId
      || !pending) {
    return null;
  }
  const ownBoard = state.player1?.userId === userId ? state.player1 : state.player2;
  return {
    attackName: pending.attackName,
    energyType: pending.energyType ?? 'ANY',
    count: pending.count,
    headsCount: pending.headsCount ?? 0,
    selectionMode: pending.selectionMode === 'FIXED' ? 'FIXED' : 'COIN_FLIP',
    energyCardIds: [...pending.energyCardIds],
    availableInstanceIds: (ownBoard?.bench ?? []).map(pokemon => pokemon.instanceId),
    distinctTargets: pending.distinctTargets,
    selected: [],
  };
}

export function attachSelectionDescriptionKey(
  distinctTargets: boolean,
  selectionMode: AttachSelectionMode,
): string {
  if (distinctTargets) return 'GAME.MODAL.GEOMANCY_DESCRIPTION';
  return selectionMode === 'FIXED'
    ? 'GAME.MODAL.ATTACH_FROM_DISCARD_FIXED_DESCRIPTION'
    : 'GAME.MODAL.ATTACH_FROM_DISCARD_DESCRIPTION';
}

export function buildAttachTargetsAction(selected: string[], count: number): GameAction | null {
  if (selected.length !== count) return null;
  return {
    type: ActionType.SELECT_ATTACH_TARGETS,
    extra: { selectedInstanceIds: selected },
  };
}
