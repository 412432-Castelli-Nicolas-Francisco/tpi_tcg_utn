package ar.edu.utn.frc.tup.piii.decks.service;

import ar.edu.utn.frc.tup.piii.decks.dto.DeckCreateRequest;
import ar.edu.utn.frc.tup.piii.decks.dto.DeckDetailResponse;
import ar.edu.utn.frc.tup.piii.decks.dto.DeckResponse;
import ar.edu.utn.frc.tup.piii.decks.dto.DeckUpdateRequest;
import ar.edu.utn.frc.tup.piii.decks.dto.ValidationResponse;

import java.util.List;

public interface DeckService {

    DeckResponse createDeck(Long userId, DeckCreateRequest request);

    List<DeckResponse> getDecksByUser(Long userId);

    DeckDetailResponse getDeckById(Long deckId, Long userId);

    DeckDetailResponse updateDeck(Long deckId, Long userId, DeckUpdateRequest request);

    void deleteDeck(Long deckId, Long userId);

    ValidationResponse validateDeck(Long deckId, Long userId);

    Boolean toggleFavorite(Long deckId, Long userId);

    List<DeckResponse> getStarters();

    DeckResponse copyStarter(Long starterId, Long userId);

    void createDefaultStarterDeckForUser(Long userId);
}
