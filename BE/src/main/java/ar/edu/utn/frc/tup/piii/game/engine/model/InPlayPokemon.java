package ar.edu.utn.frc.tup.piii.game.engine.model;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class InPlayPokemon {

    @Builder.Default
    private String instanceId = UUID.randomUUID().toString();

    private String cardId;
    private String imageSmallUrl;
    private String name;
    private int maxHp;
    private int currentHp;
    private int damage;

    @Builder.Default
    private List<String> types = new ArrayList<>();

    @Builder.Default
    private List<WeaknessRule> weaknesses = new ArrayList<>();

    @Builder.Default
    private List<WeaknessRule> resistances = new ArrayList<>();

    private int retreatCost;

    @Builder.Default
    private List<AttackDefinition> attacks = new ArrayList<>();

    @Builder.Default
    private List<AbilityDef> abilities = new ArrayList<>();

    @Builder.Default
    private Set<String> abilitiesUsedThisTurn = new HashSet<>();

    private String evolvesFrom;
    private boolean ex;
    private boolean mega;

    @Builder.Default
    private List<String> attachedEnergies = new ArrayList<>();

    private String attachedTool;

    @Builder.Default
    private Set<StatusCondition> statusConditions = new HashSet<>();

    private int turnsInPlay;
    private boolean evolvedThisTurn;

    @Builder.Default
    @JsonInclude(JsonInclude.Include.NON_EMPTY)
    private Marker marker = new Marker();

    @Builder.Default
    private int poisonDamage = 10;

    @Builder.Default
    private int burnDamage = 20;

    public void applyDamage(int amount) {
        this.damage += amount;
        this.currentHp = Math.max(0, this.maxHp - this.damage);
    }

    public void heal(int amount) {
        this.damage = Math.max(0, this.damage - amount);
        this.currentHp = this.maxHp - this.damage;
    }
}
