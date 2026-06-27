package ar.edu.utn.frc.tup.piii.lobby.dto;

import java.time.LocalDateTime;
import java.util.List;

public record RoomResponse(
    Long roomId,
    String code,
    String status,
    LocalDateTime expiresAt,
    Long gameId,
    List<RoomMemberResponse> members
) {}
