package ar.edu.utn.frc.tup.piii.friends.dto;

import jakarta.validation.constraints.NotBlank;

public record FriendRequestBody(@NotBlank String username) {}
