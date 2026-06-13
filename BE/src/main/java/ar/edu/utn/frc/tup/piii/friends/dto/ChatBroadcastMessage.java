package ar.edu.utn.frc.tup.piii.friends.dto;

import java.util.List;

public record ChatBroadcastMessage(
    DirectMessageNotification notification,
    List<Long> recipientUserIds
) {}
