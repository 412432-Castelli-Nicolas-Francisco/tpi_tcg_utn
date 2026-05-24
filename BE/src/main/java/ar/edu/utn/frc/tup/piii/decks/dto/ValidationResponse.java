package ar.edu.utn.frc.tup.piii.decks.dto;

import java.util.List;

public record ValidationResponse(boolean valid, List<String> errors) {}
