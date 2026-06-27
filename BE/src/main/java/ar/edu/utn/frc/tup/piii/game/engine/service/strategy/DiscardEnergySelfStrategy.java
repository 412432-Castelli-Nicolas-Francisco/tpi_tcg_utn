package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;

import java.util.List;
import java.util.Map;

/**
 * Discards attached energy from attacker to owner's discard pile.
 * params: count (int|"all"), energyType (string or "ANY").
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

        boolean discardAll = ctx.params().path("count").isTextual()
            && "all".equalsIgnoreCase(ctx.params().path("count").asText());
        int toDiscard = discardAll ? attached.size() : ctx.params().path("count").asInt(0);
        if (!discardAll && toDiscard <= 0) return;

        List<String> discarded = EnergyDiscardSelector.discardMatching(
            attached,
            toDiscard,
            discardAll,
            ctx.params().path("energyType").asText("ANY"),
            ctx.game() == null ? null : ctx.game().getEnergyProfileLookup());
        if (discarded.isEmpty()) return;

        board.getDiscardPile().addAll(discarded);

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
