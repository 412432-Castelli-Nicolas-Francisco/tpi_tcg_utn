package ar.edu.utn.frc.tup.piii.decks;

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
import ar.edu.utn.frc.tup.piii.decks.service.DeckServiceImpl;
import ar.edu.utn.frc.tup.piii.decks.service.DeckValidationService;
import ar.edu.utn.frc.tup.piii.decks.service.StarterDeckFactory;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.InOrder;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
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

    @Mock
    private StarterDeckFactory starterDeckFactory;

    @InjectMocks
    private DeckServiceImpl deckService;

    @Test
    void createDeck_validRequest_returnsDeckResponse() {
        // Given
        Long userId = 1L;
        DeckCreateRequest request = new DeckCreateRequest("My Deck", null, null);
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

    @SuppressWarnings("unchecked")
    @Test
    void createDeck_withCards_savesDeckCardsAndReturnsTotal() {
        // Given
        Long userId = 1L;
        DeckCreateRequest request = new DeckCreateRequest(
            "My Deck",
            "Built from builder",
            List.of(
                new DeckCreateRequest.CardEntry("xy1-1", 4),
                new DeckCreateRequest.CardEntry("xy1-96", 56)
            )
        );
        Deck saved = stubDeck(10L, userId, "My Deck", false, false);
        Card pokemon = Card.builder().id("xy1-1").name("Bulbasaur").supertype("Pokémon")
            .subtypes(List.of("Basic")).build();
        Card energy = Card.builder().id("xy1-96").name("Grass Energy").supertype("Energy")
            .subtypes(List.of("Basic")).build();
        when(deckRepository.save(any())).thenReturn(saved);
        when(cardRepository.findAllById(anyList())).thenReturn(List.of(pokemon, energy));
        when(deckValidationService.validate(anyList(), anyMap()))
            .thenReturn(new ValidationResponse(true, List.of()));

        // When
        DeckResponse result = deckService.createDeck(userId, request);

        // Then
        ArgumentCaptor<List<DeckCard>> cardsCaptor = ArgumentCaptor.forClass(List.class);
        verify(deckCardRepository).saveAll(cardsCaptor.capture());
        assertThat(cardsCaptor.getValue())
            .extracting(DeckCard::getDeckId, DeckCard::getCardId, DeckCard::getQuantity)
            .containsExactly(
                org.assertj.core.groups.Tuple.tuple(10L, "xy1-1", 4),
                org.assertj.core.groups.Tuple.tuple(10L, "xy1-96", 56)
            );
        assertThat(result.cardCount()).isEqualTo(60);
        assertThat(result.isValid()).isTrue();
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
        assertThatThrownBy(() -> deckService.createDeck(userId, new DeckCreateRequest("One more", null, null)))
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
    void getDeckById_existingDeck_returnsDescriptionAndCards() {
        // Given
        Long deckId = 5L;
        Long userId = 1L;
        Deck deck = stubDeck(deckId, userId, "Fire Blaze", false, false);
        deck.setDescription("Aggressive deck");
        List<DeckCard> deckCards = List.of(
            DeckCard.builder().deckId(deckId).cardId("xy1-11").quantity(4).build()
        );
        Card card = Card.builder().id("xy1-11").name("Charizard-EX").rarity("Ultra Rare")
            .supertype("Pokémon").subtypes(List.of("Basic", "EX")).build();
        when(deckRepository.findById(deckId)).thenReturn(Optional.of(deck));
        when(deckCardRepository.findByDeckId(deckId)).thenReturn(deckCards);
        when(cardRepository.findAllById(anyList())).thenReturn(List.of(card));
        when(deckValidationService.validate(anyList(), anyMap()))
            .thenReturn(new ValidationResponse(false, List.of("DECK_SIZE_INVALID")));

        // When
        DeckDetailResponse result = deckService.getDeckById(deckId, userId);

        // Then
        assertThat(result.description()).isEqualTo("Aggressive deck");
        assertThat(result.cards())
            .extracting(DeckDetailResponse.DeckCardDetail::cardId,
                DeckDetailResponse.DeckCardDetail::name,
                DeckDetailResponse.DeckCardDetail::quantity,
                DeckDetailResponse.DeckCardDetail::rarity)
            .containsExactly(org.assertj.core.groups.Tuple.tuple("xy1-11", "Charizard-EX", 4, "Ultra Rare"));
    }

    @SuppressWarnings("unchecked")
    @Test
    void updateDeck_existingDeck_updatesSameDeckAndReplacesCards() {
        // Given
        Long deckId = 5L;
        Long userId = 1L;
        Deck deck = stubDeck(deckId, userId, "Old Name", false, false);
        deck.setDescription("Old description");
        DeckUpdateRequest request = new DeckUpdateRequest(
            "Updated Name",
            "Updated description",
            List.of(
                new DeckUpdateRequest.CardEntry("xy1-11", 4),
                new DeckUpdateRequest.CardEntry("xy1-96", 56)
            )
        );
        Card pokemon = Card.builder().id("xy1-11").name("Charizard-EX").rarity("Ultra Rare")
            .supertype("Pokémon").subtypes(List.of("Basic", "EX")).build();
        Card energy = Card.builder().id("xy1-96").name("Fire Energy").rarity("Common")
            .supertype("Energy").subtypes(List.of("Basic")).build();

        when(deckRepository.findById(deckId)).thenReturn(Optional.of(deck));
        when(deckRepository.save(any())).thenReturn(deck);
        when(cardRepository.findAllById(anyList())).thenReturn(List.of(pokemon, energy));
        when(deckValidationService.validate(anyList(), anyMap()))
            .thenReturn(new ValidationResponse(true, List.of()));

        // When
        DeckDetailResponse result = deckService.updateDeck(deckId, userId, request);

        // Then
        InOrder order = inOrder(deckCardRepository);
        order.verify(deckCardRepository).deleteByDeckId(deckId);
        order.verify(deckCardRepository).flush();
        order.verify(deckCardRepository).saveAll(anyList());

        ArgumentCaptor<List<DeckCard>> cardsCaptor = ArgumentCaptor.forClass(List.class);
        verify(deckCardRepository).saveAll(cardsCaptor.capture());
        assertThat(cardsCaptor.getValue())
            .extracting(DeckCard::getDeckId, DeckCard::getCardId, DeckCard::getQuantity)
            .containsExactly(
                org.assertj.core.groups.Tuple.tuple(deckId, "xy1-11", 4),
                org.assertj.core.groups.Tuple.tuple(deckId, "xy1-96", 56)
            );
        assertThat(result.id()).isEqualTo(deckId);
        assertThat(result.name()).isEqualTo("Updated Name");
        assertThat(result.description()).isEqualTo("Updated description");
        assertThat(result.cardCount()).isEqualTo(60);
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
    void deleteDeck_starterDeck_throwsUnprocessableEntity() {
        // Given
        Long deckId = 1L;
        Long userId = 1L;
        Deck starter = stubDeck(deckId, userId, "Grass Starter Deck", false, true);
        when(deckRepository.findById(deckId)).thenReturn(Optional.of(starter));

        // When / Then
        assertThatThrownBy(() -> deckService.deleteDeck(deckId, userId))
            .isInstanceOf(ResponseStatusException.class)
            .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                .isEqualTo(HttpStatus.UNPROCESSABLE_ENTITY));
    }

    @Test
    void deleteDeck_nonStarterDeck_softDeletesAndDoesNotDeleteCards() {
        // Given
        Long deckId = 1L;
        Long userId = 1L;
        Deck deck = stubDeck(deckId, userId, "My Deck", false, false);
        when(deckRepository.findById(deckId)).thenReturn(Optional.of(deck));
        when(deckRepository.save(any(Deck.class))).thenAnswer(inv -> inv.getArgument(0));

        // When
        deckService.deleteDeck(deckId, userId);

        // Then
        ArgumentCaptor<Deck> captor = ArgumentCaptor.forClass(Deck.class);
        verify(deckRepository).save(captor.capture());
        assertThat(captor.getValue().getDeletedAt()).isNotNull();
        verify(deckCardRepository, never()).deleteByDeckId(deckId);
    }

    @Test
    void deleteDeck_notOwner_throwsForbidden() {
        // Given
        Long deckId = 1L;
        Long userId = 99L;
        Deck deck = stubDeck(deckId, 1L, "My Deck", false, false);
        when(deckRepository.findById(deckId)).thenReturn(Optional.of(deck));

        // When / Then
        assertThatThrownBy(() -> deckService.deleteDeck(deckId, userId))
            .isInstanceOf(ResponseStatusException.class)
            .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN));
    }

    @Test
    void toggleFavorite_unfavoritedDeck_setsFavoriteAndDeselectsPrevious() {
        // Given
        Long userId = 1L;
        Deck previous = stubDeck(5L, userId, "Previous Favorite", true, false);
        Deck target = stubDeck(9L, userId, "New Favorite", false, false);
        when(deckRepository.findById(9L)).thenReturn(Optional.of(target));
        when(deckRepository.findByUserIdAndIsFavoriteTrue(userId)).thenReturn(Optional.of(previous));
        when(deckRepository.save(any(Deck.class))).thenAnswer(inv -> inv.getArgument(0));

        // When
        Boolean result = deckService.toggleFavorite(9L, userId);

        // Then
        assertThat(result).isTrue();
        ArgumentCaptor<Deck> captor = ArgumentCaptor.forClass(Deck.class);
        verify(deckRepository, times(2)).save(captor.capture());
        List<Deck> saved = captor.getAllValues();
        assertThat(saved).anySatisfy(d -> {
            assertThat(d.getId()).isEqualTo(5L);
            assertThat(d.isFavorite()).isFalse();
        });
        assertThat(saved).anySatisfy(d -> {
            assertThat(d.getId()).isEqualTo(9L);
            assertThat(d.isFavorite()).isTrue();
        });
    }

    @Test
    void toggleFavorite_alreadyFavoriteDeck_unsetsIt() {
        // Given
        Long userId = 1L;
        Deck deck = stubDeck(7L, userId, "Currently Favorite", true, false);
        when(deckRepository.findById(7L)).thenReturn(Optional.of(deck));
        when(deckRepository.save(any(Deck.class))).thenAnswer(inv -> inv.getArgument(0));

        // When
        Boolean result = deckService.toggleFavorite(7L, userId);

        // Then
        assertThat(result).isFalse();
        verify(deckRepository, never()).findByUserIdAndIsFavoriteTrue(userId);
        ArgumentCaptor<Deck> captor = ArgumentCaptor.forClass(Deck.class);
        verify(deckRepository, times(1)).save(captor.capture());
        assertThat(captor.getValue().isFavorite()).isFalse();
    }

    @Test
    void toggleFavorite_notOwner_throwsForbidden() {
        // Given
        Long deckId = 3L;
        Long ownerId = 1L;
        Long requestingUserId = 99L;
        Deck deck = stubDeck(deckId, ownerId, "Owner Deck", false, false);
        when(deckRepository.findById(deckId)).thenReturn(Optional.of(deck));

        // When / Then
        assertThatThrownBy(() -> deckService.toggleFavorite(deckId, requestingUserId))
            .isInstanceOf(ResponseStatusException.class)
            .satisfies(ex -> assertThat(((ResponseStatusException) ex).getStatusCode())
                .isEqualTo(HttpStatus.FORBIDDEN));
    }

    @Test
    void assignStarterDecksToUser_withCards_delegatesToFactory() {
        // Given
        Card card = Card.builder().id("p1").supertype("Pokémon")
            .subtypes(List.of("Basic")).types(List.of("Grass")).name("Bulbasaur").build();
        when(cardRepository.findAll()).thenReturn(List.of(card));

        // When
        deckService.assignStarterDecksToUser(1L);

        // Then — el servicio delega completamente a la factory
        verify(starterDeckFactory).createAndPersist(1L, List.of(card));
    }

    @Test
    void assignStarterDecksToUser_withoutCards_throwsIllegalStateException() {
        // Given
        when(cardRepository.findAll()).thenReturn(List.of());

        // When / Then
        assertThatThrownBy(() -> deckService.assignStarterDecksToUser(1L))
            .isInstanceOf(IllegalStateException.class)
            .hasMessageContaining("No cards available to build starter decks");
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
