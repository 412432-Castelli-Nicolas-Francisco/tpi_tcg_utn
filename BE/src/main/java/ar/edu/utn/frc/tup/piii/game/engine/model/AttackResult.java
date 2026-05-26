package ar.edu.utn.frc.tup.piii.game.engine.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AttackResult {

    private int baseDamage;
    private int bonusDamage;
    private int finalDamage;
    private boolean direct;
    private boolean weaknessApplied;
    private boolean resistanceApplied;
}
