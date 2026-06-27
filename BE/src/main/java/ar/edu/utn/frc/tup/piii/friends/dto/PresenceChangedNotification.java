package ar.edu.utn.frc.tup.piii.friends.dto;

public record PresenceChangedNotification(
        String eventType,
        Long userId,
        String username,
        String presenceStatus
) {}
