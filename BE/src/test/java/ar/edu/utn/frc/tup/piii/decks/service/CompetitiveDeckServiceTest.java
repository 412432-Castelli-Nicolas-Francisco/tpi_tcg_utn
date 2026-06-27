package ar.edu.utn.frc.tup.piii.decks.service;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.cards.repository.CardRepository;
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

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CompetitiveDeckServiceTest {

    @Mock private DeckRepository deckRepository;
    @Mock private DeckCardRepository deckCardRepository;
    @Mock private CardRepository cardRepository;
    @Mock private DeckValidationService deckValidationService;

    @InjectMocks
    private CompetitiveDeckService competitiveDeckService;

    // ---- requireValidOwnedDeck ----

    @Test
    void requireValidOwnedDeck_nullDeckId_throwsBadRequest() {
        assertThatThrownBy(() -> competitiveDeckService.requireValidOwnedDeck(1L, null))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.BAD_REQUEST));
    }

    @Test
    void requireValidOwnedDeck_deckNotFound_throwsNotFound() {
        when(deckRepository.findById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> competitiveDeckService.requireValidOwnedDeck(1L, 99L))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.NOT_FOUND));
    }

    @Test
    void requireValidOwnedDeck_deckBelongsToAnotherUser_throwsForbidden() {
        Deck deck = Deck.builder().id(1L).userId(2L).name("Other's Deck").build();
        when(deckRepository.findById(1L)).thenReturn(Optional.of(deck));

        assertThatThrownBy(() -> competitiveDeckService.requireValidOwnedDeck(1L, 1L))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.FORBIDDEN));
    }

    @Test
    void requireValidOwnedDeck_deckWithNullUserId_throwsForbidden() {
        Deck deck = Deck.builder().id(1L).userId(null).name("System Deck").build();
        when(deckRepository.findById(1L)).thenReturn(Optional.of(deck));

        assertThatThrownBy(() -> competitiveDeckService.requireValidOwnedDeck(5L, 1L))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.FORBIDDEN));
    }

    @Test
    void requireValidOwnedDeck_missingCards_throwsUnprocessableEntity() {
        Deck deck = Deck.builder().id(1L).userId(1L).name("My Deck").build();
        DeckCard dc = DeckCard.builder().deckId(1L).cardId("xy1-1").quantity(4).build();

        when(deckRepository.findById(1L)).thenReturn(Optional.of(deck));
        when(deckCardRepository.findByDeckId(1L)).thenReturn(List.of(dc));
        when(cardRepository.findAllById(List.of("xy1-1"))).thenReturn(List.of());

        assertThatThrownBy(() -> competitiveDeckService.requireValidOwnedDeck(1L, 1L))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> {
                    ResponseStatusException rse = (ResponseStatusException) ex;
                    assertThat(rse.getStatusCode()).isEqualTo(HttpStatus.UNPROCESSABLE_ENTITY);
                    assertThat(rse.getReason()).contains("cards that do not exist");
                });
    }

    @Test
    void requireValidOwnedDeck_invalidDeck_throwsUnprocessableEntity() {
        Deck deck = Deck.builder().id(1L).userId(1L).name("My Deck").build();
        DeckCard dc = DeckCard.builder().deckId(1L).cardId("xy1-1").quantity(10).build();
        Card card = Card.builder().id("xy1-1").name("Bulbasaur").supertype("Pokémon")
                .subtypes(List.of("Basic")).build();

        when(deckRepository.findById(1L)).thenReturn(Optional.of(deck));
        when(deckCardRepository.findByDeckId(1L)).thenReturn(List.of(dc));
        when(cardRepository.findAllById(List.of("xy1-1"))).thenReturn(List.of(card));
        when(deckValidationService.validate(anyList(), anyMap()))
                .thenReturn(new ValidationResponse(false, List.of("DECK_SIZE_INVALID")));

        assertThatThrownBy(() -> competitiveDeckService.requireValidOwnedDeck(1L, 1L))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                        .isEqualTo(HttpStatus.UNPROCESSABLE_ENTITY));
    }

    @Test
    void requireValidOwnedDeck_validDeck_returnsDeck() {
        Deck deck = Deck.builder().id(1L).userId(1L).name("My Valid Deck").build();
        DeckCard dc = DeckCard.builder().deckId(1L).cardId("xy1-1").quantity(4).build();
        Card card = Card.builder().id("xy1-1").name("Bulbasaur").supertype("Pokémon")
                .subtypes(List.of("Basic")).build();

        when(deckRepository.findById(1L)).thenReturn(Optional.of(deck));
        when(deckCardRepository.findByDeckId(1L)).thenReturn(List.of(dc));
        when(cardRepository.findAllById(List.of("xy1-1"))).thenReturn(List.of(card));
        when(deckValidationService.validate(anyList(), anyMap()))
                .thenReturn(new ValidationResponse(true, List.of()));

        Deck result = competitiveDeckService.requireValidOwnedDeck(1L, 1L);

        assertThat(result).isNotNull();
        assertThat(result.getId()).isEqualTo(1L);
        assertThat(result.getName()).isEqualTo("My Valid Deck");
    }

    @Test
    void requireValidOwnedDeck_multipleValidationErrors_joinsWithSemicolon() {
        Deck deck = Deck.builder().id(1L).userId(1L).name("Bad Deck").build();
        DeckCard dc = DeckCard.builder().deckId(1L).cardId("xy1-1").quantity(4).build();
        Card card = Card.builder().id("xy1-1").name("Bulbasaur").supertype("Pokémon")
                .subtypes(List.of("Basic")).build();

        when(deckRepository.findById(1L)).thenReturn(Optional.of(deck));
        when(deckCardRepository.findByDeckId(1L)).thenReturn(List.of(dc));
        when(cardRepository.findAllById(List.of("xy1-1"))).thenReturn(List.of(card));
        when(deckValidationService.validate(anyList(), anyMap()))
                .thenReturn(new ValidationResponse(false, List.of("ERROR_1", "ERROR_2")));

        assertThatThrownBy(() -> competitiveDeckService.requireValidOwnedDeck(1L, 1L))
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(ex -> {
                    ResponseStatusException rse = (ResponseStatusException) ex;
                    assertThat(rse.getReason()).contains("ERROR_1");
                    assertThat(rse.getReason()).contains("ERROR_2");
                    assertThat(rse.getReason()).contains(";");
                });
    }
}
