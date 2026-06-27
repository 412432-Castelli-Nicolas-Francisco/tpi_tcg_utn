package ar.edu.utn.frc.tup.piii.cards.dto;

import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyProfile;

import java.util.List;

/**
 * API DTO for an energy card's attachment and payment profile.
 * Null for non-energy cards.
 */
public record EnergyProfileDto(
        String kind,
        List<String> provides,
        int units,
        boolean attachToAny,
        boolean providesAny,
        int onAttachDamage
) {
    public static EnergyProfileDto from(EnergyProfile profile) {
        if (profile == null) {
            return null;
        }
        return new EnergyProfileDto(
            profile.kind().name(),
            profile.provides(),
            profile.units(),
            profile.attachToAny(),
            profile.providesAny(),
            profile.onAttachDamage()
        );
    }
}
