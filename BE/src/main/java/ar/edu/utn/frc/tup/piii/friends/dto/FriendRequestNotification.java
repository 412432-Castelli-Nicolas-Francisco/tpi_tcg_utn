package ar.edu.utn.frc.tup.piii.friends.dto;

public record FriendRequestNotification(
        String eventType,
        Long friendshipId,
        FriendSummary from,
        String sentAt
) {}
