package ar.edu.utn.frc.tup.piii.friends.dto;

import java.util.List;

public record FriendRequestsResponse(List<PendingRequestDto> received, List<PendingRequestDto> sent) {}
