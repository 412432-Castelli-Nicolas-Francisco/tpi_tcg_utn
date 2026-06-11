package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * scope=ALL  — heal each of your Pokémon by amount (no player choice).
 * scope=BENCH — heal first benched Pokémon by amount (TODO: player choice).
 * scope=ANY  — heal active by amount (TODO: player choice).
 */
public class HealOwnPokemonStrategy implements AttackEffectStrategy {
    private static final String POKEMON_HEALED = "POKEMON_HEALED";

    @Override public EffectType type() { return EffectType.HEAL_OWN_POKEMON; }

    @Override
    public void apply(EffectContext ctx) {
        PlayerBoard board = ctx.attackerBoard();
        if (board == null) return;
        int amount = ctx.params().path("amount").asInt(0);
        if (amount <= 0) return;
        String scope = ctx.params().path("scope").asText("ANY");

        List<InPlayPokemon> targets = new ArrayList<>();
        switch (scope) {
            case "ALL" -> {
                if (board.getActive() != null) targets.add(board.getActive());
                if (board.getBench() != null) targets.addAll(board.getBench());
            }
            case "BENCH" -> {
                if (board.getBench() != null && !board.getBench().isEmpty()) {
                    targets.add(board.getBench().get(0));
                }
            }
            default -> { // ANY
                if (board.getActive() != null) targets.add(board.getActive());
            }
        }

        for (InPlayPokemon p : targets) {
            int healed = Math.min(amount, p.getDamage());
            if (healed > 0) {
                p.setDamage(p.getDamage() - healed);
                p.setCurrentHp(p.getMaxHp() - p.getDamage());
                if (ctx.game() != null) {
                    ctx.game().enqueueEvent(GameEvent.builder()
                        .eventType(POKEMON_HEALED)
                        .gameId(ctx.game().getGameId())
                        .payload(Map.of(
                            "pokemonInstanceId", p.getInstanceId(),
                            "amount", healed))
                        .build());
                }
            }
        }
    }
}
