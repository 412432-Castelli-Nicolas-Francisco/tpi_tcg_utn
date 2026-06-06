package ar.edu.utn.frc.tup.piii.decks.dto;

import java.util.List;

public record DeckResponse(
    Long id,
    String name,
    int cardCount,
    boolean isFavorite,
    boolean isStarter,
    boolean isValid,
    List<String> errors,
    List<String> previewImageUrls
) {}
