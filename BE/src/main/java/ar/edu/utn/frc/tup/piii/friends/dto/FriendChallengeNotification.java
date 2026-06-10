package ar.edu.utn.frc.tup.piii.friends.dto;

public record FriendChallengeNotification(
        String eventType,
        String fromUsername,
        String fromInitials,
        String roomCode,
        String sentAt
) {}
