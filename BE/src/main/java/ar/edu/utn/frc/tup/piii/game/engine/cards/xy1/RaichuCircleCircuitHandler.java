package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;

/**
 * Raichu — xy1-43.
 *
 * Circle Circuit:
 *   "This attack does 20 damage times the number of your Benched Pokémon."
 *
 * The {@code damage} field is {@code "20×"} and the parsed {@link
 * ar.edu.utn.frc.tup.piii.game.engine.model.DamageType} is {@code TIMES}, so
 * {@link ar.edu.utn.frc.tup.piii.game.engine.service.DamageCalculator}
 * computes the final damage as {@code base × bonusDamage = 20 × bonusDamage}.
 * Without a card-specific handler {@code bonusDamage} stays at its default
 * (0) and the attack does no damage.
 *
 * This handler sets {@code bonusDamage} to the attacker's bench size right
 * before damage calculation, completing the formula.
 *
 * <p>See {@code plan-latencia/06-bug-circle-circuit-bench-damage.md} for the
 * full story.
 */
public class RaichuCircleCircuitHandler extends Xy1CardHandler {

    private static final String CARD_ID = "xy1-43";
    private static final String ATTACK_NAME = "Circle Circuit";

    @Override
    public String getCardId() {
        return CARD_ID;
    }

    @Override
    public void onBeforeWeaknessCalculation(AttackRequest request, GameContext ctx) {
        if (!isThisAttack(request, ATTACK_NAME) || ctx == null || ctx.getBoard() == null) {
            return;
        }
        Long attackerId = request.getAttackerPlayerId();
        if (attackerId == null) {
            return;
        }
        PlayerBoard attackerBoard = ctx.getBoard().getBoard(attackerId);
        if (attackerBoard == null) {
            return;
        }
        int benchSize = attackerBoard.getBench() == null ? 0 : attackerBoard.getBench().size();
        request.setBonusDamage(benchSize);
        request.getResult().setBonusDamage(benchSize);
        request.getExtra().put("narrationSourceKey", "BENCH_MULTIPLIER");
        request.getExtra().put("narrationCount", benchSize);
        request.getExtra().put("narrationUnitAmount", request.getBaseDamage());
    }
}
