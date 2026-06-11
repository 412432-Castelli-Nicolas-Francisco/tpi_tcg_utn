package ar.edu.utn.frc.tup.piii.decks.service;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.cards.repository.CardRepository;
import ar.edu.utn.frc.tup.piii.decks.dto.ValidationResponse;
import ar.edu.utn.frc.tup.piii.decks.entity.Deck;
import ar.edu.utn.frc.tup.piii.decks.entity.DeckCard;
import ar.edu.utn.frc.tup.piii.decks.repository.DeckCardRepository;
import ar.edu.utn.frc.tup.piii.decks.repository.DeckRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class CompetitiveDeckService {

    private final DeckRepository deckRepository;
    private final DeckCardRepository deckCardRepository;
    private final CardRepository cardRepository;
    private final DeckValidationService deckValidationService;

    public Deck requireValidOwnedDeck(Long userId, Long deckId) {
        if (deckId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "deckId is required");
        }
        Deck deck = deckRepository.findById(deckId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                "Deck not found: " + deckId));
        if (deck.getUserId() == null || !deck.getUserId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                "Deck does not belong to this user");
        }

        List<DeckCard> entries = deckCardRepository.findByDeckId(deckId);
        Map<String, Card> cards = cardRepository.findAllById(
                entries.stream().map(DeckCard::getCardId).distinct().toList())
            .stream()
            .collect(Collectors.toMap(Card::getId, Function.identity()));
        long distinctCardIds = entries.stream().map(DeckCard::getCardId).distinct().count();
        if (cards.size() != distinctCardIds) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                "Deck references cards that do not exist");
        }
        ValidationResponse validation = deckValidationService.validate(entries, cards);
        if (!validation.valid()) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                String.join("; ", validation.errors()));
        }
        return deck;
    }
}
