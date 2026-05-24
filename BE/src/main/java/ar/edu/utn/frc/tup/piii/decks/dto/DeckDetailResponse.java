package ar.edu.utn.frc.tup.piii.decks.dto;

import java.util.List;

public record DeckDetailResponse(
    Long id,
    String name,
    int cardCount,
    boolean isFavorite,
    boolean isStarter,
    boolean isValid,
    List<String> errors,
    List<DeckCardDetail> cards
) {
    public record DeckCardDetail(String cardId, String name, int quantity, String rarity) {}
}
