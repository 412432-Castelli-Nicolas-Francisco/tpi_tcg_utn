package ar.edu.utn.frc.tup.piii.game.engine.cards.xy1;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.game.engine.ActivePokemonEventFactory;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.UseAbilityContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.CardMapper;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.shared.exception.GameActionBlockedException;

import java.util.ArrayList;
import java.util.Map;
import java.util.Objects;

public class AegislashStanceChangeHandler extends Xy1CardHandler {

    private static final String ABILITY = "Stance Change";
    private static final String SWORD_FORM = "xy1-85";
    private static final String SHIELD_FORM = "xy1-86";
    private static final CardMapper CARD_MAPPER = new CardMapper();

    private final String cardId;

    public AegislashStanceChangeHandler(String cardId) {
        this.cardId = cardId;
    }

    @Override
    public String getCardId() {
        return cardId;
    }

    @Override
    public void onBeforeUseAbility(UseAbilityContext abilityCtx, GameContext ctx) {
        if (!ABILITY.equals(abilityCtx.getAbilityName())) {
            return;
        }

        InPlayPokemon current = abilityCtx.getPokemon();
        PlayerBoard ownerBoard = findOwnerOfPokemon(ctx, current);

        if (ownerBoard == null || ownerBoard.getActive() == null
                || !Objects.equals(ownerBoard.getActive().getInstanceId(), current.getInstanceId())) {
            throw new GameActionBlockedException("Stance Change: Aegislash must be your Active Pokémon.");
        }

        String otherFormId = SWORD_FORM.equals(current.getCardId()) ? SHIELD_FORM : SWORD_FORM;

        if (!ownerBoard.getHand().contains(otherFormId)) {
            throw new GameActionBlockedException(
                "Stance Change: the other Aegislash form is not in your hand.");
        }

        Card targetCard = ctx.getCardLookup().get(otherFormId);
        if (targetCard == null) {
            throw new GameActionBlockedException(
                "Stance Change: card data not found for " + otherFormId + ".");
        }

        InPlayPokemon newForm = CARD_MAPPER.toInPlay(targetCard);

        // Preserve identity and state across the form change
        newForm.setInstanceId(current.getInstanceId());
        newForm.setTurnsInPlay(current.getTurnsInPlay());
        newForm.setDamage(current.getDamage());
        newForm.setCurrentHp(Math.max(0, newForm.getMaxHp() - current.getDamage()));
        newForm.setAttachedEnergies(new ArrayList<>(current.getAttachedEnergies()));
        newForm.setAttachedTool(current.getAttachedTool());
        current.getMarker().getMarkers().forEach(e ->
            newForm.getMarker().addMarker(e.name(), e.sourceCardId()));
        newForm.getStatusConditions().addAll(current.getStatusConditions());
        // Prevent using Stance Change again this turn on the new form
        newForm.getAbilitiesUsedThisTurn().add(ABILITY);

        // Swap: other form leaves hand; current form card ID returns to hand
        ownerBoard.getHand().remove(otherFormId);
        ownerBoard.getHand().add(current.getCardId());
        ownerBoard.setActive(newForm);
        ctx.enqueueEvent(ActivePokemonEventFactory.entered(
            ctx.getGameId(), ownerBoard.getUserId(), newForm, ActivePokemonEventFactory.SOURCE_EVOLUTION_ACTIVE));

        ctx.enqueueEvent(GameEvent.builder()
            .eventType("POKEMON_EVOLVED")
            .gameId(ctx.getGameId())
            .payload(Map.of(
                "playerId", ownerBoard.getUserId(),
                "fromCardId", current.getCardId(),
                "toCardId", otherFormId,
                "pokemonName", newForm.getName() != null ? newForm.getName() : "Aegislash",
                "stanceChange", true
            ))
            .build());
    }
}
