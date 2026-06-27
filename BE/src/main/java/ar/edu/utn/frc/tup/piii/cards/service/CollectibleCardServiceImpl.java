package ar.edu.utn.frc.tup.piii.cards.service;

import ar.edu.utn.frc.tup.piii.cards.dto.CollectibleCardResponse;
import ar.edu.utn.frc.tup.piii.cards.entity.CollectibleCard;
import ar.edu.utn.frc.tup.piii.cards.repository.CollectibleCardRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
@Transactional(readOnly = true)
public class CollectibleCardServiceImpl implements CollectibleCardService {

    private final CollectibleCardRepository collectibleCardRepository;

    @Override
    public List<CollectibleCardResponse> getCatalog() {
        log.debug("getCollectibleCatalog");
        return collectibleCardRepository.findAllByDeletedAtIsNull().stream()
                .sorted(Comparator.comparing(CollectibleCard::getName, String.CASE_INSENSITIVE_ORDER))
                .map(c -> new CollectibleCardResponse(c.getId(), c.getName(), c.getImageUrl()))
                .toList();
    }
}
