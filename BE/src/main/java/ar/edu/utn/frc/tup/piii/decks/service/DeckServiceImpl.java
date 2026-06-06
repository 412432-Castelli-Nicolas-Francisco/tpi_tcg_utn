package ar.edu.utn.frc.tup.piii.decks.service;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.cards.repository.CardRepository;
import ar.edu.utn.frc.tup.piii.decks.dto.DeckCreateRequest;
import ar.edu.utn.frc.tup.piii.decks.dto.DeckDetailResponse;
import ar.edu.utn.frc.tup.piii.decks.dto.DeckResponse;
import ar.edu.utn.frc.tup.piii.decks.dto.DeckUpdateRequest;
import ar.edu.utn.frc.tup.piii.decks.dto.ValidationResponse;
import ar.edu.utn.frc.tup.piii.decks.entity.Deck;
import ar.edu.utn.frc.tup.piii.decks.entity.DeckCard;
import ar.edu.utn.frc.tup.piii.decks.repository.DeckCardRepository;
import ar.edu.utn.frc.tup.piii.decks.repository.DeckRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
@Transactional(readOnly = true)
public class DeckServiceImpl implements DeckService {

    private final DeckRepository deckRepository;
    private final DeckCardRepository deckCardRepository;
    private final CardRepository cardRepository;
    private final DeckValidationService deckValidationService;
    private final StarterDeckFactory starterDeckFactory;

    private static final int MAX_DECKS_PER_USER = 20;

    @Override
    @Transactional
    public DeckResponse createDeck(Long userId, DeckCreateRequest request) {
        log.debug("createDeck userId={} name={}", userId, request.name());
        long userDeckCount = deckRepository.findByUserId(userId).size();
        if (userDeckCount >= MAX_DECKS_PER_USER) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                "DECK_LIMIT_REACHED: user cannot have more than " + MAX_DECKS_PER_USER + " decks");
        }
        Deck deck = Deck.builder()
            .userId(userId)
            .name(request.name())
            .description(request.description())
            .isFavorite(false)
            .isStarter(false)
            .build();
        deck = deckRepository.save(deck);

        List<DeckCard> newCards = List.of();
        if (request.cards() != null && !request.cards().isEmpty()) {
            final Long savedDeckId = deck.getId();
            newCards = request.cards().stream()
                .map(e -> DeckCard.builder()
                    .deckId(savedDeckId)
                    .cardId(e.cardId())
                    .quantity(e.quantity())
                    .build())
                .toList();
            deckCardRepository.saveAll(newCards);
        }

        int total = newCards.stream().mapToInt(DeckCard::getQuantity).sum();
        Map<String, Card> cardMap = loadCardMap(newCards);
        ValidationResponse validation = deckValidationService.validate(newCards, cardMap);
        return toDeckResponse(deck, total, validation, cardMap);
    }

    @Override
    public List<DeckResponse> getDecksByUser(Long userId) {
        log.debug("getDecksByUser userId={}", userId);
        return deckRepository.findByUserId(userId).stream()
            .map(deck -> {
                List<DeckCard> deckCards = deckCardRepository.findByDeckId(deck.getId());
                Map<String, Card> cardMap = loadCardMap(deckCards);
                ValidationResponse validation = deckValidationService.validate(deckCards, cardMap);
                int total = deckCards.stream().mapToInt(DeckCard::getQuantity).sum();
                return toDeckResponse(deck, total, validation, cardMap);
            })
            .sorted((a, b) -> Boolean.compare(b.isFavorite(), a.isFavorite()))
            .toList();
    }

    @Override
    public DeckDetailResponse getDeckById(Long deckId, Long userId) {
        log.debug("getDeckById deckId={} userId={}", deckId, userId);
        Deck deck = requireDeckReadAccess(deckId, userId);
        List<DeckCard> deckCards = deckCardRepository.findByDeckId(deckId);
        Map<String, Card> cardMap = loadCardMap(deckCards);
        ValidationResponse validation = deckValidationService.validate(deckCards, cardMap);
        return toDeckDetailResponse(deck, deckCards, cardMap, validation);
    }

    @Override
    @Transactional
    public DeckDetailResponse updateDeck(Long deckId, Long userId, DeckUpdateRequest request) {
        log.debug("updateDeck deckId={} userId={}", deckId, userId);
        Deck deck = requireDeckOwnership(deckId, userId);
        if (deck.isStarter()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "CANNOT_MODIFY_STARTER_DECK");
        }
        if (request.name() != null) {
            deck.setName(request.name());
        }
        if (request.description() != null) {
            deck.setDescription(request.description());
        }
        deck = deckRepository.save(deck);

        deckCardRepository.deleteByDeckId(deckId);
        deckCardRepository.flush();

        List<DeckCard> newCards = List.of();
        if (request.cards() != null) {
            final Long savedDeckId = deck.getId();
            newCards = request.cards().stream()
                .map(e -> DeckCard.builder()
                    .deckId(savedDeckId)
                    .cardId(e.cardId())
                    .quantity(e.quantity())
                    .build())
                .toList();
            deckCardRepository.saveAll(newCards);
        }

        Map<String, Card> cardMap = loadCardMap(newCards);
        ValidationResponse validation = deckValidationService.validate(newCards, cardMap);
        return toDeckDetailResponse(deck, newCards, cardMap, validation);
    }

    @Override
    @Transactional
    public void deleteDeck(Long deckId, Long userId) {
        log.debug("deleteDeck deckId={} userId={}", deckId, userId);
        Deck deck = requireDeckOwnership(deckId, userId);
        if (deck.isStarter()) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "CANNOT_DELETE_STARTER");
        }
        deck.setDeletedAt(LocalDateTime.now());
        deckRepository.save(deck);
    }

    @Override
    public ValidationResponse validateDeck(Long deckId, Long userId) {
        log.debug("validateDeck deckId={} userId={}", deckId, userId);
        Deck deck = requireDeckReadAccess(deckId, userId);
        List<DeckCard> deckCards = deckCardRepository.findByDeckId(deck.getId());
        Map<String, Card> cardMap = loadCardMap(deckCards);
        return deckValidationService.validate(deckCards, cardMap);
    }

    @Override
    @Transactional
    public Boolean toggleFavorite(Long deckId, Long userId) {
        log.debug("toggleFavorite deckId={} userId={}", deckId, userId);
        Deck deck = requireDeckOwnership(deckId, userId);
        boolean newState = !deck.isFavorite();
        if (newState) {
            deckRepository.findByUserIdAndIsFavoriteTrue(userId)
                .filter(prev -> !prev.getId().equals(deckId))
                .ifPresent(prev -> {
                    prev.setFavorite(false);
                    deckRepository.save(prev);
                });
        }
        deck.setFavorite(newState);
        deckRepository.save(deck);
        return newState;
    }

    @Override
    public List<DeckResponse> getStarters() {
        log.debug("getStarters");
        return deckRepository.findByIsStarterTrue().stream()
            .map(deck -> {
                List<DeckCard> deckCards = deckCardRepository.findByDeckId(deck.getId());
                Map<String, Card> cardMap = loadCardMap(deckCards);
                ValidationResponse validation = deckValidationService.validate(deckCards, cardMap);
                int total = deckCards.stream().mapToInt(DeckCard::getQuantity).sum();
                return toDeckResponse(deck, total, validation, cardMap);
            })
            .toList();
    }

    @Override
    @Transactional
    public DeckResponse copyStarter(Long starterId, Long userId) {
        log.debug("copyStarter starterId={} userId={}", starterId, userId);
        Deck starter = deckRepository.findById(starterId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "DECK_NOT_FOUND"));
        if (!starter.isStarter()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "DECK_IS_NOT_STARTER");
        }

        Deck copy = Deck.builder()
            .userId(userId)
            .name("Copy of " + starter.getName())
            .description(starter.getDescription())
            .isFavorite(false)
            .isStarter(false)
            .build();
        copy = deckRepository.save(copy);

        List<DeckCard> starterCards = deckCardRepository.findByDeckId(starterId);
        final Long copyId = copy.getId();
        List<DeckCard> copiedCards = starterCards.stream()
            .map(sc -> DeckCard.builder()
                .deckId(copyId)
                .cardId(sc.getCardId())
                .quantity(sc.getQuantity())
                .build())
            .toList();
        deckCardRepository.saveAll(copiedCards);

        Map<String, Card> cardMap = loadCardMap(copiedCards);
        ValidationResponse validation = deckValidationService.validate(copiedCards, cardMap);
        int total = copiedCards.stream().mapToInt(DeckCard::getQuantity).sum();
        return toDeckResponse(copy, total, validation, cardMap);
    }

    @Override
    @Transactional
    public void assignStarterDecksToUser(Long userId) {
        List<Card> allCards = cardRepository.findAll();
        if (allCards.isEmpty()) {
            throw new IllegalStateException("No cards available to build starter decks");
        }
        starterDeckFactory.createAndPersist(userId, allCards);
        log.info("assignStarterDecksToUser completed for userId={}", userId);
    }

    // --- helpers ---

    private Deck requireDeckExists(Long deckId) {
        return deckRepository.findById(deckId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "DECK_NOT_FOUND"));
    }

    private Deck requireDeckReadAccess(Long deckId, Long userId) {
        Deck deck = requireDeckExists(deckId);
        if (!deck.isStarter() && !deck.getUserId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "DECK_ACCESS_DENIED");
        }
        return deck;
    }

    private Deck requireDeckOwnership(Long deckId, Long userId) {
        Deck deck = requireDeckExists(deckId);
        if (deck.getUserId() == null || !deck.getUserId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "DECK_ACCESS_DENIED");
        }
        return deck;
    }

    private Map<String, Card> loadCardMap(List<DeckCard> deckCards) {
        if (deckCards.isEmpty()) {
            return Map.of();
        }
        List<String> cardIds = deckCards.stream().map(DeckCard::getCardId).distinct().toList();
        return cardRepository.findAllById(cardIds).stream()
            .collect(Collectors.toMap(Card::getId, c -> c));
    }

    private DeckResponse toDeckResponse(Deck deck, int cardCount, ValidationResponse validation,
                                         Map<String, Card> cardMap) {
        List<String> previewUrls = cardMap.values().stream()
            .filter(c -> c.getImageSmallUrl() != null)
            .map(Card::getImageSmallUrl)
            .distinct()
            .limit(4)
            .toList();
        return new DeckResponse(
            deck.getId(),
            deck.getName(),
            cardCount,
            deck.isFavorite(),
            deck.isStarter(),
            validation.valid(),
            validation.errors(),
            previewUrls
        );
    }

    private DeckDetailResponse toDeckDetailResponse(Deck deck, List<DeckCard> deckCards,
                                                     Map<String, Card> cardMap,
                                                     ValidationResponse validation) {
        int total = deckCards.stream().mapToInt(DeckCard::getQuantity).sum();
        List<DeckDetailResponse.DeckCardDetail> details = deckCards.stream()
            .map(dc -> {
                Card card = cardMap.get(dc.getCardId());
                String cardName = card != null ? card.getName() : dc.getCardId();
                String rarity = card != null ? card.getRarity() : null;
                String imageUrl = card != null ? card.getImageSmallUrl() : null;
                return new DeckDetailResponse.DeckCardDetail(dc.getCardId(), cardName, dc.getQuantity(), rarity, imageUrl);
            })
            .toList();
        return new DeckDetailResponse(
            deck.getId(),
            deck.getName(),
            deck.getDescription(),
            total,
            deck.isFavorite(),
            deck.isStarter(),
            validation.valid(),
            validation.errors(),
            details
        );
    }
}
