package ar.edu.utn.frc.tup.piii.decks.service;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.cards.repository.CardRepository;
import ar.edu.utn.frc.tup.piii.decks.dto.DeckCreateRequest;
import ar.edu.utn.frc.tup.piii.decks.dto.DeckDetailResponse;
import ar.edu.utn.frc.tup.piii.decks.dto.DeckResponse;
import ar.edu.utn.frc.tup.piii.decks.dto.DeckUpdateRequest;
import ar.edu.utn.frc.tup.piii.decks.dto.ValidationResponse;
import ar.edu.utn.frc.tup.piii.decks.entity.Deck;
import ar.edu.utn.frc.tup.piii.decks.entity.DeckCard;
import ar.edu.utn.frc.tup.piii.decks.repository.DeckCardRepository;
import ar.edu.utn.frc.tup.piii.decks.repository.DeckRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.Collections;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DeckServiceAdditionalTest {

    @Mock private DeckRepository deckRepository;
    @Mock private DeckCardRepository deckCardRepository;
    @Mock private CardRepository cardRepository;
    @Mock private DeckValidationService deckValidationService;
    @Mock private StarterDeckFactory starterDeckFactory;

    @InjectMocks private DeckServiceImpl deckService;

    @Test
    void createDeck_throwsWhenDeckLimitReached() {
        Long userId = 1L;
        List<Deck> twentyDecks = Collections.nCopies(20, stubDeck(1L, userId, "d", false, false));
        when(deckRepository.findByUserId(userId)).thenReturn(twentyDecks);

        assertThatThrownBy(() -> deckService.createDeck(userId, new DeckCreateRequest("New", null, null)))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.UNPROCESSABLE_ENTITY));
    }

    @Test
    void getDecksByUser_sortsFavoritesFirst() {
        Long userId = 1L;
        Deck regular = stubDeck(1L, userId, "Regular", false, false);
        Deck favorite = stubDeck(2L, userId, "Favorite", true, false);
        when(deckRepository.findByUserId(userId)).thenReturn(List.of(regular, favorite));
        when(deckCardRepository.findByDeckId(any())).thenReturn(List.of());
        when(deckValidationService.validate(anyList(), anyMap()))
                .thenReturn(new ValidationResponse(false, List.of()));

        List<DeckResponse> result = deckService.getDecksByUser(userId);

        assertThat(result).hasSize(2);
        assertThat(result.get(0).isFavorite()).isTrue();
        assertThat(result.get(1).isFavorite()).isFalse();
    }

    @Test
    void getDeckById_starterDeckAccessibleByNonOwner() {
        Deck starter = stubDeck(5L, 99L, "Starter Fire", false, true);
        when(deckRepository.findById(5L)).thenReturn(Optional.of(starter));
        when(deckCardRepository.findByDeckId(5L)).thenReturn(List.of());
        when(deckValidationService.validate(anyList(), anyMap()))
                .thenReturn(new ValidationResponse(true, List.of()));

        DeckDetailResponse result = deckService.getDeckById(5L, 1L);

        assertThat(result.name()).isEqualTo("Starter Fire");
        assertThat(result.isStarter()).isTrue();
    }

    @Test
    void updateDeck_updatesOnlyName_whenDescriptionNull() {
        Long userId = 1L;
        Deck deck = stubDeck(10L, userId, "OldName", false, false);
        deck.setDescription("OldDesc");
        when(deckRepository.findById(10L)).thenReturn(Optional.of(deck));
        when(deckRepository.save(any(Deck.class))).thenAnswer(i -> i.getArgument(0));
        when(deckValidationService.validate(anyList(), anyMap()))
                .thenReturn(new ValidationResponse(true, List.of()));

        DeckDetailResponse result = deckService.updateDeck(10L, userId,
                new DeckUpdateRequest("NewName", null, null));

        assertThat(result.name()).isEqualTo("NewName");
        assertThat(result.description()).isEqualTo("OldDesc");
    }

    @Test
    void updateDeck_updatesOnlyDescription_whenNameNull() {
        Long userId = 1L;
        Deck deck = stubDeck(10L, userId, "Name", false, false);
        deck.setDescription("OldDesc");
        when(deckRepository.findById(10L)).thenReturn(Optional.of(deck));
        when(deckRepository.save(any(Deck.class))).thenAnswer(i -> i.getArgument(0));
        when(deckValidationService.validate(anyList(), anyMap()))
                .thenReturn(new ValidationResponse(true, List.of()));

        DeckDetailResponse result = deckService.updateDeck(10L, userId,
                new DeckUpdateRequest(null, "NewDesc", null));

        assertThat(result.name()).isEqualTo("Name");
        assertThat(result.description()).isEqualTo("NewDesc");
    }

    @Test
    void requireDeckOwnership_throwsForbidden_whenUserIdNull() {
        Deck deck = stubDeck(10L, null, "No Owner", false, false);
        when(deckRepository.findById(10L)).thenReturn(Optional.of(deck));

        assertThatThrownBy(() -> deckService.deleteDeck(10L, 1L))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.FORBIDDEN));
    }

    @Test
    void getStarters_returnsStarterDecks() {
        Deck starter = stubDeck(1L, null, "Fire Starter", false, true);
        when(deckRepository.findByIsStarterTrue()).thenReturn(List.of(starter));
        when(deckCardRepository.findByDeckId(1L)).thenReturn(List.of());
        when(deckValidationService.validate(anyList(), anyMap()))
                .thenReturn(new ValidationResponse(true, List.of()));

        List<DeckResponse> result = deckService.getStarters();

        assertThat(result).hasSize(1);
        assertThat(result.get(0).isStarter()).isTrue();
    }

    @Test
    void getDeckById_cardNotInMap_usesCardIdAsFallbackName() {
        Long userId = 1L;
        Deck deck = stubDeck(10L, userId, "My Deck", false, false);
        DeckCard dc = DeckCard.builder().deckId(10L).cardId("missing-card-123").quantity(2).build();
        when(deckRepository.findById(10L)).thenReturn(Optional.of(deck));
        when(deckCardRepository.findByDeckId(10L)).thenReturn(List.of(dc));
        when(cardRepository.findAllById(List.of("missing-card-123"))).thenReturn(List.of());
        when(deckValidationService.validate(anyList(), anyMap()))
                .thenReturn(new ValidationResponse(false, List.of()));

        DeckDetailResponse result = deckService.getDeckById(10L, userId);

        assertThat(result.cards().get(0).name()).isEqualTo("missing-card-123");
        assertThat(result.cards().get(0).rarity()).isNull();
        assertThat(result.cards().get(0).imageSmallUrl()).isNull();
    }

    private Deck stubDeck(Long id, Long userId, String name, boolean favorite, boolean starter) {
        return Deck.builder()
                .id(id)
                .userId(userId)
                .name(name)
                .isFavorite(favorite)
                .isStarter(starter)
                .build();
    }
}
