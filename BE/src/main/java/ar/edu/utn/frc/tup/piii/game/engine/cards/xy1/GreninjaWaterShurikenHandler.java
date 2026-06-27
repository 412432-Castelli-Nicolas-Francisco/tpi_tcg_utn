package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.UseAbilityContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.shared.exception.GameActionBlockedException;

import java.util.Map;

public class GreninjaWaterShurikenHandler extends Xy1CardHandler {

    private static final String ABILITY = "Water Shuriken";
    private static final int TOTAL_DAMAGE = 30;

    @Override
    public String getCardId() {
        return "xy1-41";
    }

    @Override
    public void onBeforeUseAbility(UseAbilityContext abilityCtx, GameContext ctx) {
        if (!ABILITY.equals(abilityCtx.getAbilityName())) {
            return;
        }

        Map<String, Object> extra = abilityCtx.getExtra();
        String sourceId = (String) extra.get("sourceInstanceId");
        String destId = (String) extra.get("destinationInstanceId");

        if (sourceId == null || destId == null) {
            throw new GameActionBlockedException(
                "Water Shuriken: sourceInstanceId and destinationInstanceId are required.");
        }

        PlayerBoard ownerBoard = findOwnerOfPokemon(ctx, abilityCtx.getPokemon());
        if (ownerBoard == null) {
            throw new GameActionBlockedException("Water Shuriken: ability user board not found.");
        }
        PlayerBoard opponentBoard = opponentOf(ctx, ownerBoard);
        if (opponentBoard == null) {
            throw new GameActionBlockedException("Water Shuriken: opponent board not found.");
        }

        InPlayPokemon source = ownerBoard.getAllPokemonInPlay().stream()
            .filter(p -> sourceId.equals(p.getInstanceId()))
            .findFirst()
            .orElseThrow(() -> new GameActionBlockedException(
                "Water Shuriken: source Pokemon not found on your board."));

        if (source.getDamage() < TOTAL_DAMAGE) {
            throw new GameActionBlockedException(
                "Water Shuriken: source Pokemon needs at least 3 damage counters to move.");
        }

        InPlayPokemon destination = opponentBoard.getAllPokemonInPlay().stream()
            .filter(p -> destId.equals(p.getInstanceId()))
            .findFirst()
            .orElseThrow(() -> new GameActionBlockedException(
                "Water Shuriken: destination Pokemon not found on opponent's board."));

        source.heal(TOTAL_DAMAGE);
        destination.applyDamage(TOTAL_DAMAGE);

        ctx.enqueueEvent(GameEvent.builder()
            .eventType("DAMAGE_COUNTERS_MOVED")
            .gameId(ctx.getGameId())
            .payload(Map.of(
                "sourceInstanceId", sourceId,
                "sourcePokemonName", source.getName() != null ? source.getName() : "",
                "destinationInstanceId", destId,
                "destinationPokemonName", destination.getName() != null ? destination.getName() : "",
                "counters", 3
            ))
            .build());
    }
}
