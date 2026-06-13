package ar.edu.utn.frc.tup.piii.friends.dto;

import java.util.List;

public record DirectMessageHistoryResponse(
    List<DirectMessageResponse> messages,
    int page,
    int size,
    long totalElements,
    int totalPages
) {}
