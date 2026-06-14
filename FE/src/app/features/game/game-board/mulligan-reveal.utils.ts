import {
  ActionType,
  GameAction,
  GameStateDTO,
  PendingMulliganRevealDTO,
} from './game.models';

export function pendingMulliganRevealFromState(
  state: GameStateDTO | null,
  viewerId: number | null,
): PendingMulliganRevealDTO | null {
  if (
    !state
    || viewerId === null
    || state.currentStateName !== 'SETUP'
    || state.setupSubPhase !== 'MULLIGAN_REVEAL_PENDING'
  ) {
    return null;
  }
  const pending = state.pendingMulliganReveal;
  if (!pending || pending.acknowledged || pending.playerId === viewerId) {
    return null;
  }
  return pending;
}

export function buildMulliganAckAction(revealId: string): GameAction {
  return {
    type: ActionType.MULLIGAN_ACK,
    extra: { revealId },
  };
}
