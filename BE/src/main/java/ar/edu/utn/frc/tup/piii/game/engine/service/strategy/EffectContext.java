package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.port.RandomizerPort;
import ar.edu.utn.frc.tup.piii.game.engine.service.StatusEffectManager;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.MissingNode;

/**
 * Mutable per-effect context flowing between strategies of the same attack.
 *
 * Briefing § 2.2 "EffectContext": cuando un efecto depende del resultado de otro
 * (ej: flip de moneda que determina qué status aplicar). Strategies share state
 * through this object via the AttackRequest.extra map.
 *
 * Instances are created fresh per attack effect row — never reused across attacks.
 */
public final class EffectContext {

    private final AttackRequest request;
    private final JsonNode params;
    private final StatusEffectManager statusManager;
    private final RandomizerPort randomizer;

    public EffectContext(AttackRequest request,
                         JsonNode params,
                         StatusEffectManager statusManager,
                         RandomizerPort randomizer) {
        this.request = request;
        this.params = params == null ? MissingNode.getInstance() : params;
        this.statusManager = statusManager;
        this.randomizer = randomizer;
    }

    public AttackRequest request() { return request; }
    public GameContext game() { return request.getContext(); }
    public InPlayPokemon attacker() { return request.getAttacker(); }
    public InPlayPokemon defender() { return request.getDefender(); }
    public Long attackerPlayerId() { return request.getAttackerPlayerId(); }
    public PlayerBoard attackerBoard() {
        return request.getContext() == null ? null
            : request.getContext().getPlayerBoard(request.getAttackerPlayerId());
    }
    public PlayerBoard defenderBoard() {
        if (request.getContext() == null) return null;
        return request.getContext().getOpponentBoard(request.getAttackerPlayerId());
    }
    public JsonNode params() { return params; }
    public StatusEffectManager statusManager() { return statusManager; }
    public RandomizerPort randomizer() { return randomizer; }
}
