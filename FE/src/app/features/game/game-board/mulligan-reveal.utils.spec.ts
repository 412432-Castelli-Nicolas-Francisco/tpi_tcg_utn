import { ActionType, GameStateDTO } from './game.models';
import {
  buildMulliganAckAction,
  pendingMulliganRevealFromState,
} from './mulligan-reveal.utils';

describe('mulligan reveal helpers', () => {
  const state = {
    currentStateName: 'SETUP',
    setupSubPhase: 'MULLIGAN_REVEAL_PENDING',
    pendingMulliganReveal: {
      revealId: 'reveal-1',
      playerId: 2,
      mulliganCount: 1,
      handCards: ['trainer-a', 'trainer-b'],
      deadlineEpochMs: 0,
      acknowledged: false,
    },
  } as GameStateDTO;

  it('restores only the opponent reveal awaiting this viewer', () => {
    expect(pendingMulliganRevealFromState(state, 1)?.revealId).toBe('reveal-1');
    expect(pendingMulliganRevealFromState(state, 2)).toBeNull();
  });

  it('builds the acknowledgement payload expected by the server', () => {
    expect(buildMulliganAckAction('reveal-1')).toEqual({
      type: ActionType.MULLIGAN_ACK,
      extra: { revealId: 'reveal-1' },
    });
  });
});
