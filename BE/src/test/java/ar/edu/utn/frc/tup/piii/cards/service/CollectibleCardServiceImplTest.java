package ar.edu.utn.frc.tup.piii.cards.service;

import ar.edu.utn.frc.tup.piii.cards.dto.CollectibleCardResponse;
import ar.edu.utn.frc.tup.piii.cards.entity.CollectibleCard;
import ar.edu.utn.frc.tup.piii.cards.repository.CollectibleCardRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CollectibleCardServiceImplTest {

    @Mock
    private CollectibleCardRepository collectibleCardRepository;

    @InjectMocks
    private CollectibleCardServiceImpl collectibleCardService;

    @Test
    void getCatalog_emptyRepository_returnsEmptyList() {
        when(collectibleCardRepository.findAllByDeletedAtIsNull()).thenReturn(List.of());

        List<CollectibleCardResponse> result = collectibleCardService.getCatalog();

        assertThat(result).isEmpty();
    }

    @Test
    void getCatalog_returnsSortedAlphabetically() {
        CollectibleCard zubat = CollectibleCard.builder().id(1L).name("Zubat").imageUrl("z.png").build();
        CollectibleCard abra = CollectibleCard.builder().id(2L).name("Abra").imageUrl("a.png").build();
        CollectibleCard mewtwo = CollectibleCard.builder().id(3L).name("Mewtwo").imageUrl("m.png").build();

        when(collectibleCardRepository.findAllByDeletedAtIsNull())
                .thenReturn(List.of(zubat, abra, mewtwo));

        List<CollectibleCardResponse> result = collectibleCardService.getCatalog();

        assertThat(result).hasSize(3);
        assertThat(result.get(0).name()).isEqualTo("Abra");
        assertThat(result.get(1).name()).isEqualTo("Mewtwo");
        assertThat(result.get(2).name()).isEqualTo("Zubat");
    }

    @Test
    void getCatalog_sortIsCaseInsensitive() {
        CollectibleCard upper = CollectibleCard.builder().id(1L).name("bulbasaur").imageUrl("b.png").build();
        CollectibleCard lower = CollectibleCard.builder().id(2L).name("Abra").imageUrl("a.png").build();

        when(collectibleCardRepository.findAllByDeletedAtIsNull())
                .thenReturn(List.of(upper, lower));

        List<CollectibleCardResponse> result = collectibleCardService.getCatalog();

        // Orden case-insensitive: "Abra" antes que "bulbasaur"
        assertThat(result.get(0).name()).isEqualTo("Abra");
        assertThat(result.get(1).name()).isEqualTo("bulbasaur");
    }

    @Test
    void getCatalog_mapsAllFieldsCorrectly() {
        CollectibleCard card = CollectibleCard.builder()
                .id(42L).name("Pikachu").imageUrl("pikachu.png").build();
        when(collectibleCardRepository.findAllByDeletedAtIsNull()).thenReturn(List.of(card));

        List<CollectibleCardResponse> result = collectibleCardService.getCatalog();

        assertThat(result).hasSize(1);
        assertThat(result.get(0).id()).isEqualTo(42L);
        assertThat(result.get(0).name()).isEqualTo("Pikachu");
        assertThat(result.get(0).imageUrl()).isEqualTo("pikachu.png");
    }

    @Test
    void getCatalog_singleCard_returnedCorrectly() {
        CollectibleCard card = CollectibleCard.builder().id(1L).name("Charizard").imageUrl("char.png").build();
        when(collectibleCardRepository.findAllByDeletedAtIsNull()).thenReturn(List.of(card));

        List<CollectibleCardResponse> result = collectibleCardService.getCatalog();

        assertThat(result).hasSize(1);
        assertThat(result.get(0).name()).isEqualTo("Charizard");
    }
}
