package ar.edu.utn.frc.tup.piii.game.engine.state;

import ar.edu.utn.frc.tup.piii.game.engine.ActionType;
import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameActionResult;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.CardMapper;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.StatusCondition;
import ar.edu.utn.frc.tup.piii.game.engine.pipeline.AttackPipeline;
import ar.edu.utn.frc.tup.piii.game.engine.service.KnockOutResolver;
import ar.edu.utn.frc.tup.piii.game.engine.service.StatusEffectManager;
import ar.edu.utn.frc.tup.piii.game.engine.service.VictoryConditionChecker;
import ar.edu.utn.frc.tup.piii.shared.exception.GameActionBlockedException;
import ar.edu.utn.frc.tup.piii.shared.util.SecureRandomizer;

import java.util.List;
import java.util.Map;
import java.util.Objects;

public class AttackPhaseState extends AbstractEmptyState {

    private static final String ATTACK_DECLARED = "ATTACK_DECLARED";
    private static final String COIN_FLIP = "COIN_FLIP";
    private static final String DAMAGE_DEALT = "DAMAGE_DEALT";
    private static final String ACTIVE_REPLACED = "ACTIVE_REPLACED";

    private final GameAction declaredAttackAction;
    private final AttackPipeline attackPipeline;
    private final CardHandlerRegistry registry;
    private final StatusEffectManager statusEffectManager;
    private final KnockOutResolver knockOutResolver;

    public AttackPhaseState() {
        this(null, new AttackPipeline(), new CardHandlerRegistry(List.of()), null);
    }

    public AttackPhaseState(
        GameAction declaredAttackAction,
        AttackPipeline attackPipeline,
        CardHandlerRegistry registry,
        StatusEffectManager statusEffectManager
    ) {
        this.declaredAttackAction = declaredAttackAction;
        this.attackPipeline = Objects.requireNonNull(attackPipeline);
        this.registry = Objects.requireNonNull(registry);
        this.statusEffectManager = statusEffectManager == null
            ? new StatusEffectManager(new SecureRandomizer(), registry)
            : statusEffectManager;
        this.knockOutResolver = new KnockOutResolver(new VictoryConditionChecker(), registry);
    }

    @Override
    public void onEnter(GameContext context) {
        if (declaredAttackAction == null) {
            return;
        }
        resolveDeclaredAttack(context, declaredAttackAction);
    }

    @Override
    public void handleAction(GameContext context, GameAction action) {
        if (context.isAwaitingReplacement()) {
            handleReplaceActiveAfterKnockOut(context, action);
            return;
        }
        super.handleAction(context, action);
    }

    @Override
    public String getName() {
        return "ATTACK_PHASE";
    }

    private void resolveDeclaredAttack(GameContext ctx, GameAction action) {
        try {
            PlayerBoard attackerBoard = ctx.getPlayerBoard(action.playerId());
            PlayerBoard defenderBoard = ctx.getOpponentBoard(action.playerId());
            InPlayPokemon attacker = attackerBoard.getActive();
            InPlayPokemon defender = defenderBoard.getActive();

            if (attacker == null) {
                failAndReturnToMain(ctx, "No active Pokemon can attack");
                return;
            }
            if (defender == null) {
                failAndReturnToMain(ctx, "No defending Pokemon");
                return;
            }
            if (attacker.getStatusConditions().contains(StatusCondition.ASLEEP)) {
                failAndReturnToMain(ctx, "Active Pokemon is Asleep and cannot attack");
                return;
            }
            if (attacker.getStatusConditions().contains(StatusCondition.PARALYZED)) {
                failAndReturnToMain(ctx, "Active Pokemon is Paralyzed and cannot attack");
                return;
            }
            if (ctx.isFirstTurnAttackBlocked()) {
                failAndReturnToMain(ctx, "Cannot attack on the first turn");
                return;
            }

            AttackDefinition attack = findAttack(attacker, action.attackName());
            if (attack == null) {
                failAndReturnToMain(ctx, "Attack not found: " + safeValue(action.attackName()));
                return;
            }

            publishAttackDeclared(ctx, attacker, defender, attack);
            if (attacker.getStatusConditions().contains(StatusCondition.CONFUSED)
                && !resolveConfusion(ctx, attacker)) {
                finishAttack(ctx);
                return;
            }

            attackPipeline.process(AttackRequest.builder()
                .context(ctx)
                .attackerPlayerId(action.playerId())
                .attacker(attacker)
                .defender(defender)
                .attack(attack)
                .attackerCardId(attacker.getCardId())
                .extra(action.extra() != null ? action.extra() : Map.of())
                .build());

            ctx.setLastResult(GameActionResult.success(List.of()));
            finishAttack(ctx);
        } catch (GameActionBlockedException e) {
            failAndReturnToMain(ctx, e.getMessage());
        } catch (RuntimeException e) {
            // Defense against bugs inside the attack pipeline (NPE, invalid data, etc.):
            // we don't want a single bad attack to leave the match stuck in ATTACK_PHASE
            // with un-drained events. Surface a generic message and return control to MAIN.
            failAndReturnToMain(ctx, "Internal error processing attack: " + e.getMessage());
        }
    }

    private boolean resolveConfusion(GameContext ctx, InPlayPokemon attacker) {
        CoinResult result = ctx.getRandomizer() == null
            ? new SecureRandomizer().flipCoin()
            : ctx.getRandomizer().flipCoin();
        ctx.enqueueEvent(GameEvent.builder()
            .eventType(COIN_FLIP)
            .gameId(ctx.getGameId())
            .payload(Map.of(
                "context", "CONFUSION_CHECK",
                "targetInstanceId", safeValue(attacker.getInstanceId()),
                "result", result.name()
            ))
            .build());
        if (result == CoinResult.HEADS) {
            return true;
        }

        attacker.applyDamage(30);
        ctx.enqueueEvent(GameEvent.builder()
            .eventType(DAMAGE_DEALT)
            .gameId(ctx.getGameId())
            .payload(Map.of(
                "attackerId", safeValue(attacker.getInstanceId()),
                "defenderId", safeValue(attacker.getInstanceId()),
                "baseDamage", 0,
                "bonusDamage", 0,
                "weaknessApplied", false,
                "resistanceApplied", false,
                "finalDamage", 30,
                "direct", true
            ))
            .build());
        knockOutResolver.resolveIfKnockedOut(ctx, attacker, attacker);
        ctx.setLastResult(GameActionResult.success(List.of()));
        return false;
    }

    private void finishAttack(GameContext ctx) {
        if (ctx.isFinished()) return;
        if (ctx.isAwaitingReplacement()) return;
        if (ctx.isAwaitingPrize()) {
            ctx.transitionTo(new AwaitPrizeState(statusEffectManager, registry));
            return;
        }
        ctx.transitionTo(new EndPhaseState(statusEffectManager, registry));
    }

    private void handleReplaceActiveAfterKnockOut(GameContext ctx, GameAction action) {
        if (action.type() != ActionType.REPLACE_ACTIVE_AFTER_KO) {
            fail(ctx, "You must choose a new Active Pokemon first");
            return;
        }
        if (!action.playerId().equals(ctx.getAwaitingReplacementPlayerId())) {
            fail(ctx, "You are not the player that must replace the Active Pokemon");
            return;
        }

        PlayerBoard board = ctx.getPlayerBoard(action.playerId());
        InPlayPokemon replacement = board.getBench().stream()
            .filter(pokemon -> Objects.equals(pokemon.getInstanceId(), action.targetPokemonId()))
            .findFirst()
            .orElse(null);
        if (replacement == null) {
            fail(ctx, "Replacement Pokemon not on bench: " + safeValue(action.targetPokemonId()));
            return;
        }

        board.getBench().remove(replacement);
        board.setActive(replacement);
        ctx.setAwaitingReplacement(false);
        ctx.setAwaitingReplacementPlayerId(null);
        ctx.enqueueEvent(GameEvent.builder()
            .eventType(ACTIVE_REPLACED)
            .gameId(ctx.getGameId())
            .payload(Map.of(
                "playerId", action.playerId(),
                "newActiveInstanceId", replacement.getInstanceId()
            ))
            .build());
        ctx.setLastResult(GameActionResult.success(List.of()));
        finishAttack(ctx);
    }

    private AttackDefinition findAttack(InPlayPokemon attacker, String attackName) {
        if (attackName == null) {
            return null;
        }
        return attacker.getAttacks().stream()
            .filter(attack -> attackName.equalsIgnoreCase(attack.getName()))
            .findFirst()
            .orElse(null);
    }

    private void publishAttackDeclared(
        GameContext ctx,
        InPlayPokemon attacker,
        InPlayPokemon defender,
        AttackDefinition attack
    ) {
        ctx.enqueueEvent(GameEvent.builder()
            .eventType(ATTACK_DECLARED)
            .gameId(ctx.getGameId())
            .payload(Map.of(
                "attackerId", safeValue(attacker.getInstanceId()),
                "defenderId", safeValue(defender.getInstanceId()),
                "attackName", attack.getName()
            ))
            .build());
    }

    private void failAndReturnToMain(GameContext ctx, String message) {
        fail(ctx, message);
        ctx.transitionTo(new MainPhaseState(new CardMapper(), registry, statusEffectManager));
    }

    private void fail(GameContext ctx, String message) {
        ctx.setLastResult(GameActionResult.failure(message));
    }

    private String safeValue(String value) {
        return value == null ? "" : value;
    }
}
