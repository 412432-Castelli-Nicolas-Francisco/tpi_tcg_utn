package ar.edu.utn.frc.tup.piii.game.engine.model;

import java.util.List;

public record DeckCardView(
    String id,
    String name,
    String supertype,
    List<String> subtypes,
    boolean basicPokemon
) {
}
