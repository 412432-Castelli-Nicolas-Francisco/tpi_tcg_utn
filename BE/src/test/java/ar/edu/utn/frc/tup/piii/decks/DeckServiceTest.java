package ar.edu.utn.frc.tup.piii.decks;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.cards.repository.CardRepository;
import ar.edu.utn.frc.tup.piii.decks.dto.DeckCreateRequest;
import ar.edu.utn.frc.tup.piii.decks.dto.DeckResponse;
import ar.edu.utn.frc.tup.piii.decks.dto.ValidationResponse;
import ar.edu.utn.frc.tup.piii.decks.entity.Deck;
import ar.edu.utn.frc.tup.piii.decks.entity.DeckCard;
import ar.edu.utn.frc.tup.piii.decks.repository.DeckCardRepository;
import ar.edu.utn.frc.tup.piii.decks.repository.DeckRepository;
import ar.edu.utn.frc.tup.piii.decks.service.DeckServiceImpl;
import ar.edu.utn.frc.tup.piii.decks.service.DeckValidationService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DeckServiceTest {

    @Mock
    private DeckRepository deckRepository;

    @Mock
    private DeckCardRepository deckCardRepository;

    @Mock
    private CardRepository cardRepository;

    @Mock
    private DeckValidationService deckValidationService;

    @InjectMocks
    private DeckServiceImpl deckService;

    @Test
    void createDeck_validRequest_returnsDeckResponse() {
        // Given
        Long userId = 1L;
        DeckCreateRequest request = new DeckCreateRequest("My Deck", null);
        Deck saved = stubDeck(10L, userId, "My Deck", false, false);
        when(deckRepository.save(any())).thenReturn(saved);
        when(deckValidationService.validate(anyList(), anyMap()))
            .thenReturn(new ValidationResponse(false, List.of("DECK_SIZE_INVALID: deck must have exactly 60 cards (current: 0)")));

        // When
        DeckResponse result = deckService.createDeck(userId, request);

        // Then
        assertThat(result.id()).isEqualTo(10L);
        assertThat(result.name()).isEqualTo("My Deck");
        assertThat(result.cardCount()).isZero();
        assertThat(result.isValid()).isFalse();
    }

    @Test
    void createDeck_userHas20Decks_throwsUnprocessableEntity() {
        // Given
        Long userId = 1L;
        List<Deck> existing = java.util.stream.IntStream.range(0, 20)
            .mapToObj(i -> stubDeck((long) i, userId, "Deck " + i, false, false))
            .toList();
        when(deckRepository.findByUserId(userId)).thenReturn(existing);

        // When / Then
        assertThatThrownBy(() -> deckService.createDeck(userId, new DeckCreateRequest("One more", null)))
            .isInstanceOf(ResponseStatusException.class)
            .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                .isEqualTo(HttpStatus.UNPROCESSABLE_ENTITY));
    }

    @Test
    void getDeckById_deckBelongsToAnotherUser_throwsForbidden() {
        // Given
        Long deckId = 1L;
        Long ownerUserId = 1L;
        Long requestingUserId = 2L;
        Deck deck = stubDeck(deckId, ownerUserId, "Owner's Deck", false, false);
        when(deckRepository.findById(deckId)).thenReturn(Optional.of(deck));

        // When / Then
        assertThatThrownBy(() -> deckService.getDeckById(deckId, requestingUserId))
            .isInstanceOf(ResponseStatusException.class)
            .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN));
    }

    @Test
    void validateDeck_deckWithFewerThan60Cards_returnsErrors() {
        // Given
        Long deckId = 5L;
        Deck deck = stubDeck(deckId, 1L, "Incomplete", false, false);
        List<DeckCard> deckCards = List.of(
            DeckCard.builder().deckId(deckId).cardId("xy1-1").quantity(10).build()
        );
        Card card = Card.builder().id("xy1-1").name("Bulbasaur").supertype("Pokémon")
            .subtypes(List.of("Basic")).build();
        when(deckRepository.findById(deckId)).thenReturn(Optional.of(deck));
        when(deckCardRepository.findByDeckId(deckId)).thenReturn(deckCards);
        when(cardRepository.findAllById(anyList())).thenReturn(List.of(card));
        when(deckValidationService.validate(anyList(), anyMap()))
            .thenReturn(new ValidationResponse(false, List.of("DECK_SIZE_INVALID: deck must have exactly 60 cards (current: 10)")));

        // When
        ValidationResponse result = deckService.validateDeck(deckId, 1L);

        // Then
        assertThat(result.valid()).isFalse();
        assertThat(result.errors()).isNotEmpty();
    }

    @Test
    void copyStarter_starterDeck_createsUserCopy() {
        // Given
        Long starterId = 1L;
        Long userId = 5L;
        Deck starter = stubDeck(starterId, null, "Fire Starter Deck", false, true);
        Deck copy = stubDeck(99L, userId, "Copy of Fire Starter Deck", false, false);
        List<DeckCard> starterCards = List.of(
            DeckCard.builder().deckId(starterId).cardId("xy1-1").quantity(4).build()
        );
        when(deckRepository.findById(starterId)).thenReturn(Optional.of(starter));
        when(deckCardRepository.findByDeckId(starterId)).thenReturn(starterCards);
        when(deckRepository.save(any())).thenReturn(copy);
        when(deckCardRepository.saveAll(anyList())).thenReturn(List.of());
        when(cardRepository.findAllById(anyList())).thenReturn(List.of());
        when(deckValidationService.validate(anyList(), anyMap()))
            .thenReturn(new ValidationResponse(false, List.of("DECK_SIZE_INVALID: deck must have exactly 60 cards (current: 4)")));

        // When
        DeckResponse result = deckService.copyStarter(starterId, userId);

        // Then
        assertThat(result.id()).isEqualTo(99L);
        assertThat(result.isStarter()).isFalse();
    }

    @Test
    void validateDeck_deckBelongsToAnotherUser_throwsForbidden() {
        // Given
        Long deckId = 5L;
        Long ownerUserId = 1L;
        Long requestingUserId = 2L;
        Deck deck = stubDeck(deckId, ownerUserId, "Owner's Deck", false, false);
        when(deckRepository.findById(deckId)).thenReturn(Optional.of(deck));

        // When / Then
        assertThatThrownBy(() -> deckService.validateDeck(deckId, requestingUserId))
            .isInstanceOf(ResponseStatusException.class)
            .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN));
    }

    @Test
    void deleteDeck_starterDeck_throwsBadRequest() {
        // Given
        Long deckId = 1L;
        Long userId = 1L;
        Deck starter = stubDeck(deckId, userId, "Grass Starter Deck", false, true);
        when(deckRepository.findById(deckId)).thenReturn(Optional.of(starter));

        // When / Then
        assertThatThrownBy(() -> deckService.deleteDeck(deckId, userId))
            .isInstanceOf(ResponseStatusException.class)
            .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                .isEqualTo(HttpStatus.BAD_REQUEST));
    }

    private Deck stubDeck(Long id, Long userId, String name, boolean isFavorite, boolean isStarter) {
        return Deck.builder()
            .id(id)
            .userId(userId)
            .name(name)
            .isFavorite(isFavorite)
            .isStarter(isStarter)
            .build();
    }
}
