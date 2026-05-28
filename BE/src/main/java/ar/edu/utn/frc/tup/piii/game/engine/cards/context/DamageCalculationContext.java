package ar.edu.utn.frc.tup.piii.game.engine.cards.context;

import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import lombok.Getter;

@Getter
public class DamageCalculationContext {

    private final InPlayPokemon attacker;
    private final InPlayPokemon defender;
    private final AttackDefinition attack;
    private final boolean direct;
    private final boolean targetBenched;
    private int damage;

    public DamageCalculationContext(
        InPlayPokemon attacker,
        InPlayPokemon defender,
        AttackDefinition attack,
        int damage,
        boolean direct,
        boolean targetBenched
    ) {
        this.attacker = attacker;
        this.defender = defender;
        this.attack = attack;
        this.damage = damage;
        this.direct = direct;
        this.targetBenched = targetBenched;
    }

    public void reduceDamage(int amount) {
        damage = Math.max(0, damage - Math.max(0, amount));
    }

    public void increaseDamage(int amount) {
        damage += Math.max(0, amount);
    }

    public void setDamage(int damage) {
        this.damage = Math.max(0, damage);
    }
}
