package ar.edu.utn.frc.tup.piii.friends.dto;

public record DirectMessageNotification(
    String eventType,
    DirectMessageResponse message
) {}
