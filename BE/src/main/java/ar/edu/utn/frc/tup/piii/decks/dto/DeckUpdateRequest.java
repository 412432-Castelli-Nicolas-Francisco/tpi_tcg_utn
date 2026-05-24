package ar.edu.utn.frc.tup.piii.decks.dto;

import java.util.List;

public record DeckUpdateRequest(
    String name,
    String description,
    List<CardEntry> cards
) {
    public record CardEntry(String cardId, int quantity) {}
}
