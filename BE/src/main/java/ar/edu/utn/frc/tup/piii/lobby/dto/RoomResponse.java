package ar.edu.utn.frc.tup.piii.lobby.dto;

import java.time.LocalDateTime;

public record RoomResponse(
    Long roomId,
    String roomCode,
    String status,
    LocalDateTime expiresAt,
    Long gameId
) {}
