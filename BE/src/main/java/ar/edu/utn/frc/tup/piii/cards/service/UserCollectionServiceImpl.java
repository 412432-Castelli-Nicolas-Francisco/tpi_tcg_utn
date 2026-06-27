package ar.edu.utn.frc.tup.piii.cards.service;

import ar.edu.utn.frc.tup.piii.cards.dto.CardResponse;
import ar.edu.utn.frc.tup.piii.cards.dto.CardSummaryResponse;
import ar.edu.utn.frc.tup.piii.cards.dto.EnergyProfileDto;
import ar.edu.utn.frc.tup.piii.cards.dto.CollectionItemResponse;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyProfileMapper;
import ar.edu.utn.frc.tup.piii.cards.dto.CollectionStatsResponse;
import ar.edu.utn.frc.tup.piii.cards.dto.CollectionViewResponse;
import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.cards.entity.UserCollection;
import ar.edu.utn.frc.tup.piii.cards.repository.CardRepository;
import ar.edu.utn.frc.tup.piii.cards.repository.UserCollectionRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
@Transactional(readOnly = true)
public class UserCollectionServiceImpl implements UserCollectionService {

    private final UserCollectionRepository userCollectionRepository;
    private final CardRepository cardRepository;

    @Value("${codemon.collection.total-cards-in-set:146}")
    private int totalCardsInSet;

    @Override
    public List<CollectionItemResponse> getMyCollection(Long userId) {
        log.debug("getMyCollection userId={}", userId);
        List<UserCollection> entries = userCollectionRepository.findByUserId(userId);
        if (entries.isEmpty()) return List.of();
        List<String> cardIds = entries.stream().map(UserCollection::getCardId).toList();
        Map<String, Card> cardsById = cardRepository.findAllById(cardIds).stream()
                .collect(Collectors.toMap(Card::getId, Function.identity()));
        return entries.stream()
                .flatMap(uc -> {
                    Card card = cardsById.get(uc.getCardId());
                    return card == null ? java.util.stream.Stream.empty() : java.util.stream.Stream.of(
                            new CollectionItemResponse(
                                    toCardResponse(card),
                                    uc.getQuantity(),
                                    uc.getObtainedDate().toString()));
                })
                .toList();
    }

    @Override
    public Page<CollectionItemResponse> getMyCollectionPage(Long userId, String collectionFilter, Pageable pageable) {
        log.debug("getMyCollectionPage userId={} filter={} page={}", userId, collectionFilter, pageable.getPageNumber());
        Page<Card> cards = cardRepository.findAllForCollection(userId, collectionFilter, null, null, pageable);
        Map<String, UserCollection> ownedMap = userCollectionRepository.findByUserId(userId).stream()
                .collect(Collectors.toMap(UserCollection::getCardId, Function.identity()));
        List<CollectionItemResponse> content = cards.getContent().stream()
                .map(card -> {
                    UserCollection uc = ownedMap.get(card.getId());
                    int quantity = uc != null ? uc.getQuantity() : 0;
                    String obtainedAt = uc != null && uc.getObtainedDate() != null
                            ? uc.getObtainedDate().toString() : null;
                    return new CollectionItemResponse(toCardResponse(card), quantity, obtainedAt);
                })
                .toList();
        return new PageImpl<>(content, pageable, cards.getTotalElements());
    }

    @Override
    public CollectionStatsResponse getCollectionStats(Long userId) {
        log.debug("getCollectionStats userId={}", userId);
        List<UserCollection> entries = userCollectionRepository.findByUserId(userId);

        int totalUniqueCards = entries.size();
        int totalCardsWithQuantity = entries.stream().mapToInt(UserCollection::getQuantity).sum();
        double completionPercentage = Math.round((double) totalUniqueCards / totalCardsInSet * 100 * 100.0) / 100.0;

        List<Object[]> rarityRaw = cardRepository.countByRarityForUser(userId);
        List<Object[]> supertypeRaw = cardRepository.countBySupertypeForUser(userId);

        List<CollectionStatsResponse.RarityDist> rarityDistribution = rarityRaw.stream()
                .map(row -> new CollectionStatsResponse.RarityDist(
                        row[0] != null ? row[0].toString() : "Unknown",
                        ((Number) row[1]).intValue(),
                        totalCardsWithQuantity > 0
                                ? Math.round((double) ((Number) row[1]).intValue() / totalCardsWithQuantity * 1000.0) / 10.0
                                : 0.0
                ))
                .toList();

        List<CollectionStatsResponse.TypeDist> typeDistribution = supertypeRaw.stream()
                .map(row -> new CollectionStatsResponse.TypeDist(
                        row[0] != null ? row[0].toString() : "Unknown",
                        ((Number) row[1]).intValue(),
                        totalCardsWithQuantity > 0
                                ? Math.round((double) ((Number) row[1]).intValue() / totalCardsWithQuantity * 1000.0) / 10.0
                                : 0.0
                ))
                .toList();

        List<UserCollection> recentEntries = entries.stream()
                .sorted((a, b) -> b.getObtainedDate().compareTo(a.getObtainedDate()))
                .limit(6)
                .toList();
        List<String> recentIds = recentEntries.stream().map(UserCollection::getCardId).toList();
        Map<String, Card> recentCardsById = recentIds.isEmpty()
                ? Map.of()
                : cardRepository.findAllById(recentIds).stream()
                        .collect(Collectors.toMap(Card::getId, Function.identity()));
        List<CollectionItemResponse> recentlyObtained = recentEntries.stream()
                .map(uc -> {
                    Card card = recentCardsById.get(uc.getCardId());
                    if (card == null) return null;
                    return new CollectionItemResponse(toCardResponse(card), uc.getQuantity(), uc.getObtainedDate().toString());
                })
                .filter(java.util.Objects::nonNull)
                .toList();

        return new CollectionStatsResponse(
                totalUniqueCards,
                totalCardsInSet,
                completionPercentage,
                totalCardsWithQuantity,
                rarityDistribution,
                typeDistribution,
                recentlyObtained
        );
    }

    @Override
    public CollectionViewResponse getCollectionView(Long userId) {
        log.debug("getCollectionView userId={}", userId);
        List<CardSummaryResponse> cards = cardRepository.findAll().stream()
                .sorted((a, b) -> a.getName().compareToIgnoreCase(b.getName()))
                .map(this::toCardSummary)
                .toList();
        List<CollectionItemResponse> owned = getMyCollection(userId);
        CollectionStatsResponse stats = getCollectionStats(userId);
        return new CollectionViewResponse(cards, owned, stats);
    }

    private CardSummaryResponse toCardSummary(Card card) {
        return new CardSummaryResponse(
                card.getId(),
                card.getName(),
                card.getSupertype(),
                card.getSubtypes(),
                card.getTypes(),
                card.getRarity(),
                card.getHp(),
                card.getImageSmallUrl(),
                card.getImageLargeUrl()
        );
    }

    private CardResponse toCardResponse(Card card) {
        return new CardResponse(
                card.getId(),
                card.getName(),
                card.getNumber(),
                card.getSupertype(),
                card.getSubtypes(),
                card.getRarity(),
                card.getHp(),
                card.getTypes(),
                card.getEvolvesFrom(),
                card.getImageSmallUrl(),
                card.getImageLargeUrl(),
                card.getAttacks(),
                card.getWeaknesses(),
                card.getResistances(),
                card.getAbilities(),
                card.getRetreatCost(),
                card.getConvertedRetreatCost(),
                EnergyProfileDto.from(EnergyProfileMapper.forCard(card)),
                card.getRules(),
                card.getLegalities(),
                card.getArtist(),
                card.getFlavorText(),
                card.getNationalPokedexNumbers()
        );
    }
}
