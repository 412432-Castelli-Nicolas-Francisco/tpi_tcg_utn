package ar.edu.utn.frc.tup.piii.cards;

import ar.edu.utn.frc.tup.piii.cards.dto.CardResponse;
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
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CardServiceTest {

    @Mock
    private CardRepository cardRepository;

    @InjectMocks
    private CardServiceImpl cardService;

    @Test
    void findAll_noFilters_returnsAllCards() {
        // Given
        List<Card> cards = List.of(mockCard("xy1-1", "Venusaur-EX", "Pokémon", "Rare Holo EX"),
            mockCard("xy1-2", "Charizard-EX", "Pokémon", "Rare Holo EX"));
        Pageable pageable = PageRequest.of(0, 20);
        when(cardRepository.findAllWithFilters(null, null, null, null, pageable))
            .thenReturn(new PageImpl<>(cards));

        // When
        Page<CardResponse> result = cardService.findAll(null, null, null, null, pageable);

        // Then
        assertThat(result.getTotalElements()).isEqualTo(2);
        assertThat(result.getContent()).extracting(CardResponse::name)
            .containsExactly("Venusaur-EX", "Charizard-EX");
    }

    @Test
    void findAll_byName_returnsMatchingCards() {
        // Given
        List<Card> cards = List.of(mockCard("xy1-1", "Venusaur-EX", "Pokémon", "Rare Holo EX"));
        Pageable pageable = PageRequest.of(0, 20);
        when(cardRepository.findAllWithFilters("Venusaur", null, null, null, pageable))
            .thenReturn(new PageImpl<>(cards));

        // When
        Page<CardResponse> result = cardService.findAll("Venusaur", null, null, null, pageable);

        // Then
        assertThat(result.getTotalElements()).isEqualTo(1);
        assertThat(result.getContent().get(0).name()).isEqualTo("Venusaur-EX");
    }

    @Test
    void findAll_bySupertype_returnsMatchingCards() {
        // Given
        List<Card> trainers = List.of(mockCard("xy1-10", "Professor's Letter", "Trainer", "Uncommon"));
        Pageable pageable = PageRequest.of(0, 20);
        when(cardRepository.findAllWithFilters(null, "Trainer", null, null, pageable))
            .thenReturn(new PageImpl<>(trainers));

        // When
        Page<CardResponse> result = cardService.findAll(null, "Trainer", null, null, pageable);

        // Then
        assertThat(result.getContent()).allMatch(c -> "Trainer".equals(c.supertype()));
    }

    @Test
    void findAll_byRarity_returnsMatchingCards() {
        // Given
        List<Card> commons = List.of(mockCard("xy1-50", "Oddish", "Pokémon", "Common"));
        Pageable pageable = PageRequest.of(0, 20);
        when(cardRepository.findAllWithFilters(null, null, "Common", null, pageable))
            .thenReturn(new PageImpl<>(commons));

        // When
        Page<CardResponse> result = cardService.findAll(null, null, "Common", null, pageable);

        // Then
        assertThat(result.getContent()).allMatch(c -> "Common".equals(c.rarity()));
    }

    @Test
    void findById_existingCard_returnsCard() {
        // Given
        Card card = mockCard("xy1-1", "Venusaur-EX", "Pokémon", "Rare Holo EX");
        when(cardRepository.findById("xy1-1")).thenReturn(Optional.of(card));

        // When
        CardResponse result = cardService.findById("xy1-1");

        // Then
        assertThat(result.id()).isEqualTo("xy1-1");
        assertThat(result.name()).isEqualTo("Venusaur-EX");
    }

    @Test
    void findById_notFound_throwsNotFoundException() {
        // Given
        when(cardRepository.findById("xy1-999")).thenReturn(Optional.empty());

        // When / Then
        assertThatThrownBy(() -> cardService.findById("xy1-999"))
            .isInstanceOf(ResponseStatusException.class)
            .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                .isEqualTo(HttpStatus.NOT_FOUND));
    }

    @Test
    void findById_pokemonCard_returnsRetreatCostFields() {
        // Given
        List<String> retreat = List.of("Colorless", "Colorless");
        Card card = Card.builder()
            .id("xy1-1")
            .name("Venusaur-EX")
            .number("1")
            .supertype("Pokémon")
            .rarity("Rare Holo EX")
            .hp("180")
            .retreatCost(retreat)
            .convertedRetreatCost(retreat.size())
            .build();
        when(cardRepository.findById("xy1-1")).thenReturn(Optional.of(card));

        // When
        CardResponse result = cardService.findById("xy1-1");

        // Then
        assertThat(result.retreatCost()).isNotNull().hasSize(2);
        assertThat(result.convertedRetreatCost()).isEqualTo(result.retreatCost().size());
    }

    @Test
    void findById_pokemonCard_returnsRawHpStringInResponse() {
        // Given
        Card card = mockCard("xy1-1", "Venusaur-EX", "Pokémon", "Rare Holo EX");
        card.setHp("180");
        when(cardRepository.findById("xy1-1")).thenReturn(Optional.of(card));

        // When
        CardResponse result = cardService.findById("xy1-1");

        // Then — CardResponse.hp is String; service forwards the raw value, no parsing.
        assertThat(result.hp()).isEqualTo("180");
    }

    private Card mockCard(String id, String name, String supertype, String rarity) {
        return Card.builder()
            .id(id)
            .name(name)
            .number(id.split("-")[1])
            .supertype(supertype)
            .rarity(rarity)
            .build();
    }
}
