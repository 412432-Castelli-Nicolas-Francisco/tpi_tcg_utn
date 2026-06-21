package ar.edu.utn.frc.tup.piii.cards.service;

import ar.edu.utn.frc.tup.piii.cards.dto.CollectionItemResponse;
import ar.edu.utn.frc.tup.piii.cards.dto.CollectionStatsResponse;
import ar.edu.utn.frc.tup.piii.cards.dto.CollectionViewResponse;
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
import java.util.Arrays;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserCollectionServiceImplTest {

    @Mock
    private UserCollectionRepository userCollectionRepository;

    @Mock
    private CardRepository cardRepository;

    @InjectMocks
    private UserCollectionServiceImpl userCollectionService;

    // ---- getMyCollection ----

    @Test
    void getMyCollection_emptyCollection_returnsEmptyList() {
        when(userCollectionRepository.findByUserId(1L)).thenReturn(List.of());

        List<CollectionItemResponse> result = userCollectionService.getMyCollection(1L);

        assertThat(result).isEmpty();
    }

    @Test
    void getMyCollection_withCards_returnsCollectionItems() {
        LocalDateTime obtained = LocalDateTime.of(2025, 1, 15, 10, 0);
        UserCollection uc = UserCollection.builder()
                .id(1L).userId(1L).cardId("xy1-1").quantity(3).obtainedDate(obtained).build();
        Card card = stubCard("xy1-1", "Bulbasaur");

        when(userCollectionRepository.findByUserId(1L)).thenReturn(List.of(uc));
        when(cardRepository.findAllById(List.of("xy1-1"))).thenReturn(List.of(card));

        List<CollectionItemResponse> result = userCollectionService.getMyCollection(1L);

        assertThat(result).hasSize(1);
        assertThat(result.get(0).card().id()).isEqualTo("xy1-1");
        assertThat(result.get(0).card().name()).isEqualTo("Bulbasaur");
        assertThat(result.get(0).quantity()).isEqualTo(3);
        assertThat(result.get(0).obtainedAt()).isEqualTo(obtained.toString());
    }

    @Test
    void getMyCollection_cardNotInCatalog_skipsOrphanedEntry() {
        LocalDateTime obtained = LocalDateTime.of(2025, 1, 15, 10, 0);
        UserCollection uc = UserCollection.builder()
                .id(1L).userId(1L).cardId("deleted-card").quantity(1).obtainedDate(obtained).build();

        when(userCollectionRepository.findByUserId(1L)).thenReturn(List.of(uc));
        when(cardRepository.findAllById(List.of("deleted-card"))).thenReturn(List.of());

        List<CollectionItemResponse> result = userCollectionService.getMyCollection(1L);

        assertThat(result).isEmpty();
    }

    // ---- getMyCollectionPage ----

    @Test
    void getMyCollectionPage_returnsPagedResults() {
        Long userId = 1L;
        Pageable pageable = PageRequest.of(0, 10);
        Card card = stubCard("xy1-1", "Bulbasaur");
        Page<Card> cardPage = new PageImpl<>(List.of(card), pageable, 1);

        LocalDateTime obtained = LocalDateTime.of(2025, 3, 1, 8, 0);
        UserCollection uc = UserCollection.builder()
                .id(1L).userId(userId).cardId("xy1-1").quantity(2).obtainedDate(obtained).build();

        when(cardRepository.findAllForCollection(eq(userId), eq("all"), isNull(), isNull(), eq(pageable)))
                .thenReturn(cardPage);
        when(userCollectionRepository.findByUserId(userId)).thenReturn(List.of(uc));

        Page<CollectionItemResponse> result = userCollectionService.getMyCollectionPage(userId, "all", pageable);

        assertThat(result.getContent()).hasSize(1);
        assertThat(result.getContent().get(0).quantity()).isEqualTo(2);
        assertThat(result.getTotalElements()).isEqualTo(1);
    }

    @Test
    void getMyCollectionPage_unownedCard_quantityZero() {
        Long userId = 1L;
        Pageable pageable = PageRequest.of(0, 10);
        Card card = stubCard("xy1-99", "Rare Card");
        Page<Card> cardPage = new PageImpl<>(List.of(card), pageable, 1);

        when(cardRepository.findAllForCollection(eq(userId), eq("all"), isNull(), isNull(), eq(pageable)))
                .thenReturn(cardPage);
        when(userCollectionRepository.findByUserId(userId)).thenReturn(List.of());

        Page<CollectionItemResponse> result = userCollectionService.getMyCollectionPage(userId, "all", pageable);

        assertThat(result.getContent()).hasSize(1);
        assertThat(result.getContent().get(0).quantity()).isZero();
        assertThat(result.getContent().get(0).obtainedAt()).isNull();
    }

    // ---- getCollectionStats ----

    @Test
    void getCollectionStats_emptyCollection_returnsZeroStats() {
        ReflectionTestUtils.setField(userCollectionService, "totalCardsInSet", 146);
        when(userCollectionRepository.findByUserId(1L)).thenReturn(List.of());
        when(cardRepository.countByRarityForUser(1L)).thenReturn(List.of());
        when(cardRepository.countBySupertypeForUser(1L)).thenReturn(List.of());

        CollectionStatsResponse stats = userCollectionService.getCollectionStats(1L);

        assertThat(stats.totalUniqueCards()).isZero();
        assertThat(stats.totalCardsInSet()).isEqualTo(146);
        assertThat(stats.completionPercentage()).isZero();
        assertThat(stats.totalCardsWithQuantity()).isZero();
        assertThat(stats.rarityDistribution()).isEmpty();
        assertThat(stats.typeDistribution()).isEmpty();
        assertThat(stats.recentlyObtained()).isEmpty();
    }

    @Test
    void getCollectionStats_withCards_calculatesStatsCorrectly() {
        ReflectionTestUtils.setField(userCollectionService, "totalCardsInSet", 100);

        LocalDateTime date1 = LocalDateTime.of(2025, 6, 1, 10, 0);
        LocalDateTime date2 = LocalDateTime.of(2025, 6, 2, 10, 0);

        UserCollection uc1 = UserCollection.builder()
                .id(1L).userId(1L).cardId("xy1-1").quantity(3).obtainedDate(date1).build();
        UserCollection uc2 = UserCollection.builder()
                .id(2L).userId(1L).cardId("xy1-2").quantity(1).obtainedDate(date2).build();

        Card card1 = stubCard("xy1-1", "Bulbasaur");
        Card card2 = stubCard("xy1-2", "Ivysaur");

        when(userCollectionRepository.findByUserId(1L)).thenReturn(List.of(uc1, uc2));
        List<Object[]> rarityData = new java.util.ArrayList<>();
        rarityData.add(new Object[]{"Common", 3});
        rarityData.add(new Object[]{"Rare", 1});
        List<Object[]> supertypeData = new java.util.ArrayList<>();
        supertypeData.add(new Object[]{"Pokémon", 4});
        when(cardRepository.countByRarityForUser(1L)).thenReturn(rarityData);
        when(cardRepository.countBySupertypeForUser(1L)).thenReturn(supertypeData);
        when(cardRepository.findAllById(anyList())).thenReturn(List.of(card2, card1));

        CollectionStatsResponse stats = userCollectionService.getCollectionStats(1L);

        assertThat(stats.totalUniqueCards()).isEqualTo(2);
        assertThat(stats.totalCardsWithQuantity()).isEqualTo(4);
        assertThat(stats.completionPercentage()).isEqualTo(2.0);
        assertThat(stats.rarityDistribution()).hasSize(2);
        assertThat(stats.typeDistribution()).hasSize(1);
        assertThat(stats.recentlyObtained()).hasSizeLessThanOrEqualTo(6);
    }

    @Test
    void getCollectionStats_nullRarity_showsUnknown() {
        ReflectionTestUtils.setField(userCollectionService, "totalCardsInSet", 100);

        LocalDateTime date = LocalDateTime.of(2025, 5, 1, 10, 0);
        UserCollection uc = UserCollection.builder()
                .id(1L).userId(1L).cardId("xy1-1").quantity(1).obtainedDate(date).build();
        Card card = stubCard("xy1-1", "Mystery");

        when(userCollectionRepository.findByUserId(1L)).thenReturn(List.of(uc));
        List<Object[]> rarityNull = new java.util.ArrayList<>();
        rarityNull.add(new Object[]{null, 1});
        List<Object[]> supertypeNull = new java.util.ArrayList<>();
        supertypeNull.add(new Object[]{null, 1});
        when(cardRepository.countByRarityForUser(1L)).thenReturn(rarityNull);
        when(cardRepository.countBySupertypeForUser(1L)).thenReturn(supertypeNull);
        when(cardRepository.findAllById(anyList())).thenReturn(List.of(card));

        CollectionStatsResponse stats = userCollectionService.getCollectionStats(1L);

        assertThat(stats.rarityDistribution().get(0).rarity()).isEqualTo("Unknown");
        assertThat(stats.typeDistribution().get(0).supertype()).isEqualTo("Unknown");
    }

    // ---- getCollectionView ----

    @Test
    void getCollectionView_combinesCardsOwnedAndStats() {
        ReflectionTestUtils.setField(userCollectionService, "totalCardsInSet", 146);

        Card card = stubCard("xy1-1", "Bulbasaur");

        when(cardRepository.findAll()).thenReturn(List.of(card));
        when(userCollectionRepository.findByUserId(1L)).thenReturn(List.of());
        when(cardRepository.countByRarityForUser(1L)).thenReturn(List.of());
        when(cardRepository.countBySupertypeForUser(1L)).thenReturn(List.of());

        CollectionViewResponse view = userCollectionService.getCollectionView(1L);

        assertThat(view.cards()).hasSize(1);
        assertThat(view.cards().get(0).id()).isEqualTo("xy1-1");
        assertThat(view.owned()).isEmpty();
        assertThat(view.stats()).isNotNull();
        assertThat(view.stats().totalUniqueCards()).isZero();
    }

    @Test
    void getCollectionView_cardsSortedAlphabetically() {
        ReflectionTestUtils.setField(userCollectionService, "totalCardsInSet", 146);

        Card cardZ = stubCard("xy1-2", "Zubat");
        Card cardA = stubCard("xy1-1", "Abra");

        when(cardRepository.findAll()).thenReturn(List.of(cardZ, cardA));
        when(userCollectionRepository.findByUserId(1L)).thenReturn(List.of());
        when(cardRepository.countByRarityForUser(1L)).thenReturn(List.of());
        when(cardRepository.countBySupertypeForUser(1L)).thenReturn(List.of());

        CollectionViewResponse view = userCollectionService.getCollectionView(1L);

        assertThat(view.cards().get(0).name()).isEqualTo("Abra");
        assertThat(view.cards().get(1).name()).isEqualTo("Zubat");
    }

    // ---- helpers ----

    private Card stubCard(String id, String name) {
        return Card.builder()
                .id(id)
                .name(name)
                .number("1")
                .supertype("Pokémon")
                .subtypes(List.of("Basic"))
                .rarity("Common")
                .build();
    }
}
