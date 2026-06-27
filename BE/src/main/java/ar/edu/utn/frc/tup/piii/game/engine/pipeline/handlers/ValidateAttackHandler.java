package ar.edu.utn.frc.tup.piii.game.engine.pipeline.handlers;

import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.StatusCondition;
import ar.edu.utn.frc.tup.piii.game.engine.pipeline.AttackHandler;
import ar.edu.utn.frc.tup.piii.game.engine.service.EnergyRequirementValidator;
import ar.edu.utn.frc.tup.piii.shared.exception.GameActionBlockedException;

public class ValidateAttackHandler extends AttackHandler {

    private final EnergyRequirementValidator energyRequirementValidator;

    public ValidateAttackHandler(EnergyRequirementValidator energyRequirementValidator) {
        this.energyRequirementValidator = energyRequirementValidator;
    }

    @Override
    public AttackResult handle(AttackRequest request) {
        if (request.getAttacker() == null) {
            throw new GameActionBlockedException("No active Pokemon can attack");
        }
        if (request.getDefender() == null) {
            throw new GameActionBlockedException("No defending Pokemon");
        }
        if (request.getAttack() == null) {
            throw new GameActionBlockedException("Attack not found");
        }
        if (request.getAttacker().getStatusConditions().contains(StatusCondition.ASLEEP)) {
            throw new GameActionBlockedException("Active Pokemon is Asleep and cannot attack");
        }
        if (request.getAttacker().getStatusConditions().contains(StatusCondition.PARALYZED)) {
            throw new GameActionBlockedException("Active Pokemon is Paralyzed and cannot attack");
        }
        if (request.getContext() != null && request.getContext().isFirstTurnAttackBlocked()) {
            throw new GameActionBlockedException("Cannot attack on the first turn");
        }
        if (!energyRequirementValidator.canAfford(
            request.getAttack().getCost(),
            request.getAttacker().getAttachedEnergies(),
            request.getContext() == null ? null : request.getContext().getEnergyProfileLookup()
        )) {
            throw new GameActionBlockedException("Insufficient energy for attack");
        }
        return proceed(request);
    }
}
