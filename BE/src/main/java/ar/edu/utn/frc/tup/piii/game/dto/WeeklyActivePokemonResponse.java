package ar.edu.utn.frc.tup.piii.game.dto;

import java.time.LocalDate;
import java.util.List;

public record WeeklyActivePokemonResponse(
    LocalDate weekStart,
    LocalDate weekEnd,
    String cardId,
    String name,
    String imageSmallUrl,
    String imageLargeUrl,
    String supertype,
    List<String> types,
    long uses
) {
}
