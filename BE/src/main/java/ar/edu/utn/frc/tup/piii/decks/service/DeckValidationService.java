package ar.edu.utn.frc.tup.piii.decks.service;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.decks.dto.ValidationResponse;
import ar.edu.utn.frc.tup.piii.decks.entity.DeckCard;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
@Slf4j
public class DeckValidationService {

    private static final int REQUIRED_TOTAL = 60;
    private static final int MAX_COPIES_PER_NAME = 4;
    private static final int MAX_ACE_SPEC = 1;
    private static final int MAX_SPECIAL_ENERGIES = 4;

    public ValidationResponse validate(List<DeckCard> deckCards, Map<String, Card> cardMap) {
        List<String> errors = new ArrayList<>();

        int totalCards = deckCards.stream().mapToInt(DeckCard::getQuantity).sum();

        // R-DECK-01: exactly 60 cards
        if (totalCards != REQUIRED_TOTAL) {
            errors.add("DECK_SIZE_INVALID: deck must have exactly 60 cards (current: " + totalCards + ")");
        }

        // Build name-based aggregation for copy-limit rules
        Map<String, Integer> countByName = new HashMap<>();
        boolean hasBasicPokemon = false;
        int aceSpecCount = 0;
        int specialEnergyCount = 0;

        for (DeckCard dc : deckCards) {
            Card card = cardMap.get(dc.getCardId());
            if (card == null) {
                log.warn("Card not found in map: {}", dc.getCardId());
                continue;
            }

            List<String> subtypes = card.getSubtypes() != null ? card.getSubtypes() : List.of();
            String supertype = card.getSupertype() != null ? card.getSupertype() : "";

            boolean isBasicEnergy = "Energy".equalsIgnoreCase(supertype)
                && subtypes.stream().anyMatch(s -> "Basic".equalsIgnoreCase(s));
            boolean isSpecialEnergy = "Energy".equalsIgnoreCase(supertype)
                && subtypes.stream().anyMatch(s -> "Special".equalsIgnoreCase(s));
            boolean isPokemon = "Pokémon".equalsIgnoreCase(supertype) || "Pokemon".equalsIgnoreCase(supertype);
            boolean isBasicPokemon = isPokemon
                && subtypes.stream().anyMatch(s -> "Basic".equalsIgnoreCase(s))
                && subtypes.stream().noneMatch(s -> "Restored".equalsIgnoreCase(s));
            boolean isAceSpec = subtypes.stream().anyMatch(s -> "ACE SPEC".equalsIgnoreCase(s));

            // R-DECK-02: track Basic Pokemon
            if (isBasicPokemon) {
                hasBasicPokemon = true;
            }

            // R-DECK-05: track ACE SPEC
            if (isAceSpec) {
                aceSpecCount += dc.getQuantity();
            }

            // R-DECK-07: track Special Energies
            if (isSpecialEnergy) {
                specialEnergyCount += dc.getQuantity();
            }

            // R-DECK-03/04/06: basic energies are unlimited, everything else counts toward name limit
            if (!isBasicEnergy) {
                countByName.merge(card.getName(), dc.getQuantity(), (a, b) -> a + b);
            }
        }

        // R-DECK-02
        if (!hasBasicPokemon) {
            errors.add("NO_BASIC_POKEMON: deck must contain at least 1 Basic Pokemon");
        }

        // R-DECK-03 / R-DECK-06: max 4 copies per card name
        countByName.forEach((name, count) -> {
            if (count > MAX_COPIES_PER_NAME) {
                errors.add("TOO_MANY_COPIES: card \"" + name + "\" appears " + count + " times (max " + MAX_COPIES_PER_NAME + ")");
            }
        });

        // R-DECK-05: max 1 ACE SPEC
        if (aceSpecCount > MAX_ACE_SPEC) {
            errors.add("TOO_MANY_ACE_SPEC: deck can only contain 1 ACE SPEC card (current: " + aceSpecCount + ")");
        }

        // R-DECK-07: max 4 Special Energies
        if (specialEnergyCount > MAX_SPECIAL_ENERGIES) {
            errors.add("TOO_MANY_SPECIAL_ENERGIES: deck can contain at most 4 Special Energy cards (current: " + specialEnergyCount + ")");
        }

        return new ValidationResponse(errors.isEmpty(), errors);
    }
}
