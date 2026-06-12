package ar.edu.utn.frc.tup.piii.decks.service;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.decks.entity.Deck;
import ar.edu.utn.frc.tup.piii.decks.entity.DeckCard;
import ar.edu.utn.frc.tup.piii.decks.repository.DeckCardRepository;
import ar.edu.utn.frc.tup.piii.decks.repository.DeckRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Predicate;

/**
 * Single source of truth for starter deck templates.
 * Creates complete starter decks (Deck + DeckCards) for a given userId.
 * userId=null → system-level starters; userId=N → personal starters on registration.
 * No DB lookup for templates — composition is hardcoded here.
 *
 * Guarantees per deck:
 *  - Exactly 60 cards (basic energies absorb any shortfall from Pokemon/Trainer slots)
 *  - At most 4 copies per card name (tracked by name, not by ID)
 *  - No ACE SPEC trainers
 *  - Only Basic Energies (Special Energies excluded)
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class StarterDeckFactory {

    static final int TOTAL_CARDS    = 60;
    static final int POKEMON_COUNT  = 20;
    static final int TRAINER_COUNT  = 20;
    static final int MAX_COPIES     = 4;

    record StarterDeckConfig(String name, String description, String typeFilter) {}

    static final List<StarterDeckConfig> CONFIGS = List.of(
        new StarterDeckConfig("Starter Deck - Grass", "Grass-type starter deck", "Grass"),
        new StarterDeckConfig("Starter Deck - Fire",  "Fire-type starter deck",  "Fire"),
        new StarterDeckConfig("Starter Deck - Water", "Water-type starter deck", "Water")
    );

    private final DeckRepository deckRepository;
    private final DeckCardRepository deckCardRepository;

    /**
     * Creates and persists the 3 starter decks for the given userId.
     *
     * @param userId   null for system-level starters, non-null for a registering user
     * @param allCards full card catalog to pick from
     */
    public void createAndPersist(Long userId, List<Card> allCards) {
        for (StarterDeckConfig config : CONFIGS) {
            Deck deck = Deck.builder()
                .userId(userId)
                .name(config.name())
                .description(config.description())
                .isFavorite(false)
                .isStarter(true)
                .build();
            deck = deckRepository.save(deck);

            List<DeckCard> cards = buildCards(deck.getId(), config.typeFilter(), allCards);
            deckCardRepository.saveAll(cards);
            int total = cards.stream().mapToInt(DeckCard::getQuantity).sum();
            log.debug("StarterDeckFactory created '{}' for userId={} ({} entries, {} total cards)",
                config.name(), userId, cards.size(), total);
        }
    }

    /**
     * Repopulates an existing starter deck with fresh cards.
     * Same Deck entity is kept (same ID), only its DeckCard rows are replaced.
     * Matches the deck name against CONFIGS to determine the type filter.
     * If no config matches, logs a warning and skips.
     */
    public void repopulateDeck(Deck deck, List<Card> allCards) {
        StarterDeckConfig config = CONFIGS.stream()
            .filter(c -> c.name().equals(deck.getName())
                || (deck.getName() != null
                    && deck.getName().toLowerCase().contains(c.typeFilter().toLowerCase())))
            .findFirst()
            .orElse(null);
        if (config == null) {
            log.warn("Cannot repopulate deck '{}' (id={}) — no matching config.", deck.getName(), deck.getId());
            return;
        }
        deckCardRepository.deleteByDeckId(deck.getId());
        List<DeckCard> newCards = buildCards(deck.getId(), config.typeFilter(), allCards);
        deckCardRepository.saveAll(newCards);
        int total = newCards.stream().mapToInt(DeckCard::getQuantity).sum();
        log.info("Repopulated deck '{}' (id={}, userId={}) with {} cards.",
            deck.getName(), deck.getId(), deck.getUserId(), total);
    }

    // --- card selection ---

    /**
     * FIX R-DECK-01: Pokemon y Trainers llenan hasta su cupo (20 c/u).
     * Las energías básicas absorben cualquier faltante para garantizar exactamente 60 cartas.
     */
    private List<DeckCard> buildCards(Long deckId, String typeFilter, List<Card> allCards) {
        List<Card> pokemon  = pickPokemon(allCards, typeFilter);
        List<Card> energies = pickEnergies(allCards, typeFilter);
        List<Card> trainers = pickTrainers(allCards);

        List<DeckCard> result = new ArrayList<>();
        addCappedCards(result, deckId, pokemon,  POKEMON_COUNT);
        addCappedCards(result, deckId, trainers, TRAINER_COUNT);

        // Energías cubren el resto hasta 60 (garantiza R-DECK-01 si hay al menos 1 energía básica)
        int filled      = result.stream().mapToInt(DeckCard::getQuantity).sum();
        int energySlots = TOTAL_CARDS - filled;
        addEnergyCards(result, deckId, energies, energySlots);

        int total = result.stream().mapToInt(DeckCard::getQuantity).sum();
        if (total != TOTAL_CARDS) {
            log.warn("Starter deck for typeFilter='{}' has {} cards instead of {} — catalog may be too small.",
                typeFilter, total, TOTAL_CARDS);
        }
        return result;
    }

    private List<Card> pickPokemon(List<Card> allCards, String typeFilter) {
        Predicate<Card> isBasic = c -> isPokemon(c)
            && c.getSubtypes() != null
            && c.getSubtypes().stream().anyMatch("Basic"::equalsIgnoreCase);
        LinkedHashMap<String, Card> selected = new LinkedHashMap<>();
        allCards.stream()
            .filter(isBasic)
            .filter(c -> typeFilter == null || (c.getTypes() != null
                         && c.getTypes().stream().anyMatch(typeFilter::equalsIgnoreCase)))
            .forEach(c -> selected.putIfAbsent(c.getId(), c));
        allCards.stream().filter(isBasic).forEach(c -> selected.putIfAbsent(c.getId(), c));
        return new ArrayList<>(selected.values());
    }

    private List<Card> pickEnergies(List<Card> allCards, String typeFilter) {
        return allCards.stream()
            .filter(c -> "Energy".equalsIgnoreCase(c.getSupertype()))
            .filter(c -> c.getSubtypes() != null
                         && c.getSubtypes().stream().anyMatch("Basic"::equalsIgnoreCase))
            .filter(c -> typeFilter == null
                         || (c.getName() != null && c.getName().toLowerCase().contains(typeFilter.toLowerCase())))
            .toList();
    }

    /**
     * FIX R-DECK-05: excluye cartas ACE SPEC de los trainers del starter.
     */
    private List<Card> pickTrainers(List<Card> allCards) {
        return allCards.stream()
            .filter(c -> "Trainer".equalsIgnoreCase(c.getSupertype()))
            .filter(c -> c.getSubtypes() == null
                         || c.getSubtypes().stream().noneMatch("ACE SPEC"::equalsIgnoreCase))
            .limit(TRAINER_COUNT)
            .toList();
    }

    /**
     * FIX R-DECK-03/06: el límite de 4 copias se aplica por nombre de carta (no por ID),
     * para que dos reediciones del mismo Pokemon/Trainer no superen el límite juntas.
     */
    private void addCappedCards(List<DeckCard> target, Long deckId, List<Card> cards, int required) {
        if (cards.isEmpty()) {
            log.warn("No cards available for starter deck slot (need {}).", required);
            return;
        }
        Map<String, Integer> usedByName = new HashMap<>();
        int remaining = required;
        for (Card card : cards) {
            if (remaining <= 0) break;
            int alreadyUsed = usedByName.getOrDefault(card.getName(), 0);
            int canAdd = Math.min(MAX_COPIES - alreadyUsed, remaining);
            if (canAdd <= 0) continue;
            target.add(DeckCard.builder().deckId(deckId).cardId(card.getId()).quantity(canAdd).build());
            usedByName.merge(card.getName(), canAdd, Integer::sum);
            remaining -= canAdd;
        }
        if (remaining > 0) {
            log.warn("Not enough distinct card names to fill starter deck slot (missing {}).", remaining);
        }
    }

    private void addEnergyCards(List<DeckCard> target, Long deckId, List<Card> cards, int required) {
        if (cards.isEmpty()) {
            log.warn("No basic energy cards available (need {} slots).", required);
            return;
        }
        int perCard   = required / cards.size();
        int remainder = required % cards.size();
        for (int i = 0; i < cards.size(); i++) {
            int qty = perCard + (i < remainder ? 1 : 0);
            if (qty > 0) {
                target.add(DeckCard.builder().deckId(deckId).cardId(cards.get(i).getId()).quantity(qty).build());
            }
        }
    }

    private boolean isPokemon(Card card) {
        if (card.getSupertype() == null) return false;
        String s = card.getSupertype();
        return "Pokémon".equalsIgnoreCase(s) || "Pokemon".equalsIgnoreCase(s);
    }
}
