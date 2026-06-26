package ar.edu.utn.frc.tup.piii.cards.service;

import ar.edu.utn.frc.tup.piii.cards.dto.CollectionItemResponse;
import ar.edu.utn.frc.tup.piii.cards.dto.CollectionStatsResponse;
import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.cards.entity.UserCollection;
import ar.edu.utn.frc.tup.piii.cards.repository.CardRepository;
import ar.edu.utn.frc.tup.piii.cards.repository.UserCollectionRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserCollectionServiceImplEdgeCasesTest {

    @Mock
    private UserCollectionRepository userCollectionRepository;

    @Mock
    private CardRepository cardRepository;

    @InjectMocks
    private UserCollectionServiceImpl userCollectionService;

    // ---- getMyCollectionPage: uc presente pero obtainedDate == null ----

    @Test
    void getMyCollectionPage_ownedCardWithNullObtainedDate_returnsNullObtainedAt() {
        Long userId = 1L;
        Pageable pageable = PageRequest.of(0, 10);
        Card card = stubCard("xy1-1", "Bulbasaur");
        Page<Card> cardPage = new PageImpl<>(List.of(card), pageable, 1);

        // La carta está en la colección pero obtainedDate es null
        UserCollection uc = UserCollection.builder()
                .id(1L).userId(userId).cardId("xy1-1").quantity(2).obtainedDate(null).build();

        when(cardRepository.findAllForCollection(eq(userId), eq("owned"), isNull(), isNull(), eq(pageable)))
                .thenReturn(cardPage);
        when(userCollectionRepository.findByUserId(userId)).thenReturn(List.of(uc));

        Page<CollectionItemResponse> result = userCollectionService.getMyCollectionPage(userId, "owned", pageable);

        assertThat(result.getContent()).hasSize(1);
        assertThat(result.getContent().get(0).quantity()).isEqualTo(2);
        // uc != null pero obtainedDate == null → obtainedAt debe ser null
        assertThat(result.getContent().get(0).obtainedAt()).isNull();
    }

    // ---- getCollectionStats: totalCardsWithQuantity == 0 → porcentaje en distribuciones = 0.0 ----

    @Test
    void getCollectionStats_zeroTotalQuantity_distributionPercentagesAreZero() {
        ReflectionTestUtils.setField(userCollectionService, "totalCardsInSet", 100);

        LocalDateTime date = LocalDateTime.of(2025, 1, 1, 10, 0);
        // quantity=0 → totalCardsWithQuantity=0
        UserCollection uc = UserCollection.builder()
                .id(1L).userId(1L).cardId("xy1-1").quantity(0).obtainedDate(date).build();

        List<Object[]> rarityData = new ArrayList<>();
        rarityData.add(new Object[]{"Common", 5});

        List<Object[]> supertypeData = new ArrayList<>();
        supertypeData.add(new Object[]{"Pokémon", 5});

        when(userCollectionRepository.findByUserId(1L)).thenReturn(List.of(uc));
        when(cardRepository.countByRarityForUser(1L)).thenReturn(rarityData);
        when(cardRepository.countBySupertypeForUser(1L)).thenReturn(supertypeData);
        when(cardRepository.findAllById(anyList())).thenReturn(List.of(stubCard("xy1-1", "Bulbasaur")));

        CollectionStatsResponse stats = userCollectionService.getCollectionStats(1L);

        // totalCardsWithQuantity > 0 es false → rama else → 0.0
        assertThat(stats.rarityDistribution()).hasSize(1);
        assertThat(stats.rarityDistribution().get(0).percentage()).isEqualTo(0.0);
        assertThat(stats.typeDistribution()).hasSize(1);
        assertThat(stats.typeDistribution().get(0).percentage()).isEqualTo(0.0);
    }

    // ---- getCollectionStats: carta reciente no encontrada en catálogo → filtrada ----

    @Test
    void getCollectionStats_recentCardNotInCatalog_isFilteredOutOfRecentlyObtained() {
        ReflectionTestUtils.setField(userCollectionService, "totalCardsInSet", 100);

        LocalDateTime date = LocalDateTime.of(2025, 6, 1, 10, 0);
        UserCollection uc = UserCollection.builder()
                .id(1L).userId(1L).cardId("deleted-card").quantity(1).obtainedDate(date).build();

        when(userCollectionRepository.findByUserId(1L)).thenReturn(List.of(uc));
        when(cardRepository.countByRarityForUser(1L)).thenReturn(List.of());
        when(cardRepository.countBySupertypeForUser(1L)).thenReturn(List.of());
        // "deleted-card" no está en el catálogo → recentCardsById no lo contiene → card == null
        when(cardRepository.findAllById(anyList())).thenReturn(List.of());

        CollectionStatsResponse stats = userCollectionService.getCollectionStats(1L);

        // El null fue filtrado por Objects::nonNull
        assertThat(stats.recentlyObtained()).isEmpty();
    }

    // ---- getCollectionStats: varios recientes, uno huérfano → solo los válidos aparecen ----

    @Test
    void getCollectionStats_mixedRecentCards_orphanedOnesFiltered() {
        ReflectionTestUtils.setField(userCollectionService, "totalCardsInSet", 100);

        LocalDateTime date1 = LocalDateTime.of(2025, 6, 1, 10, 0);
        LocalDateTime date2 = LocalDateTime.of(2025, 6, 2, 10, 0);

        UserCollection uc1 = UserCollection.builder()
                .id(1L).userId(1L).cardId("xy1-1").quantity(1).obtainedDate(date1).build();
        UserCollection uc2 = UserCollection.builder()
                .id(2L).userId(1L).cardId("orphan").quantity(1).obtainedDate(date2).build();

        Card card1 = stubCard("xy1-1", "Bulbasaur");

        when(userCollectionRepository.findByUserId(1L)).thenReturn(List.of(uc1, uc2));
        when(cardRepository.countByRarityForUser(1L)).thenReturn(List.of());
        when(cardRepository.countBySupertypeForUser(1L)).thenReturn(List.of());
        // Solo xy1-1 está en el catálogo; "orphan" no
        when(cardRepository.findAllById(anyList())).thenReturn(List.of(card1));

        CollectionStatsResponse stats = userCollectionService.getCollectionStats(1L);

        assertThat(stats.recentlyObtained()).hasSize(1);
        assertThat(stats.recentlyObtained().get(0).card().id()).isEqualTo("xy1-1");
    }

    private Card stubCard(String id, String name) {
        return Card.builder()
                .id(id).name(name).number("1")
                .supertype("Pokémon").subtypes(List.of("Basic"))
                .rarity("Common")
                .build();
    }
}
