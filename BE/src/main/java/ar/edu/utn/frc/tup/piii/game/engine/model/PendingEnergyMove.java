package ar.edu.utn.frc.tup.piii.game.engine.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.ArrayList;
import java.util.List;

/**
 * Serializable state for an attack effect that must move one attached Energy
 * card from the attacking Active Pokemon to one of its Benched Pokemon.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PendingEnergyMove {
    private String attackerInstanceId;
    private String attackerCardId;
    private String defenderInstanceId;
    private String attackName;

    @Builder.Default
    private List<Integer> availableEnergyIndices = new ArrayList<>();

    @Builder.Default
    private List<String> availableTargetInstanceIds = new ArrayList<>();
}
