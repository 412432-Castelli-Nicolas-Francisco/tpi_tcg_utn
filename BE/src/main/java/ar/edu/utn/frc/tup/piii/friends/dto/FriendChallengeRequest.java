package ar.edu.utn.frc.tup.piii.friends.dto;

import jakarta.validation.constraints.NotNull;

public record FriendChallengeRequest(@NotNull Long deckId) {}
