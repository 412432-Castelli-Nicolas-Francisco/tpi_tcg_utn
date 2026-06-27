package ar.edu.utn.frc.tup.piii.game.engine.pipeline.handlers;

import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.pipeline.AttackHandler;
import ar.edu.utn.frc.tup.piii.game.engine.service.KnockOutResolver;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

public class CheckKnockoutHandler extends AttackHandler {

    private final KnockOutResolver knockOutResolver;

    public CheckKnockoutHandler(KnockOutResolver knockOutResolver) {
        this.knockOutResolver = knockOutResolver;
    }

    @Override
    public AttackResult handle(AttackRequest request) {
        for (InPlayPokemon target : uniqueDamagedTargets(request)) {
            knockOutResolver.resolveIfKnockedOut(request.getContext(), target, request.getAttacker());
            // Only stop on game-over. awaitingPrize / awaitingReplacement must NOT
            // abort the loop: if multiple targets were KO'd in the same attack (active +
            // bench) the remaining targets must still be removed from the board and their
            // prizes scheduled, otherwise 0-HP bench Pokémon stay in play and can be
            // picked as replacement active — granting the attacker a free second KO.
            if (request.getContext().isFinished()) {
                return request.getResult();
            }
        }
        return proceed(request);
    }

    private List<InPlayPokemon> uniqueDamagedTargets(AttackRequest request) {
        List<InPlayPokemon> unique = new ArrayList<>();
        for (InPlayPokemon target : request.getDamagedTargets()) {
            boolean alreadyPresent = unique.stream()
                .anyMatch(existing -> Objects.equals(existing.getInstanceId(), target.getInstanceId()));
            if (!alreadyPresent) {
                unique.add(target);
            }
        }
        return unique;
    }
}
