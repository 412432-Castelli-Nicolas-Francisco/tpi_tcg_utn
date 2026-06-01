package ar.edu.utn.frc.tup.piii.booster.dto;

public record CooldownStatusResponse(
        boolean available,
        long remainingSeconds
) {
}
