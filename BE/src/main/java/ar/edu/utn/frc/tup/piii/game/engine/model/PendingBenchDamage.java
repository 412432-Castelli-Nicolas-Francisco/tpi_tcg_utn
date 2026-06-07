package ar.edu.utn.frc.tup.piii.game.engine.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Snapshot of an in-flight bench-spread attack that is paused waiting for the
 * attacker to pick which benched Pokémon take the damage. The pipeline has
 * already resolved active-target damage and stops before post-damage handlers;
 * SELECT_BENCH_TARGETS reads this to apply the chosen damage and resume the
 * post-segment of the pipeline. POJO — serialized as part of GameContext.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PendingBenchDamage {
    private String attackerInstanceId;
    private String attackerCardId;
    private String defenderInstanceId;
    private String attackName;
    private int amount;
    private int count;
    private boolean applyWeaknessResistance;
}
