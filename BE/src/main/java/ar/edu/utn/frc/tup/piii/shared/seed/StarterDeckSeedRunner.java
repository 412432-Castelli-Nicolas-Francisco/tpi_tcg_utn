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
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Seeds starter decks on app startup.
 * - Creates system-level starter decks (userId=null) if missing
 * - Detects and repopulates broken starter decks (system + user) that lack Pokemon cards
 *   due to the normalize-era bug (b97c947)
 * Uses StarterDeckFactory so the template definition lives in one place.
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
        List<Card> allCards = cardRepository.findAll();
        if (allCards.isEmpty()) {
            log.warn("No cards in catalog — cannot seed starter decks.");
            return;
        }

        // System-level starter decks (userId=null)
        List<Deck> systemDecks = deckRepository.findByIsStarterTrueAndUserIdIsNull();

        if (systemDecks.size() < 3) {
            int missing = 3 - systemDecks.size();
            log.info("Missing {} system starter deck(s) — creating them.", missing);
            starterDeckFactory.createAndPersist(null, allCards);
            // Re-fetch after create
            systemDecks = deckRepository.findByIsStarterTrueAndUserIdIsNull();
        }

        // Repopulate any starter deck (system or user) that has zero Pokemon cards
        repopulateBrokenDecks(allCards, systemDecks);
    }

    private void repopulateBrokenDecks(List<Card> allCards, List<Deck> systemDecks) {
        Map<String, Card> cardMap = allCards.stream()
            .collect(Collectors.toMap(Card::getId, c -> c, (a, b) -> a));

        List<Deck> allStarters = deckRepository.findByIsStarterTrue();
        int repopulated = 0;

        for (Deck deck : allStarters) {
            boolean hasPokemon = deckCardRepository.findByDeckId(deck.getId()).stream()
                .anyMatch(dc -> {
                    Card c = cardMap.get(dc.getCardId());
                    return c != null && isPokemon(c);
                });

            if (hasPokemon) continue;

            log.info("Starter deck '{}' (id={}, userId={}) has no Pokemon — repopulating.",
                deck.getName(), deck.getId(), deck.getUserId());
            starterDeckFactory.repopulateDeck(deck, allCards);
            repopulated++;
        }

        if (repopulated > 0) {
            log.info("Repopulated {} broken starter deck(s).", repopulated);
        } else {
            log.info("All starter decks have Pokemon cards — no fix needed.");
        }
    }

    private boolean isPokemon(Card card) {
        if (card.getSupertype() == null) return false;
        String s = card.getSupertype();
        return "Pokémon".equalsIgnoreCase(s) || "Pokemon".equalsIgnoreCase(s);
    }
}