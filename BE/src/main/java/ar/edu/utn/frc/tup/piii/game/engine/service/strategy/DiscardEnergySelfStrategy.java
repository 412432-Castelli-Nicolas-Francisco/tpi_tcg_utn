package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Discards attached energy from attacker to owner's discard pile.
 * params: count (int|"all"), energyType (string or "ANY").
 * TODO: energyType filter once EnergyProfile is fully integrated; today
 * we discard FIFO regardless of type.
 */
public class DiscardEnergySelfStrategy implements AttackEffectStrategy {
    private static final String ENERGY_DISCARDED = "ENERGY_DISCARDED";

    @Override public EffectType type() { return EffectType.DISCARD_ENERGY_SELF; }

    @Override
    public void apply(EffectContext ctx) {
        InPlayPokemon attacker = ctx.attacker();
        PlayerBoard board = ctx.attackerBoard();
        if (attacker == null || board == null) return;
        List<String> attached = attacker.getAttachedEnergies();
        if (attached == null || attached.isEmpty()) return;

        int toDiscard;
        if (ctx.params().path("count").isTextual() && "all".equals(ctx.params().path("count").asText())) {
            toDiscard = attached.size();
        } else {
            toDiscard = Math.min(ctx.params().path("count").asInt(0), attached.size());
        }
        if (toDiscard <= 0) return;

        List<String> discarded = new ArrayList<>(toDiscard);
        for (int i = 0; i < toDiscard; i++) {
            String energyCardId = attached.remove(0);
            board.getDiscardPile().add(energyCardId);
            discarded.add(energyCardId);
        }

        if (ctx.game() != null) {
            ctx.game().enqueueEvent(GameEvent.builder()
                .eventType(ENERGY_DISCARDED)
                .gameId(ctx.game().getGameId())
                .payload(Map.of(
                    "playerId", ctx.attackerPlayerId(),
                    "pokemonInstanceId", attacker.getInstanceId(),
                    "cardIds", discarded))
                .build());
        }
    }
}
