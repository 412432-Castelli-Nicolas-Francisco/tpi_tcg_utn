package ar.edu.utn.frc.tup.piii.game.engine.state;

import ar.edu.utn.frc.tup.piii.game.engine.ActionType;
import ar.edu.utn.frc.tup.piii.game.engine.ActivePokemonEventFactory;
import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameActionResult;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.YveltalYCycloneHandler;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.CardMapper;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PendingBenchDamage;
import ar.edu.utn.frc.tup.piii.game.engine.model.PendingDeckSearch;
import ar.edu.utn.frc.tup.piii.game.engine.model.PendingDiscardEnergyAttach;
import ar.edu.utn.frc.tup.piii.game.engine.model.PendingEnergyMove;
import ar.edu.utn.frc.tup.piii.game.engine.model.PendingSwitchRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.StatusCondition;
import ar.edu.utn.frc.tup.piii.game.engine.pipeline.AttackPipeline;
import ar.edu.utn.frc.tup.piii.game.engine.service.EnergyRequirementValidator;
import ar.edu.utn.frc.tup.piii.game.engine.service.KnockOutResolver;
import ar.edu.utn.frc.tup.piii.game.engine.service.StatusEffectManager;
import ar.edu.utn.frc.tup.piii.game.engine.service.VictoryConditionChecker;
import ar.edu.utn.frc.tup.piii.shared.exception.GameActionBlockedException;
import ar.edu.utn.frc.tup.piii.shared.util.SecureRandomizer;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

public class AttackPhaseState extends AbstractEmptyState {

    private static final String ATTACK_DECLARED = "ATTACK_DECLARED";
    private static final String COIN_FLIP = "COIN_FLIP";
    private static final String DAMAGE_DEALT = "DAMAGE_DEALT";
    private static final String ACTIVE_REPLACED = "ACTIVE_REPLACED";
    private static final String POKEMON_SWITCHED = "POKEMON_SWITCHED";
    private static final String SWITCH_REQUESTED = "SWITCH_REQUESTED";

    private final GameAction declaredAttackAction;
    private final AttackPipeline attackPipeline;
    private final CardHandlerRegistry registry;
    private final StatusEffectManager statusEffectManager;
    private final KnockOutResolver knockOutResolver;
    private final EnergyRequirementValidator energyRequirementValidator = new EnergyRequirementValidator();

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
        if (context.isAwaitingBenchSelection()) {
            handleSelectBenchTargets(context, action);
            return;
        }
        if (context.isAwaitingAttachSelection()) {
            handleSelectAttachTargets(context, action);
            return;
        }
        if (context.isAwaitingEnergyMoveSelection()) {
            handleSelectEnergyMove(context, action);
            return;
        }
        if (context.isAwaitingSwitchSelection()) {
            handleSelectSwitchTarget(context, action);
            return;
        }
        if (context.isAwaitingDeckSearchSelection()) {
            handleSelectDeckSearchTarget(context, action);
            return;
        }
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

            // Validate energy BEFORE publishing ATTACK_DECLARED so the FE doesn't
            // play the attack animation for an attack the engine will reject.
            if (!energyRequirementValidator.canAfford(
                attack.getCost(),
                attacker.getAttachedEnergies(),
                ctx.getEnergyProfileLookup()
            )) {
                failAndReturnToMain(ctx, "Insufficient energy for attack");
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
                // Handlers use this map for per-attack idempotency markers. Bot
                // actions normally have no extra payload, so never expose the
                // immutable Map.of() sentinel to the attack pipeline.
                .extra(action.extra() == null
                    ? new HashMap<>()
                    : new HashMap<>(action.extra()))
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
        java.util.HashMap<String, Object> confPayload = new java.util.HashMap<>();
        confPayload.put("context", "CONFUSION_CHECK");
        confPayload.put("reason", "CONFUSION_CHECK");
        confPayload.put("actorPlayerId", ctx.getCurrentTurnPlayerId());
        confPayload.put("targetInstanceId", safeValue(attacker.getInstanceId()));
        confPayload.put("result", result.name());
        ctx.enqueueEvent(GameEvent.builder()
            .eventType(COIN_FLIP)
            .gameId(ctx.getGameId())
            .payload(confPayload)
            .build());
        if (result == CoinResult.HEADS) {
            return true;
        }

        attacker.applyDamage(30);
        java.util.HashMap<String, Object> confDmg = new java.util.HashMap<>();
        confDmg.put("attackerId", safeValue(attacker.getInstanceId()));
        confDmg.put("defenderId", safeValue(attacker.getInstanceId()));
        confDmg.put("baseDamage", 0);
        confDmg.put("bonusDamage", 0);
        confDmg.put("weaknessApplied", false);
        confDmg.put("resistanceApplied", false);
        confDmg.put("finalDamage", 30);
        confDmg.put("direct", true);
        confDmg.put("selfDamage", true);
        confDmg.put("selfDamageCause", "CONFUSION");
        ctx.enqueueEvent(GameEvent.builder()
            .eventType(DAMAGE_DEALT)
            .gameId(ctx.getGameId())
            .payload(confDmg)
            .build());
        knockOutResolver.resolveIfKnockedOut(ctx, attacker, attacker);
        ctx.setLastResult(GameActionResult.success(List.of()));
        return false;
    }

    private void finishAttack(GameContext ctx) {
        if (ctx.isFinished()) return;
        if (ctx.isAwaitingBenchSelection()) return;
        if (ctx.isAwaitingAttachSelection()) return;
        if (ctx.isAwaitingEnergyMoveSelection()) return;
        // CRITICAL: blocks END_TURN while a Rapid-Spin-style switch is pending.
        // The TCG rule says the attack must resolve completely (including forced
        // switches) before the turn passes to the opponent.
        if (ctx.isAwaitingSwitchSelection()) return;
        if (ctx.isAwaitingDeckSearchSelection()) return;
        if (ctx.isAwaitingReplacement()) return;
        if (ctx.isAwaitingPrize()) {
            ctx.transitionTo(new AwaitPrizeState(statusEffectManager, registry));
            return;
        }
        ctx.transitionTo(new EndPhaseState(statusEffectManager, registry));
    }

    private void handleSelectBenchTargets(GameContext ctx, GameAction action) {
        if (action.type() != ActionType.SELECT_BENCH_TARGETS) {
            fail(ctx, "You must pick the bench targets first");
            return;
        }
        if (!action.playerId().equals(ctx.getAwaitingBenchSelectionPlayerId())) {
            fail(ctx, "You are not the player choosing bench targets");
            return;
        }
        PendingBenchDamage pending = ctx.getPendingBenchDamage();
        if (pending == null) {
            fail(ctx, "No pending bench damage to apply");
            return;
        }
        List<String> selected = extractSelected(action);
        if (selected.size() != pending.getCount()) {
            fail(ctx, "You must pick exactly " + pending.getCount() + " bench target(s)");
            return;
        }
        if (new java.util.HashSet<>(selected).size() != selected.size()) {
            fail(ctx, "Duplicate bench targets not allowed");
            return;
        }

        PlayerBoard opponentBoard = ctx.getOpponentBoard(action.playerId());
        List<InPlayPokemon> targets = new ArrayList<>();
        for (String iid : selected) {
            InPlayPokemon match = opponentBoard.getBench().stream()
                .filter(b -> Objects.equals(b.getInstanceId(), iid))
                .findFirst().orElse(null);
            if (match == null) {
                fail(ctx, "Selected Pokemon is not on the opponent's bench: " + safeValue(iid));
                return;
            }
            targets.add(match);
        }

        InPlayPokemon attacker = ctx.getPlayerBoard(action.playerId()).getActive();
        InPlayPokemon defender = opponentBoard.getActive();

        for (InPlayPokemon target : targets) {
            target.applyDamage(pending.getAmount());
            publishBenchDamageDealt(ctx, attacker, target, pending.getAmount());
        }

        // Clear the pause flags BEFORE running the post-bench tail so finishAttack can transition.
        ctx.setAwaitingBenchSelection(false);
        ctx.setAwaitingBenchSelectionPlayerId(null);
        ctx.setPendingBenchDamage(null);

        AttackPipeline pipeline = ctx.getAttackPipeline() != null ? ctx.getAttackPipeline() : attackPipeline;
        AttackRequest request = AttackRequest.builder()
            .context(ctx)
            .attackerPlayerId(action.playerId())
            .attacker(attacker)
            .defender(defender)
            .attack(AttackDefinition.builder().name(pending.getAttackName()).build())
            .attackerCardId(pending.getAttackerCardId())
            .build();
        for (InPlayPokemon t : targets) {
            request.markDamaged(t);
        }
        pipeline.processPostBenchDamage(request);

        ctx.setLastResult(GameActionResult.success(List.of()));
        finishAttack(ctx);
    }

    private void handleSelectAttachTargets(GameContext ctx, GameAction action) {
        if (action.type() != ActionType.SELECT_ATTACH_TARGETS) {
            fail(ctx, "You must pick where to attach the Energy first");
            return;
        }
        if (!action.playerId().equals(ctx.getAwaitingAttachSelectionPlayerId())) {
            fail(ctx, "You are not the player distributing energies");
            return;
        }
        PendingDiscardEnergyAttach pending = ctx.getPendingDiscardEnergyAttach();
        if (pending == null) {
            fail(ctx, "No pending energy attach to apply");
            return;
        }
        List<String> selected = extractSelected(action);
        if (selected.size() != pending.getCount()) {
            fail(ctx, "You must pick exactly " + pending.getCount() + " bench target(s)");
            return;
        }
        PlayerBoard board = ctx.getPlayerBoard(action.playerId());

        // Resolve each selected instance to a bench Pokémon and apply the attach.
        // Repetitions are allowed (the official text says "in any way you like").
        List<InPlayPokemon> bench = board.getBench();
        List<String> energyCardIds = pending.getEnergyCardIds();
        List<Map<String, Object>> attachLog = new ArrayList<>();
        for (int i = 0; i < pending.getCount(); i++) {
            String iid = selected.get(i);
            InPlayPokemon target = null;
            for (InPlayPokemon b : bench) {
                if (Objects.equals(b.getInstanceId(), iid)) {
                    target = b;
                    break;
                }
            }
            if (target == null) {
                // Roll back the energies we already attached this turn — return them
                // to the discard pile, then fail. Without this, a malformed action
                // would leak energies onto the bench and out of the discard.
                rollbackAttaches(board, energyCardIds, attachLog);
                fail(ctx, "Selected Pokemon is not on your bench: " + safeValue(iid));
                return;
            }
            String energyCardId = energyCardIds.get(i);
            target.getAttachedEnergies().add(energyCardId);
            Map<String, Object> entry = new HashMap<>();
            entry.put("pokemonInstanceId", safeValue(target.getInstanceId()));
            entry.put("energyCardId", energyCardId);
            attachLog.add(entry);
        }

        ctx.setAwaitingAttachSelection(false);
        ctx.setAwaitingAttachSelectionPlayerId(null);
        ctx.setPendingDiscardEnergyAttach(null);

        ctx.enqueueEvent(GameEvent.builder()
            .eventType("ATTACH_FROM_DISCARD_RESOLVED")
            .gameId(ctx.getGameId())
            .payload(Map.of(
                "playerId", action.playerId(),
                "attackName", safeValue(pending.getAttackName()),
                "attaches", attachLog
            ))
            .build());

        ctx.setLastResult(GameActionResult.success(List.of()));
        finishAttack(ctx);
    }

    private void handleSelectDeckSearchTarget(GameContext ctx, GameAction action) {
        if (action.type() != ActionType.SELECT_DECK_SEARCH_TARGET) {
            fail(ctx, "You must pick a card from your deck first");
            return;
        }
        if (!action.playerId().equals(ctx.getAwaitingDeckSearchPlayerId())) {
            fail(ctx, "You are not the player searching the deck");
            return;
        }
        PendingDeckSearch pending = ctx.getPendingDeckSearch();
        if (pending == null) {
            fail(ctx, "No pending deck search to resolve");
            return;
        }
        PlayerBoard board = ctx.getPlayerBoard(action.playerId());
        String chosen = action.cardId();
        // Allow "no pick" (skip): if the player intentionally takes nothing,
        // still shuffle and resume. The strategy already filtered to eligible
        // cards, so any non-empty pick must match that snapshot.
        boolean took = false;
        if (chosen != null && !chosen.isBlank()) {
            if (!pending.getEligibleCardIds().contains(chosen)) {
                fail(ctx, "Selected card is not eligible for this search: " + safeValue(chosen));
                return;
            }
            if (!board.getDeck().remove(chosen)) {
                fail(ctx, "Selected card is no longer in the deck: " + safeValue(chosen));
                return;
            }
            board.getHand().add(chosen);
            took = true;
        }

        if (pending.isShuffleAfter() && board.getDeck() != null) {
            java.util.Collections.shuffle(board.getDeck());
        }

        ctx.setAwaitingDeckSearchSelection(false);
        ctx.setAwaitingDeckSearchPlayerId(null);
        ctx.setPendingDeckSearch(null);

        Map<String, Object> payload = new HashMap<>();
        payload.put("playerId", action.playerId());
        payload.put("attackName", safeValue(pending.getAttackName()));
        payload.put("cardId", took ? chosen : "");
        payload.put("took", took);
        ctx.enqueueEvent(GameEvent.builder()
            .eventType("DECK_SEARCH_RESOLVED")
            .gameId(ctx.getGameId())
            .payload(payload)
            .build());

        ctx.setLastResult(GameActionResult.success(List.of()));
        finishAttack(ctx);
    }

    private void rollbackAttaches(PlayerBoard board, List<String> energyCardIds,
                                  List<Map<String, Object>> attachLog) {
        // attachLog holds the ones already applied. Pop the energy off each and
        // push it back into the discard pile, preserving the original FIFO order.
        for (int i = attachLog.size() - 1; i >= 0; i--) {
            Map<String, Object> entry = attachLog.get(i);
            String iid = String.valueOf(entry.get("pokemonInstanceId"));
            String cardId = String.valueOf(entry.get("energyCardId"));
            for (InPlayPokemon b : board.getBench()) {
                if (Objects.equals(b.getInstanceId(), iid)) {
                    // Remove last occurrence (the one we appended).
                    int idx = b.getAttachedEnergies().lastIndexOf(cardId);
                    if (idx >= 0) b.getAttachedEnergies().remove(idx);
                    break;
                }
            }
        }
        for (String cardId : energyCardIds) {
            board.getDiscardPile().add(cardId);
        }
    }

    private void handleSelectEnergyMove(GameContext ctx, GameAction action) {
        if (action.type() != ActionType.SELECT_ENERGY_MOVE) {
            fail(ctx, "You must choose the Energy and Benched Pokemon first");
            return;
        }
        if (!Objects.equals(action.playerId(), ctx.getAwaitingEnergyMovePlayerId())) {
            fail(ctx, "You are not the player choosing the Energy move");
            return;
        }
        PendingEnergyMove pending = ctx.getPendingEnergyMove();
        if (pending == null) {
            fail(ctx, "No pending Energy move to resolve");
            return;
        }

        Integer energyIndex = extractEnergyIndex(action);
        String energyCardId = extractEnergyCardId(action);
        String targetInstanceId = extractEnergyMoveTarget(action);
        if (energyIndex == null || energyCardId == null || targetInstanceId == null) {
            fail(ctx, "Energy move requires energyIndex, energyCardId and targetPokemonId");
            return;
        }

        PlayerBoard board = ctx.getPlayerBoard(action.playerId());
        InPlayPokemon attacker = board == null ? null : board.getActive();
        if (attacker == null
            || !Objects.equals(attacker.getInstanceId(), pending.getAttackerInstanceId())
            || !Objects.equals(attacker.getCardId(), pending.getAttackerCardId())) {
            fail(ctx, "The attacking Pokemon is no longer available");
            return;
        }
        if (!pending.getAvailableEnergyIndices().contains(energyIndex)
            || energyIndex < 0
            || energyIndex >= attacker.getAttachedEnergies().size()
            || !Objects.equals(attacker.getAttachedEnergies().get(energyIndex), energyCardId)) {
            fail(ctx, "Selected Energy is not available on the attacking Pokemon");
            return;
        }
        if (!pending.getAvailableTargetInstanceIds().contains(targetInstanceId)) {
            fail(ctx, "Selected Pokemon is not an available bench target");
            return;
        }
        InPlayPokemon target = board.getBench().stream()
            .filter(pokemon -> Objects.equals(pokemon.getInstanceId(), targetInstanceId))
            .filter(pokemon -> pokemon.getCurrentHp() > 0)
            .findFirst()
            .orElse(null);
        if (target == null) {
            fail(ctx, "Selected Pokemon is not on your bench");
            return;
        }

        YveltalYCycloneHandler.moveEnergy(
            ctx, action.playerId(), attacker, board, energyIndex, targetInstanceId, pending.getAttackName());

        ctx.setAwaitingEnergyMoveSelection(false);
        ctx.setAwaitingEnergyMovePlayerId(null);
        ctx.setPendingEnergyMove(null);

        PlayerBoard opponent = ctx.getOpponentBoard(action.playerId());
        InPlayPokemon defender = opponent == null ? null : opponent.getActive();
        AttackRequest request = AttackRequest.builder()
            .context(ctx)
            .attackerPlayerId(action.playerId())
            .attacker(attacker)
            .defender(defender)
            .attackerCardId(pending.getAttackerCardId())
            .attack(AttackDefinition.builder().name(pending.getAttackName()).build())
            .build();
        if (defender != null && Objects.equals(defender.getInstanceId(), pending.getDefenderInstanceId())) {
            request.markDamaged(defender);
        }
        AttackPipeline pipeline = ctx.getAttackPipeline() != null ? ctx.getAttackPipeline() : attackPipeline;
        pipeline.processKnockout(request);

        ctx.setLastResult(GameActionResult.success(List.of()));
        finishAttack(ctx);
    }

    private Integer extractEnergyIndex(GameAction action) {
        if (action.extra() == null) return null;
        Object raw = action.extra().get("energyIndex");
        if (raw instanceof Number number) {
            return number.intValue();
        }
        try {
            return raw == null ? null : Integer.valueOf(raw.toString());
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private String extractEnergyCardId(GameAction action) {
        if (action.extra() == null) return null;
        Object raw = action.extra().get("energyCardId");
        return raw == null ? null : raw.toString();
    }

    private String extractEnergyMoveTarget(GameAction action) {
        if (action.targetPokemonId() != null && !action.targetPokemonId().isBlank()) {
            return action.targetPokemonId();
        }
        if (action.extra() == null) return null;
        Object raw = action.extra().get("targetPokemonId");
        return raw == null ? null : raw.toString();
    }

    @SuppressWarnings("unchecked")
    private List<String> extractSelected(GameAction action) {
        if (action.extra() == null) return List.of();
        Object raw = action.extra().get("selectedInstanceIds");
        if (raw instanceof List<?> list) {
            List<String> out = new ArrayList<>(list.size());
            for (Object o : list) {
                if (o != null) out.add(o.toString());
            }
            return out;
        }
        return List.of();
    }

    private void publishBenchDamageDealt(GameContext ctx, InPlayPokemon attacker, InPlayPokemon target, int amount) {
        ctx.enqueueEvent(GameEvent.builder()
            .eventType(DAMAGE_DEALT)
            .gameId(ctx.getGameId())
            .payload(Map.of(
                "attackerId", attacker == null ? "" : safeValue(attacker.getInstanceId()),
                "defenderId", safeValue(target.getInstanceId()),
                "baseDamage", amount,
                "bonusDamage", 0,
                "weaknessApplied", false,
                "resistanceApplied", false,
                "finalDamage", amount,
                "direct", true
            ))
            .build());
    }

    /**
     * Resolves one entry of the pendingSwitches queue. Validates the player, picks
     * the chosen bench Pokémon, swaps it with the Active slot, preserves attached
     * energies / damage counters, and clears all status conditions on the Pokémon
     * that goes to bench (TCG rule: moving away from Active clears Special Conditions).
     *
     * <p>Emits POKEMON_SWITCHED. If more entries remain in the queue (defender
     * follow-up after Rapid Spin), emits a fresh SWITCH_REQUESTED for the next
     * player and stays in ATTACK_PHASE. If the queue is empty, transitions to
     * END_PHASE via finishAttack().</p>
     */
    private void handleSelectSwitchTarget(GameContext ctx, GameAction action) {
        if (action.type() != ActionType.SELECT_SWITCH_TARGET) {
            fail(ctx, "You must pick the bench Pokemon to switch into Active first");
            return;
        }
        if (!Objects.equals(action.playerId(), ctx.getAwaitingSwitchPlayerId())) {
            fail(ctx, "You are not the player choosing the switch target");
            return;
        }
        PendingSwitchRequest pending = ctx.getPendingSwitches().peek();
        if (pending == null) {
            // Defensive: stale flag — clear it and resume.
            ctx.setAwaitingSwitchSelection(false);
            ctx.setAwaitingSwitchPlayerId(null);
            finishAttack(ctx);
            return;
        }

        String targetInstanceId = extractSwitchTargetInstanceId(action);
        if (targetInstanceId == null || targetInstanceId.isBlank()) {
            fail(ctx, "Missing targetInstanceId for switch selection");
            return;
        }

        PlayerBoard board = ctx.getPlayerBoard(action.playerId());
        if (board == null || board.getActive() == null) {
            // No Active to swap with (KO'd between queue and resolution): drop this
            // pending entry silently and advance.
            advanceQueueAfterSwitch(ctx);
            return;
        }

        InPlayPokemon chosen = board.getBench().stream()
            .filter(p -> Objects.equals(p.getInstanceId(), targetInstanceId))
            .findFirst()
            .orElse(null);
        if (chosen == null) {
            fail(ctx, "Selected Pokemon is not on your bench: " + safeValue(targetInstanceId));
            return;
        }
        if (chosen.getCurrentHp() <= 0) {
            fail(ctx, "Selected Pokemon is knocked out and cannot become Active");
            return;
        }

        InPlayPokemon oldActive = board.getActive();
        // Swap: chosen → Active, oldActive → bench (same physical position is fine).
        board.getBench().remove(chosen);
        board.setActive(chosen);
        board.getBench().add(oldActive);
        ctx.enqueueEvent(ActivePokemonEventFactory.entered(
            ctx.getGameId(), action.playerId(), chosen, ActivePokemonEventFactory.SOURCE_SWITCH));

        // TCG rule: Special Conditions are removed when a Pokémon leaves the Active slot.
        if (oldActive.getStatusConditions() != null) {
            oldActive.getStatusConditions().clear();
        }
        // Slot-bound paralyzedOnTurn marker, if it referenced the old Active's instanceId,
        // is no longer relevant for Active checks but stays in the map; it will be GC'd
        // by resetTurnFlags() at end-of-turn. No action needed here.

        ctx.enqueueEvent(GameEvent.builder()
            .eventType(POKEMON_SWITCHED)
            .gameId(ctx.getGameId())
            .payload(buildSwitchedPayload(action.playerId(), oldActive, chosen, pending.getReason()))
            .build());

        advanceQueueAfterSwitch(ctx);
    }

    private void advanceQueueAfterSwitch(GameContext ctx) {
        ctx.getPendingSwitches().poll();
        PendingSwitchRequest next = ctx.getPendingSwitches().peek();
        if (next == null) {
            ctx.setAwaitingSwitchSelection(false);
            ctx.setAwaitingSwitchPlayerId(null);
            ctx.setLastResult(GameActionResult.success(List.of()));
            finishAttack(ctx);
            return;
        }
        // More to resolve (typical: attacker done, now defender). Emit fresh prompt.
        ctx.setAwaitingSwitchPlayerId(next.getPlayerId());
        PlayerBoard nextBoard = ctx.getPlayerBoard(next.getPlayerId());
        List<String> available = new ArrayList<>();
        if (nextBoard != null && nextBoard.getBench() != null) {
            for (InPlayPokemon b : nextBoard.getBench()) {
                if (b != null && b.getCurrentHp() > 0 && b.getInstanceId() != null) {
                    available.add(b.getInstanceId());
                }
            }
        }
        // If the next player has no valid bench (KO'd in the meantime), skip them too.
        if (available.isEmpty()) {
            advanceQueueAfterSwitch(ctx);
            return;
        }
        Map<String, Object> payload = new HashMap<>();
        payload.put("playerId", next.getPlayerId());
        payload.put("reason", next.getReason());
        payload.put("sourceCardId", next.getSourceCardId());
        payload.put("sourceAttackName", next.getSourceAttackName());
        payload.put("availableInstanceIds", available);
        ctx.enqueueEvent(GameEvent.builder()
            .eventType(SWITCH_REQUESTED)
            .gameId(ctx.getGameId())
            .payload(payload)
            .build());
        ctx.setLastResult(GameActionResult.success(List.of()));
    }

    private Map<String, Object> buildSwitchedPayload(Long playerId,
                                                     InPlayPokemon oldActive,
                                                     InPlayPokemon newActive,
                                                     String reason) {
        Map<String, Object> payload = new HashMap<>();
        payload.put("playerId", playerId);
        payload.put("fromInstanceId", safeValue(oldActive.getInstanceId()));
        payload.put("toInstanceId", safeValue(newActive.getInstanceId()));
        payload.put("reason", reason);
        return payload;
    }

    private String extractSwitchTargetInstanceId(GameAction action) {
        if (action.targetPokemonId() != null && !action.targetPokemonId().isBlank()) {
            return action.targetPokemonId();
        }
        if (action.extra() == null) return null;
        Object raw = action.extra().get("targetInstanceId");
        return raw == null ? null : raw.toString();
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
        ctx.enqueueEvent(ActivePokemonEventFactory.entered(
            ctx.getGameId(), action.playerId(), replacement, ActivePokemonEventFactory.SOURCE_REPLACEMENT));
        ctx.enqueueEvent(GameEvent.builder()
            .eventType(ACTIVE_REPLACED)
            .gameId(ctx.getGameId())
            .payload(Map.of(
                "playerId", action.playerId(),
                "newActiveInstanceId", replacement.getInstanceId()
            ))
            .build());
        ctx.setLastResult(GameActionResult.success(List.of()));
        if (ctx.activateNextPendingReplacement()) {
            ctx.enqueueEvent(GameEvent.builder()
                .eventType("ACTIVE_REPLACEMENT_REQUIRED")
                .gameId(ctx.getGameId())
                .payload(Map.of("playerId", ctx.getAwaitingReplacementPlayerId()))
                .build());
            return;
        }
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
