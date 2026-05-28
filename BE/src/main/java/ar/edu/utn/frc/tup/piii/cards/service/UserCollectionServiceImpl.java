package ar.edu.utn.frc.tup.piii.cards.service;

import ar.edu.utn.frc.tup.piii.cards.dto.CardResponse;
import ar.edu.utn.frc.tup.piii.cards.dto.CollectionItemResponse;
import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.cards.entity.UserCollection;
import ar.edu.utn.frc.tup.piii.cards.repository.CardRepository;
import ar.edu.utn.frc.tup.piii.cards.repository.UserCollectionRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
@Transactional(readOnly = true)
public class UserCollectionServiceImpl implements UserCollectionService {

    private final UserCollectionRepository userCollectionRepository;
    private final CardRepository cardRepository;

    @Override
    public List<CollectionItemResponse> getMyCollection(Long userId) {
        log.debug("getMyCollection userId={}", userId);
        List<UserCollection> entries = userCollectionRepository.findByUserId(userId);
        return entries.stream()
                .flatMap(uc -> {
                    Optional<Card> card = cardRepository.findById(uc.getCardId());
                    return card.map(c -> new CollectionItemResponse(
                            toCardResponse(c),
                            uc.getQuantity(),
                            uc.getObtainedDate().toString()
                    )).stream();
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
                card.getConvertedRetreatCost()
        );
    }
}
