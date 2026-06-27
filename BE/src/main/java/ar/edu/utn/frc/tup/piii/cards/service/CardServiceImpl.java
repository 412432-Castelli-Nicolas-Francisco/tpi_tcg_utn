package ar.edu.utn.frc.tup.piii.cards.service;

import ar.edu.utn.frc.tup.piii.cards.dto.CardResponse;
import ar.edu.utn.frc.tup.piii.cards.dto.CardSummaryResponse;
import ar.edu.utn.frc.tup.piii.cards.dto.EnergyProfileDto;
import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.cards.repository.CardRepository;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyProfileMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Implementation of CardService using JPA and native PostgreSQL queries for array filtering.
 */
@Service
@RequiredArgsConstructor
@Slf4j
@Transactional(readOnly = true)
public class CardServiceImpl implements CardService {

    private final CardRepository cardRepository;

    @Override
    public Page<CardResponse> findAll(String name, String supertype, String rarity,
                                      String type, Pageable pageable) {
        log.debug("findAll name={} supertype={} rarity={} type={} page={}",
            name, supertype, rarity, type, pageable.getPageNumber());
        return cardRepository.findAllWithFilters(name, supertype, rarity, type, pageable)
            .map(this::toResponse);
    }

    @Override
    public Page<CardSummaryResponse> findAllSummaries(String name, String supertype, String rarity,
                                                      String type, Pageable pageable) {
        return cardRepository.findAllWithFilters(name, supertype, rarity, type, pageable)
            .map(this::toSummary);
    }

    @Override
    public CardResponse findById(String id) {
        return cardRepository.findById(id)
            .map(this::toResponse)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "CARD_NOT_FOUND"));
    }

    private CardResponse toResponse(Card card) {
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

    @Override
    public String catalogVersion() {
        String fp = cardRepository.catalogFingerprint();
        return fp != null ? fp : "0-0";
    }

    private CardSummaryResponse toSummary(Card card) {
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

}
