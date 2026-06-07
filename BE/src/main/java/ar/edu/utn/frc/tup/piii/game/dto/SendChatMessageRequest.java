package ar.edu.utn.frc.tup.piii.game.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record SendChatMessageRequest(
    @NotBlank(message = "Message is required")
    @Size(max = 200, message = "Message cannot exceed 200 characters")
    String message
) {}
