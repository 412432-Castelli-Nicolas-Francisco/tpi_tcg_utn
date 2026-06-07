package ar.edu.utn.frc.tup.piii.game.dto;

import java.time.LocalDateTime;

public record ChatMessageResponse(
    Long id,
    Long gameId,
    Long userId,
    String username,
    String message,
    String messageType,
    LocalDateTime createdAt
) {}
