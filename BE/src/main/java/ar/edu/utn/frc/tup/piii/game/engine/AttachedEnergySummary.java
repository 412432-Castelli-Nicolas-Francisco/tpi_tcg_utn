package ar.edu.utn.frc.tup.piii.game.engine;

import java.util.List;

/**
 * Lightweight summary of an attached energy card, computed from EnergyProfile at response time.
 * Allows the frontend to render icons and tooltips without parsing card IDs as type strings.
 */
public record AttachedEnergySummary(
        String cardId,
        String name,
        String kind,
        List<String> provides,
        int units,
        boolean providesAny
) {}
