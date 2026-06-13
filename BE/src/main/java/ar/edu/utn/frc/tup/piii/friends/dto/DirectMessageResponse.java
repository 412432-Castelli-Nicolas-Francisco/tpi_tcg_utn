package ar.edu.utn.frc.tup.piii.friends.dto;

import java.time.LocalDateTime;

public record DirectMessageResponse(
    Long id,
    Long friendshipId,
    Long senderId,
    String senderUsername,
    String content,
    LocalDateTime createdAt
) {}
