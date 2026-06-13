package ar.edu.utn.frc.tup.piii.friends.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record SendDirectMessageRequest(
    @NotBlank(message = "Message is required")
    @Size(max = 200, message = "Message cannot exceed 200 characters")
    String content
) {}
