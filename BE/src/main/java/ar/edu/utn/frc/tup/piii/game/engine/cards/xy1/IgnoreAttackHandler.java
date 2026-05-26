package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;

abstract class IgnoreAttackHandler extends Xy1CardHandler {

    private final String cardId;
    private final String attackName;
    private final boolean ignoreWeakness;
    private final boolean ignoreResistance;
    private final boolean ignoreDefenderEffects;

    protected IgnoreAttackHandler(
        String cardId,
        String attackName,
        boolean ignoreWeakness,
        boolean ignoreResistance,
        boolean ignoreDefenderEffects
    ) {
        this.cardId = cardId;
        this.attackName = attackName;
        this.ignoreWeakness = ignoreWeakness;
        this.ignoreResistance = ignoreResistance;
        this.ignoreDefenderEffects = ignoreDefenderEffects;
    }

    @Override
    public String getCardId() {
        return cardId;
    }

    @Override
    public void onBeforeWeaknessCalculation(AttackRequest request, GameContext ctx) {
        if (!isThisAttack(request, attackName)) {
            return;
        }
        request.setIgnoreWeakness(ignoreWeakness);
        request.setIgnoreResistance(ignoreResistance);
        request.setIgnoreDefenderEffects(ignoreDefenderEffects);
    }
}
