package ar.edu.utn.frc.tup.piii.shared.seed;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.cards.repository.CardRepository;
import ar.edu.utn.frc.tup.piii.decks.entity.Deck;
import ar.edu.utn.frc.tup.piii.decks.repository.DeckCardRepository;
import ar.edu.utn.frc.tup.piii.decks.repository.DeckRepository;
import ar.edu.utn.frc.tup.piii.decks.service.StarterDeckFactory;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Seeds the 3 system-level starter decks (userId=null) on app startup.
 * Uses StarterDeckFactory so the template definition lives in one place.
 * Idempotent: skips if all system starters already have cards.
 * Runs after CardSeedRunner (Order 2).
 */
@Component
@Order(2)
@Profile("!test")
@Slf4j
@RequiredArgsConstructor
public class StarterDeckSeedRunner implements CommandLineRunner {

    private final DeckRepository deckRepository;
    private final DeckCardRepository deckCardRepository;
    private final CardRepository cardRepository;
    private final StarterDeckFactory starterDeckFactory;

    @Override
    @Transactional
    public void run(String... args) {
        List<Deck> existing = deckRepository.findByIsStarterTrueAndUserIdIsNull();

        boolean allPopulated = !existing.isEmpty() && existing.stream()
            .allMatch(d -> !deckCardRepository.findByDeckId(d.getId()).isEmpty());
        if (allPopulated) {
            log.info("System starter decks already populated — skipping seed.");
            return;
        }

        // Remove any partial/empty system starters left by older migrations
        if (!existing.isEmpty()) {
            log.info("Found {} system starter deck(s) without cards — cleaning up before rebuild.", existing.size());
            existing.forEach(d -> deckCardRepository.deleteByDeckId(d.getId()));
            deckRepository.deleteAll(existing);
        }

        List<Card> allCards = cardRepository.findAll();
        if (allCards.isEmpty()) {
            log.warn("No cards in catalog — cannot seed system starter decks.");
            return;
        }

        starterDeckFactory.createAndPersist(null, allCards);
        log.info("System starter decks seeded successfully.");
    }
}
