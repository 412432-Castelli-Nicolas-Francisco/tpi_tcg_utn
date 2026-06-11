package ar.edu.utn.frc.tup.piii.friends.dto;

import java.util.List;

public record PresenceBroadcastMessage(
        PresenceChangedNotification notification,
        List<Long> friendUserIds
) {}
