package ar.edu.utn.frc.tup.piii.shared.seed;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.cards.repository.CardRepository;
import ar.edu.utn.frc.tup.piii.decks.entity.Deck;
import ar.edu.utn.frc.tup.piii.decks.entity.DeckCard;
import ar.edu.utn.frc.tup.piii.decks.repository.DeckCardRepository;
import ar.edu.utn.frc.tup.piii.decks.repository.DeckRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;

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

    private final DeckRepository deckRepository;
    private final DeckCardRepository deckCardRepository;
    private final CardRepository cardRepository;

    @Override
    public void run(String... args) {
        List<Deck> starters = deckRepository.findByIsStarterTrue();
        if (starters.isEmpty()) {
            log.warn("No starter decks found — V13 migration may not have run.");
            return;
        }

        for (Deck starter : starters) {
            if (!deckCardRepository.findByDeckId(starter.getId()).isEmpty()) {
                log.info("Starter deck '{}' already has cards — skipping.", starter.getName());
                continue;
            }
            populateStarter(starter);
        }
    }

    private void populateStarter(Deck starter) {
        log.info("Populating starter deck: {}", starter.getName());

        String typeFilter = resolveTypeFilter(starter.getName());

        List<Card> pokemon = cardRepository.findAll().stream()
            .filter(c -> "Pokémon".equalsIgnoreCase(c.getSupertype()) || "Pokemon".equalsIgnoreCase(c.getSupertype()))
            .filter(c -> c.getSubtypes() != null && c.getSubtypes().stream().anyMatch("Basic"::equalsIgnoreCase))
            .filter(c -> typeFilter == null || (c.getTypes() != null && c.getTypes().stream().anyMatch(typeFilter::equalsIgnoreCase)))
            .limit(POKEMON_COUNT)
            .toList();

        List<Card> energies = cardRepository.findAll().stream()
            .filter(c -> "Energy".equalsIgnoreCase(c.getSupertype()))
            .filter(c -> c.getSubtypes() != null && c.getSubtypes().stream().anyMatch("Basic"::equalsIgnoreCase))
            .filter(c -> typeFilter == null || (c.getName() != null && c.getName().toLowerCase().contains(typeFilter.toLowerCase())))
            .limit(ENERGY_COUNT)
            .toList();

        List<Card> trainers = cardRepository.findAll().stream()
            .filter(c -> "Trainer".equalsIgnoreCase(c.getSupertype()))
            .limit(TRAINER_COUNT)
            .toList();

        List<DeckCard> deckCards = new ArrayList<>();
        addCards(deckCards, starter.getId(), pokemon, POKEMON_COUNT);
        addCards(deckCards, starter.getId(), energies, ENERGY_COUNT);
        addCards(deckCards, starter.getId(), trainers, TRAINER_COUNT);

        deckCardRepository.saveAll(deckCards);
        log.info("Starter deck '{}' populated with {} card entries.", starter.getName(), deckCards.size());
    }

    private void addCards(List<DeckCard> target, Long deckId, List<Card> cards, int requiredCount) {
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

    private String resolveTypeFilter(String deckName) {
        String lower = deckName.toLowerCase();
        if (lower.contains("grass")) return "Grass";
        if (lower.contains("fire")) return "Fire";
        if (lower.contains("water")) return "Water";
        return null;
    }
}
