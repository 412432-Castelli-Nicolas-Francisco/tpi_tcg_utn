package ar.edu.utn.frc.tup.piii.game.engine.model;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AttackRequest {

    private GameContext context;
    private Long attackerPlayerId;
    private InPlayPokemon attacker;
    private InPlayPokemon defender;
    private AttackDefinition attack;

    @Builder.Default
    private int bonusDamage = 0;

    @Builder.Default
    private boolean direct = false;

    @Builder.Default
    private boolean targetBenched = false;
}
