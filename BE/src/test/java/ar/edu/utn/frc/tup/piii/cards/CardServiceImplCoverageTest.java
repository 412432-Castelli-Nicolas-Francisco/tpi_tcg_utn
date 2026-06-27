package ar.edu.utn.frc.tup.piii.cards;

import ar.edu.utn.frc.tup.piii.cards.dto.CardSummaryResponse;
import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.cards.repository.CardRepository;
import ar.edu.utn.frc.tup.piii.cards.service.CardServiceImpl;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CardServiceImplCoverageTest {

    @Mock
    private CardRepository cardRepository;

    @InjectMocks
    private CardServiceImpl cardService;

    // ---- catalogVersion ----

    @Test
    void catalogVersion_fingerprintPresent_returnsIt() {
        when(cardRepository.catalogFingerprint()).thenReturn("146-abc123");

        assertThat(cardService.catalogVersion()).isEqualTo("146-abc123");
    }

    @Test
    void catalogVersion_fingerprintNull_returnsDefault() {
        when(cardRepository.catalogFingerprint()).thenReturn(null);

        assertThat(cardService.catalogVersion()).isEqualTo("0-0");
    }

    // ---- findAllSummaries ----

    @Test
    void findAllSummaries_returnsPageOfSummaries() {
        List<Card> cards = List.of(
                stubCard("xy1-1", "Bulbasaur", "Pokémon", "Common"),
                stubCard("xy1-2", "Ivysaur", "Pokémon", "Uncommon")
        );
        Pageable pageable = PageRequest.of(0, 10);
        when(cardRepository.findAllWithFilters(null, null, null, null, pageable))
                .thenReturn(new PageImpl<>(cards));

        Page<CardSummaryResponse> result = cardService.findAllSummaries(null, null, null, null, pageable);

        assertThat(result.getTotalElements()).isEqualTo(2);
        assertThat(result.getContent()).extracting(CardSummaryResponse::name)
                .containsExactly("Bulbasaur", "Ivysaur");
    }

    @Test
    void findAllSummaries_emptyResult_returnsEmptyPage() {
        Pageable pageable = PageRequest.of(0, 10);
        when(cardRepository.findAllWithFilters(null, null, null, null, pageable))
                .thenReturn(new PageImpl<>(List.of()));

        Page<CardSummaryResponse> result = cardService.findAllSummaries(null, null, null, null, pageable);

        assertThat(result.getTotalElements()).isZero();
    }

    @Test
    void findAllSummaries_withFilters_passesAllFiltersToRepository() {
        Pageable pageable = PageRequest.of(0, 10);
        when(cardRepository.findAllWithFilters("Char", "Pokémon", "Rare", "Fire", pageable))
                .thenReturn(new PageImpl<>(List.of()));

        cardService.findAllSummaries("Char", "Pokémon", "Rare", "Fire", pageable);

        verify(cardRepository).findAllWithFilters("Char", "Pokémon", "Rare", "Fire", pageable);
    }

    @Test
    void findAllSummaries_mapsAllFieldsCorrectly() {
        Card card = Card.builder()
                .id("xy1-5").name("Charizard").number("5")
                .supertype("Pokémon").subtypes(List.of("Stage 2"))
                .types(List.of("Fire")).rarity("Rare Holo")
                .hp("150").imageSmallUrl("small.png").imageLargeUrl("large.png")
                .build();
        Pageable pageable = PageRequest.of(0, 10);
        when(cardRepository.findAllWithFilters(null, null, null, null, pageable))
                .thenReturn(new PageImpl<>(List.of(card)));

        Page<CardSummaryResponse> result = cardService.findAllSummaries(null, null, null, null, pageable);

        CardSummaryResponse summary = result.getContent().get(0);
        assertThat(summary.id()).isEqualTo("xy1-5");
        assertThat(summary.name()).isEqualTo("Charizard");
        assertThat(summary.supertype()).isEqualTo("Pokémon");
        assertThat(summary.subtypes()).containsExactly("Stage 2");
        assertThat(summary.types()).containsExactly("Fire");
        assertThat(summary.rarity()).isEqualTo("Rare Holo");
        assertThat(summary.hp()).isEqualTo("150");
        assertThat(summary.imageSmallUrl()).isEqualTo("small.png");
        assertThat(summary.imageLargeUrl()).isEqualTo("large.png");
    }

    private Card stubCard(String id, String name, String supertype, String rarity) {
        return Card.builder()
                .id(id).name(name).number(id.split("-")[1])
                .supertype(supertype).rarity(rarity)
                .build();
    }
}
