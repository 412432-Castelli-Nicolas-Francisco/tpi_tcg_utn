package ar.edu.utn.frc.tup.piii.shared.seed;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.cards.repository.CardRepository;
import ar.edu.utn.frc.tup.piii.decks.entity.Deck;
import ar.edu.utn.frc.tup.piii.decks.entity.DeckCard;
import ar.edu.utn.frc.tup.piii.decks.repository.DeckCardRepository;
import ar.edu.utn.frc.tup.piii.decks.repository.DeckRepository;
import ar.edu.utn.frc.tup.piii.decks.service.DeckValidationService;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Predicate;

/**
 * Populates deck_cards for the 3 system starter decks seeded by V13 migration.
 * Runs after CardSeedRunner (Order 2). Idempotent — skips if cards already exist.
 */
@Component
@Order(2)
@Profile("!test")
@Slf4j
@RequiredArgsConstructor
public class StarterDeckSeedRunner implements CommandLineRunner {

    private static final int POKEMON_COUNT = 20;
    private static final int ENERGY_COUNT = 20;
    private static final int TRAINER_COUNT = 20;
    private static final int MAX_NON_BASIC_ENERGY_COPIES = 4;

    private final DeckRepository deckRepository;
    private final DeckCardRepository deckCardRepository;
    private final CardRepository cardRepository;
    private final DeckValidationService deckValidationService;

    @Override
    @Transactional
    public void run(String... args) {
        List<Deck> starters = deckRepository.findByIsStarterTrue();
        if (starters.isEmpty()) {
            log.warn("No starter decks found — V13 migration may not have run.");
            return;
        }

        List<Card> allCards = cardRepository.findAll();
        Map<String, Card> cardMap = allCards.stream()
            .collect(LinkedHashMap::new, (map, card) -> map.put(card.getId(), card), LinkedHashMap::putAll);

        for (Deck starter : starters) {
            List<DeckCard> existingCards = deckCardRepository.findByDeckId(starter.getId());
            if (!existingCards.isEmpty() && deckValidationService.validate(existingCards, cardMap).valid()) {
                log.info("Starter deck '{}' already has cards — skipping.", starter.getName());
                continue;
            }
            if (!existingCards.isEmpty()) {
                log.info("Starter deck '{}' is not valid anymore — rebuilding.", starter.getName());
                deckCardRepository.deleteByDeckId(starter.getId());
            }
            populateStarter(starter, allCards);
        }
    }

    private void populateStarter(Deck starter, List<Card> allCards) {
        log.info("Populating starter deck: {}", starter.getName());

        String typeFilter = resolveTypeFilter(starter.getName());

        Predicate<Card> isBasicPokemon = c -> isPokemon(c)
            && c.getSubtypes() != null
            && c.getSubtypes().stream().anyMatch("Basic"::equalsIgnoreCase);

        List<Card> pokemon = prioritizeByType(allCards, typeFilter, isBasicPokemon);

        List<Card> energies = allCards.stream()
            .filter(c -> "Energy".equalsIgnoreCase(c.getSupertype()))
            .filter(c -> c.getSubtypes() != null && c.getSubtypes().stream().anyMatch("Basic"::equalsIgnoreCase))
            .filter(c -> typeFilter == null || (c.getName() != null && c.getName().toLowerCase().contains(typeFilter.toLowerCase())))
            .limit(ENERGY_COUNT)
            .toList();

        List<Card> trainers = allCards.stream()
            .filter(c -> "Trainer".equalsIgnoreCase(c.getSupertype()))
            .limit(TRAINER_COUNT)
            .toList();

        List<DeckCard> deckCards = new ArrayList<>();
        addCappedCards(deckCards, starter.getId(), pokemon, POKEMON_COUNT);
        addEnergyCards(deckCards, starter.getId(), energies, ENERGY_COUNT);
        addCappedCards(deckCards, starter.getId(), trainers, TRAINER_COUNT);

        deckCardRepository.saveAll(deckCards);
        log.info("Starter deck '{}' populated with {} card entries.", starter.getName(), deckCards.size());
    }

    private List<Card> prioritizeByType(List<Card> cards, String typeFilter, Predicate<Card> predicate) {
        Map<String, Card> selected = new LinkedHashMap<>();
        cards.stream()
            .filter(predicate)
            .filter(c -> typeFilter == null || (c.getTypes() != null && c.getTypes().stream().anyMatch(typeFilter::equalsIgnoreCase)))
            .forEach(c -> selected.putIfAbsent(c.getId(), c));
        cards.stream()
            .filter(predicate)
            .forEach(c -> selected.putIfAbsent(c.getId(), c));
        return new ArrayList<>(selected.values());
    }

    private void addCappedCards(List<DeckCard> target, Long deckId, List<Card> cards, int requiredCount) {
        if (cards.isEmpty()) {
            log.warn("No cards available to fill starter deck slot (need {}).", requiredCount);
            return;
        }
        int remaining = requiredCount;
        for (Card card : cards) {
            if (remaining <= 0) {
                break;
            }
            int qty = Math.min(MAX_NON_BASIC_ENERGY_COPIES, remaining);
            target.add(DeckCard.builder()
                .deckId(deckId)
                .cardId(card.getId())
                .quantity(qty)
                .build());
            remaining -= qty;
        }
        if (remaining > 0) {
            log.warn("Not enough distinct cards to fill starter deck slot (missing {}).", remaining);
        }
    }

    private void addEnergyCards(List<DeckCard> target, Long deckId, List<Card> cards, int requiredCount) {
        if (cards.isEmpty()) {
            log.warn("No cards available to fill starter deck slot (need {}).", requiredCount);
            return;
        }
        int perCard = requiredCount / cards.size();
        int remainder = requiredCount % cards.size();
        for (int i = 0; i < cards.size(); i++) {
            int qty = perCard + (i < remainder ? 1 : 0);
            if (qty > 0) {
                target.add(DeckCard.builder()
                    .deckId(deckId)
                    .cardId(cards.get(i).getId())
                    .quantity(qty)
                    .build());
            }
        }
    }

    private boolean isPokemon(Card card) {
        return "Pokémon".equalsIgnoreCase(card.getSupertype()) || "Pokemon".equalsIgnoreCase(card.getSupertype());
    }

    private String resolveTypeFilter(String deckName) {
        String lower = deckName.toLowerCase();
        if (lower.contains("grass")) return "Grass";
        if (lower.contains("fire")) return "Fire";
        if (lower.contains("water")) return "Water";
        return null;
    }
}
