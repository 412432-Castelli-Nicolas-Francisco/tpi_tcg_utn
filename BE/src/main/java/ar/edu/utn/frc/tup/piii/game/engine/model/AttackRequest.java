package ar.edu.utn.frc.tup.piii.game.engine.model;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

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
    private String attackerCardId;

    @Builder.Default
    private boolean ignoreWeakness = false;

    @Builder.Default
    private boolean ignoreResistance = false;

    @Builder.Default
    private boolean ignoreDefenderEffects = false;

    @Builder.Default
    private int baseDamage = 0;

    @Builder.Default
    private int bonusDamage = 0;

    /**
     * Flat attack damage added after the attack formula but before Weakness and
     * Resistance. This stays separate from TIMES multipliers.
     */
    @Builder.Default
    private int flatDamageModifier = 0;

    @Builder.Default
    private int currentDamage = 0;

    @Builder.Default
    private boolean direct = false;

    @Builder.Default
    private boolean targetBenched = false;

    @Builder.Default
    private List<InPlayPokemon> damagedTargets = new ArrayList<>();

    @Builder.Default
    private AttackResult result = new AttackResult();

    @Builder.Default
    private Map<String, Object> extra = new HashMap<>();

    public String getAttackerCardId() {
        if (attackerCardId != null && !attackerCardId.isBlank()) {
            return attackerCardId;
        }
        return attacker == null ? null : attacker.getCardId();
    }

    public void markDamaged(InPlayPokemon target) {
        if (target == null) {
            return;
        }
        boolean alreadyTracked = damagedTargets.stream()
            .filter(Objects::nonNull)
            .anyMatch(existing -> Objects.equals(existing.getInstanceId(), target.getInstanceId()));
        if (!alreadyTracked) {
            damagedTargets.add(target);
        }
    }

    public int damageBeforeWeaknessAndResistance() {
        if (attack == null) {
            return Math.max(0, baseDamage + bonusDamage + flatDamageModifier);
        }
        int effectiveBaseDamage = baseDamage != 0 ? baseDamage : attack.getBaseDamage();
        if (attack.getDamageType() == null) {
            return Math.max(0, effectiveBaseDamage + bonusDamage + flatDamageModifier);
        }
        int formulaDamage = switch (attack.getDamageType()) {
            case FIXED -> effectiveBaseDamage;
            case PLUS -> effectiveBaseDamage + bonusDamage;
            case TIMES -> effectiveBaseDamage * bonusDamage;
            case NONE -> 0;
        };
        return attack.getDamageType() == DamageType.NONE
            ? 0
            : Math.max(0, formulaDamage + flatDamageModifier);
    }
}
