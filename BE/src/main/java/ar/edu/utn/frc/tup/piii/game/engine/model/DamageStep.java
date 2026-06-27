package ar.edu.utn.frc.tup.piii.game.engine.model;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class DamageStep {
    private String kind;
    private String sourceKey;
    private int amount;
    private int valueBefore;
    private int valueAfter;
    private Integer factor;
    private Integer count;
    private Integer unitAmount;
    private String cardId;
    private String attackName;
}
