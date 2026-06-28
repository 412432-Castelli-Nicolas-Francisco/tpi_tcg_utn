package ar.edu.utn.frc.tup.piii.booster.service;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.cards.repository.CardRepository;
import ar.edu.utn.frc.tup.piii.shop.entity.BoosterPack;
import ar.edu.utn.frc.tup.piii.shop.entity.BoosterPackCard;
import ar.edu.utn.frc.tup.piii.shop.repository.BoosterPackCardRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CardGenerationServiceTest {

    @Mock
    private BoosterPackCardRepository boosterPackCardRepository;

    @Mock
    private CardRepository cardRepository;

    @InjectMocks
    private CardGenerationService service;

    private static final ObjectMapper MAPPER = new ObjectMapper();

    // ── generate (happy path) ───────────────────────────────────────────

    @Test
    void generate_returnsCardsAccordingToRarityDistribution() throws Exception {
        JsonNode dist = MAPPER.readTree("{\"common\":2,\"rare\":1}");
        BoosterPack pack = BoosterPack.builder()
                .id(1L).name("Test Pack").cardsPerPack(3)
                .rarityDistribution(dist)
                .build();

        BoosterPackCard bpc1 = BoosterPackCard.builder().id(1L).boosterPackId(1L).cardId("xy1-1").rarity("common").build();
        BoosterPackCard bpc2 = BoosterPackCard.builder().id(2L).boosterPackId(1L).cardId("xy1-2").rarity("common").build();
        BoosterPackCard bpc3 = BoosterPackCard.builder().id(3L).boosterPackId(1L).cardId("xy1-3").rarity("rare").build();

        Card card1 = Card.builder().id("xy1-1").build();
        Card card2 = Card.builder().id("xy1-2").build();
        Card card3 = Card.builder().id("xy1-3").build();

        when(boosterPackCardRepository.findByBoosterPackIdAndRarity(1L, "common"))
                .thenReturn(new ArrayList<>(List.of(bpc1, bpc2)));
        when(boosterPackCardRepository.findByBoosterPackIdAndRarity(1L, "rare"))
                .thenReturn(new ArrayList<>(List.of(bpc3)));
        when(cardRepository.findById("xy1-1")).thenReturn(Optional.of(card1));
        when(cardRepository.findById("xy1-2")).thenReturn(Optional.of(card2));
        when(cardRepository.findById("xy1-3")).thenReturn(Optional.of(card3));

        List<Card> result = service.generate(pack);

        assertThat(result).hasSize(3);
    }

    @Test
    void generate_returnsFewerCards_whenPoolSmallerThanCount() throws Exception {
        JsonNode dist = MAPPER.readTree("{\"common\":5}");
        BoosterPack pack = BoosterPack.builder()
                .id(1L).name("Pack").cardsPerPack(5)
                .rarityDistribution(dist)
                .build();

        BoosterPackCard bpc1 = BoosterPackCard.builder().id(1L).boosterPackId(1L).cardId("xy1-1").rarity("common").build();
        Card card1 = Card.builder().id("xy1-1").build();

        when(boosterPackCardRepository.findByBoosterPackIdAndRarity(1L, "common"))
                .thenReturn(List.of(bpc1));
        when(cardRepository.findById("xy1-1")).thenReturn(Optional.of(card1));

        List<Card> result = service.generate(pack);

        assertThat(result).hasSize(1);
    }

    // ── generate (skip zero count) ──────────────────────────────────────

    @Test
    void generate_skipsRarityWithZeroCount() throws Exception {
        JsonNode dist = MAPPER.readTree("{\"common\":0,\"rare\":1}");
        BoosterPack pack = BoosterPack.builder()
                .id(1L).name("Pack").cardsPerPack(1)
                .rarityDistribution(dist)
                .build();

        BoosterPackCard bpc = BoosterPackCard.builder().id(1L).boosterPackId(1L).cardId("xy1-3").rarity("rare").build();
        Card card = Card.builder().id("xy1-3").build();

        when(boosterPackCardRepository.findByBoosterPackIdAndRarity(1L, "rare"))
                .thenReturn(List.of(bpc));
        when(cardRepository.findById("xy1-3")).thenReturn(Optional.of(card));

        List<Card> result = service.generate(pack);

        assertThat(result).hasSize(1);
    }

    // ── generate (empty pool for rarity) ────────────────────────────────

    @Test
    void generate_skipsRarity_whenPoolIsEmpty() throws Exception {
        JsonNode dist = MAPPER.readTree("{\"common\":2,\"rare\":1}");
        BoosterPack pack = BoosterPack.builder()
                .id(1L).name("Pack").cardsPerPack(3)
                .rarityDistribution(dist)
                .build();

        BoosterPackCard bpc1 = BoosterPackCard.builder().id(1L).boosterPackId(1L).cardId("xy1-1").rarity("common").build();
        Card card1 = Card.builder().id("xy1-1").build();

        when(boosterPackCardRepository.findByBoosterPackIdAndRarity(1L, "common"))
                .thenReturn(new ArrayList<>(List.of(bpc1, bpc1)));
        when(boosterPackCardRepository.findByBoosterPackIdAndRarity(1L, "rare"))
                .thenReturn(new ArrayList<>());
        when(cardRepository.findById("xy1-1")).thenReturn(Optional.of(card1));

        List<Card> result = service.generate(pack);

        assertThat(result).hasSize(2);
    }

    // ── generate (fallback when no cards from distribution) ─────────────

    @Test
    void generate_usesRandomFallback_whenDistributionYieldsNoCards() throws Exception {
        // Distribution requests a rarity that has an empty pool and the other has count 0
        JsonNode dist = MAPPER.readTree("{\"legendary\":1}");
        BoosterPack pack = BoosterPack.builder()
                .id(1L).name("Pack").cardsPerPack(2)
                .rarityDistribution(dist)
                .build();

        when(boosterPackCardRepository.findByBoosterPackIdAndRarity(1L, "legendary"))
                .thenReturn(List.of());

        // Fallback: findAll returns all cards for this pack
        BoosterPackCard bpc = BoosterPackCard.builder().id(1L).boosterPackId(1L).cardId("xy1-10").rarity("common").build();
        Card card = Card.builder().id("xy1-10").build();
        when(boosterPackCardRepository.findAll()).thenReturn(List.of(bpc));
        when(cardRepository.findById("xy1-10")).thenReturn(Optional.of(card));

        List<Card> result = service.generate(pack);

        assertThat(result).hasSize(1);
    }

    @Test
    void generate_fallbackLimitsToCardsPerPack() throws Exception {
        JsonNode dist = MAPPER.readTree("{\"legendary\":1}");
        BoosterPack pack = BoosterPack.builder()
                .id(1L).name("Pack").cardsPerPack(1)
                .rarityDistribution(dist)
                .build();

        when(boosterPackCardRepository.findByBoosterPackIdAndRarity(1L, "legendary"))
                .thenReturn(List.of());

        BoosterPackCard bpc1 = BoosterPackCard.builder().id(1L).boosterPackId(1L).cardId("xy1-1").rarity("common").build();
        BoosterPackCard bpc2 = BoosterPackCard.builder().id(2L).boosterPackId(1L).cardId("xy1-2").rarity("common").build();
        Card card1 = Card.builder().id("xy1-1").build();
        when(boosterPackCardRepository.findAll()).thenReturn(List.of(bpc1, bpc2));
        // The pool is shuffled, so either card may be picked — resolve any id.
        when(cardRepository.findById(anyString())).thenReturn(Optional.of(card1));

        List<Card> result = service.generate(pack);

        assertThat(result).hasSize(1);
    }

    @Test
    void generate_fallbackSkipsDifferentPackCards() throws Exception {
        JsonNode dist = MAPPER.readTree("{\"legendary\":1}");
        BoosterPack pack = BoosterPack.builder()
                .id(1L).name("Pack").cardsPerPack(5)
                .rarityDistribution(dist)
                .build();

        when(boosterPackCardRepository.findByBoosterPackIdAndRarity(1L, "legendary"))
                .thenReturn(List.of());

        // One card belongs to pack 1, other to pack 2
        BoosterPackCard bpc1 = BoosterPackCard.builder().id(1L).boosterPackId(1L).cardId("xy1-1").rarity("common").build();
        BoosterPackCard bpc2 = BoosterPackCard.builder().id(2L).boosterPackId(2L).cardId("xy1-2").rarity("common").build();
        Card card1 = Card.builder().id("xy1-1").build();
        when(boosterPackCardRepository.findAll()).thenReturn(List.of(bpc1, bpc2));
        when(cardRepository.findById("xy1-1")).thenReturn(Optional.of(card1));

        List<Card> result = service.generate(pack);

        assertThat(result).hasSize(1);
    }

    // ── generate (Rare Holo redirection) ────────────────────────────────

    @Test
    void generate_redirectsRareHoloSlotToRarePool() throws Exception {
        JsonNode dist = MAPPER.readTree("{\"Rare\":1,\"Rare Holo\":1}");
        BoosterPack pack = BoosterPack.builder()
                .id(1L).name("Holo Pack").cardsPerPack(2)
                .rarityDistribution(dist)
                .build();

        BoosterPackCard rareCard   = BoosterPackCard.builder().id(1L).boosterPackId(1L).cardId("xy1-10").rarity("Rare").build();
        BoosterPackCard rareCard2  = BoosterPackCard.builder().id(2L).boosterPackId(1L).cardId("xy1-11").rarity("Rare").build();

        Card card10 = Card.builder().id("xy1-10").rarity("Rare").build();
        Card card11 = Card.builder().id("xy1-11").rarity("Rare").build();

        when(boosterPackCardRepository.findByBoosterPackIdAndRarity(1L, "Rare"))
                .thenReturn(new ArrayList<>(List.of(rareCard, rareCard2)));
        when(boosterPackCardRepository.findByBoosterPackIdAndRarity(1L, "Rare Holo"))
                .thenReturn(new ArrayList<>());
        when(cardRepository.findById("xy1-10")).thenReturn(Optional.of(card10));
        when(cardRepository.findById("xy1-11")).thenReturn(Optional.of(card11));

        List<Card> result = service.generate(pack);

        assertThat(result).hasSize(2);
        assertThat(result).extracting(Card::getRarity).containsOnly("Rare");
        assertThat(result).extracting(Card::getId).doesNotHaveDuplicates();
    }

    @Test
    void generate_rareHoloSlot_excludesAlreadySelectedCards() throws Exception {
        JsonNode dist = MAPPER.readTree("{\"Rare\":1,\"Rare Holo\":1}");
        BoosterPack pack = BoosterPack.builder()
                .id(1L).name("Holo Pack").cardsPerPack(2)
                .rarityDistribution(dist)
                .build();

        BoosterPackCard onlyRareCard = BoosterPackCard.builder().id(1L).boosterPackId(1L).cardId("xy1-10").rarity("Rare").build();
        Card card10 = Card.builder().id("xy1-10").rarity("Rare").build();

        // Pool has only one Rare card — the redirected Rare Holo slot must not duplicate it
        when(boosterPackCardRepository.findByBoosterPackIdAndRarity(1L, "Rare"))
                .thenReturn(new ArrayList<>(List.of(onlyRareCard)));
        when(boosterPackCardRepository.findByBoosterPackIdAndRarity(1L, "Rare Holo"))
                .thenReturn(new ArrayList<>());
        when(cardRepository.findById("xy1-10")).thenReturn(Optional.of(card10));

        List<Card> result = service.generate(pack);

        assertThat(result).hasSize(1);
        assertThat(result).extracting(Card::getId).doesNotHaveDuplicates();
    }

    // ── generate (card not found in repository) ─────────────────────────

    @Test
    void generate_skipsCard_whenCardRepositoryReturnsEmpty() throws Exception {
        JsonNode dist = MAPPER.readTree("{\"common\":1}");
        BoosterPack pack = BoosterPack.builder()
                .id(1L).name("Pack").cardsPerPack(1)
                .rarityDistribution(dist)
                .build();

        BoosterPackCard bpc = BoosterPackCard.builder().id(1L).boosterPackId(1L).cardId("missing-card").rarity("common").build();
        when(boosterPackCardRepository.findByBoosterPackIdAndRarity(1L, "common"))
                .thenReturn(List.of(bpc));
        when(cardRepository.findById("missing-card")).thenReturn(Optional.empty());

        List<Card> result = service.generate(pack);

        assertThat(result).isEmpty();
    }
}
