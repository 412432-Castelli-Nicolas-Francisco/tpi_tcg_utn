package ar.edu.utn.frc.tup.piii.game.dto;

import java.util.List;

public record ChatHistoryResponse(
    List<ChatMessageResponse> messages,
    int page,
    int size,
    long totalElements,
    int totalPages
) {}
