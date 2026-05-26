package ar.edu.utn.frc.tup.piii.game.engine.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.ArrayList;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AttackDefinition {

    private String name;

    @Builder.Default
    private List<String> cost = new ArrayList<>();

    private int convertedEnergyCost;
    private String damage;
    private int baseDamage;
    private DamageType damageType;
    private String text;
}
