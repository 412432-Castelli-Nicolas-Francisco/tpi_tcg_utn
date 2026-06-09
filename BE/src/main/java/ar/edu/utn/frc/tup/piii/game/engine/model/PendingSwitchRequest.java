package ar.edu.utn.frc.tup.piii.game.engine.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * One pending bench-switch decision queued by an attack effect (Rapid Spin et al.).
 * Lives inside {@link ar.edu.utn.frc.tup.piii.game.engine.GameContext#pendingSwitches}
 * (FIFO) and drives the AttackPhaseState pause: while the queue is non-empty the
 * pipeline does not advance to END_TURN, mirroring the bench-damage pattern.
 *
 * <p>Why a queue: Rapid Spin enqueues attacker first, defender second; the official
 * TCG rule resolves the attacker's switch BEFORE the opponent's, so the prompt
 * to the defender must wait until the attacker confirms.</p>
 *
 * <p>POJO — serialized as part of the GameContext snapshot.</p>
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PendingSwitchRequest {
    /** Player who must pick a benched Pokémon to swap into Active. */
    private Long playerId;
    /** "ATTACK" — attacker's own choice; "FORCED_BY_OPPONENT" — defender forced by Rapid Spin et al. */
    private String reason;
    /** Card that triggered the switch (for auditing/FE display). */
    private String sourceCardId;
    /** Attack name that triggered it. */
    private String sourceAttackName;
}
