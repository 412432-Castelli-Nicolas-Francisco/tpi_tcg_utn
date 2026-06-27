package ar.edu.utn.frc.tup.piii.game.engine.state;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.game.engine.ActionType;
import ar.edu.utn.frc.tup.piii.game.engine.ActivePokemonEventFactory;
import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameActionResult;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.UseAbilityContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.AttackValidationContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.PlayItemContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.PlaySupporterContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.RetreatContext;
import ar.edu.utn.frc.tup.piii.shared.exception.GameActionBlockedException;
import ar.edu.utn.frc.tup.piii.shared.exception.InvalidActionException;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyProfile;
import ar.edu.utn.frc.tup.piii.game.engine.model.AbilityDef;
import ar.edu.utn.frc.tup.piii.game.engine.model.CardMapper;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.StatusCondition;
import ar.edu.utn.frc.tup.piii.game.engine.pipeline.AttackPipeline;
import ar.edu.utn.frc.tup.piii.game.engine.service.EnergyRequirementValidator;
import ar.edu.utn.frc.tup.piii.game.engine.service.KnockOutResolver;
import ar.edu.utn.frc.tup.piii.game.engine.service.StatusEffectManager;
import ar.edu.utn.frc.tup.piii.game.engine.service.VictoryConditionChecker;
import ar.edu.utn.frc.tup.piii.shared.util.SecureRandomizer;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;

public class MainPhaseState extends AbstractEmptyState {

    private static final int MAX_BENCH_SIZE = 5;

    private final CardMapper cardMapper;
    private final CardHandlerRegistry handlerRegistry;
    private final StatusEffectManager statusEffectManager;
    private final AttackPipeline attackPipeline;
    private final EnergyRequirementValidator energyRequirementValidator;

    public MainPhaseState() {
        this(new CardMapper(), new CardHandlerRegistry(List.of()));
    }

    public MainPhaseState(CardMapper cardMapper, CardHandlerRegistry handlerRegistry) {
        this(cardMapper, handlerRegistry, new StatusEffectManager(new SecureRandomizer(), handlerRegistry));
    }

    public MainPhaseState(
        CardMapper cardMapper,
        CardHandlerRegistry handlerRegistry,
        StatusEffectManager statusEffectManager
    ) {
        this(cardMapper, handlerRegistry, statusEffectManager, new AttackPipeline(handlerRegistry, null, null));
    }

    public MainPhaseState(
        CardMapper cardMapper,
        CardHandlerRegistry handlerRegistry,
        StatusEffectManager statusEffectManager,
        AttackPipeline attackPipeline
    ) {
        this.cardMapper = Objects.requireNonNull(cardMapper);
        this.handlerRegistry = Objects.requireNonNull(handlerRegistry);
        this.statusEffectManager = Objects.requireNonNull(statusEffectManager);
        this.attackPipeline = Objects.requireNonNull(attackPipeline);
        this.energyRequirementValidator = new EnergyRequirementValidator();
    }

    @Override
    public String getName() {
        return "MAIN_PHASE";
    }

    @Override
    public void handleAction(GameContext ctx, GameAction action) {
        if (ctx.getCurrentTurnPlayerId() == null) {
            ctx.setLastResult(GameActionResult.failure("Action is not supported in " + getName()));
            return;
        }
        if (!ctx.getCurrentTurnPlayerId().equals(action.playerId())) {
            ctx.setLastResult(GameActionResult.failure("Not your turn"));
            return;
        }
        if (ctx.isAwaitingReplacement()) {
            handleReplaceActiveAfterCassius(ctx, action);
            return;
        }
        try {
            switch (action.type()) {
                case PLAY_BASIC_POKEMON -> handlePlayBasicPokemon(ctx, action);
                case EVOLVE_POKEMON -> handleEvolvePokemon(ctx, action);
                case ATTACH_ENERGY -> handleAttachEnergy(ctx, action);
                case PLAY_ITEM -> handlePlayItem(ctx, action);
                case PLAY_SUPPORTER -> handlePlaySupporter(ctx, action);
                case PLAY_STADIUM -> handlePlayStadium(ctx, action);
                case PLAY_TOOL -> handlePlayTool(ctx, action);
                case RETREAT -> handleRetreat(ctx, action);
                case USE_ABILITY -> handleUseAbility(ctx, action);
                case DECLARE_ATTACK -> handleDeclareAttack(ctx, action);
                case END_TURN -> handleEndTurn(ctx, action);
                default -> ctx.setLastResult(GameActionResult.failure(
                    "Action not supported in MAIN_PHASE: " + action.type()));
            }
        } catch (GameActionBlockedException e) {
            ctx.setLastResult(GameActionResult.failure(e.getMessage()));
        }
    }

    private void handlePlayBasicPokemon(GameContext ctx, GameAction action) {
        PlayerBoard pb = ctx.getPlayerBoard(action.playerId());
        String cardId = action.cardId();

        if (!pb.getHand().contains(cardId)) {
            fail(ctx, "Card not in hand: " + cardId);
            return;
        }
        if (pb.getBench().size() >= MAX_BENCH_SIZE) {
            fail(ctx, "Bench is full");
            return;
        }
        Card card = ctx.getCardLookup().get(cardId);
        if (card == null) {
            fail(ctx, "Card not found in lookup: " + cardId);
            return;
        }
        if (!isBasicPokemon(card)) {
            fail(ctx, "Card is not a Basic Pokemon: " + cardId);
            return;
        }

        pb.getHand().remove(cardId);
        InPlayPokemon inPlay = cardMapper.toInPlay(card);
        inPlay.setTurnsInPlay(0);
        pb.getBench().add(inPlay);

        ctx.enqueueEvent(GameEvent.builder()
            .eventType("POKEMON_PLAYED")
            .gameId(ctx.getGameId())
            .payload(Map.of("playerId", action.playerId(), "cardId", cardId,
                "pokemonName", inPlay.getName(), "zone", "BENCH"))
            .build());

        ctx.setLastResult(GameActionResult.success(List.of()));
    }

    private void handleEvolvePokemon(GameContext ctx, GameAction action) {
        PlayerBoard pb = ctx.getPlayerBoard(action.playerId());
        String cardId = action.cardId();
        String targetId = action.targetPokemonId();

        if (!pb.getHand().contains(cardId)) {
            fail(ctx, "Card not in hand: " + cardId);
            return;
        }
        Card evolutionCard = ctx.getCardLookup().get(cardId);
        if (evolutionCard == null) {
            fail(ctx, "Card not found in lookup: " + cardId);
            return;
        }
        if (!isEvolutionPokemon(evolutionCard)) {
            fail(ctx, "Card is not an evolution Pokemon: " + cardId);
            return;
        }

        InPlayPokemon target = findPokemonByInstanceId(pb, targetId);
        if (target == null) {
            fail(ctx, "Target Pokemon not in play: " + targetId);
            return;
        }
        boolean activeEvolution = pb.getActive() != null
            && pb.getActive().getInstanceId().equals(target.getInstanceId());
        if (target.getTurnsInPlay() < 1) {
            fail(ctx, "Pokemon must be in play for at least 1 turn before evolving");
            return;
        }
        if (target.isEvolvedThisTurn()) {
            fail(ctx, "Pokemon already evolved this turn");
            return;
        }
        String evolvesFrom = evolutionCard.getEvolvesFrom();
        if (evolvesFrom == null || !evolvesFrom.equalsIgnoreCase(target.getName())) {
            fail(ctx, "Cannot evolve " + target.getName() + " with " + evolutionCard.getName());
            return;
        }
        if (hasSubtype(evolutionCard, "MEGA") && !target.isEx()) {
            fail(ctx, "Mega Evolution can only be placed on a Pokemon-EX");
            return;
        }

        pb.getHand().remove(cardId);

        InPlayPokemon evolved = cardMapper.toInPlay(evolutionCard);
        evolved.setInstanceId(target.getInstanceId());
        evolved.setTurnsInPlay(target.getTurnsInPlay());
        evolved.setAttachedEnergies(new ArrayList<>(target.getAttachedEnergies()));
        evolved.setAttachedTool(target.getAttachedTool());
        evolved.setDamage(target.getDamage());
        evolved.setCurrentHp(Math.max(0, evolved.getMaxHp() - target.getDamage()));
        evolved.setEvolvedThisTurn(true);
        evolved.getStatusConditions().clear();

        boolean statusRemoved = !target.getStatusConditions().isEmpty();

        replaceInPlay(pb, target, evolved);

        pb.getDiscardPile().add(target.getCardId());

        ctx.enqueueEvent(GameEvent.builder()
            .eventType("POKEMON_EVOLVED")
            .gameId(ctx.getGameId())
            .payload(Map.of("playerId", action.playerId(), "fromCardId", target.getCardId(),
                "toCardId", cardId, "pokemonName", evolved.getName()))
            .build());

        if (statusRemoved) {
            ctx.enqueueEvent(GameEvent.builder()
                .eventType("STATUS_REMOVED")
                .gameId(ctx.getGameId())
                .payload(Map.of("playerId", action.playerId(), "pokemonName", evolved.getName(),
                    "reason", "EVOLUTION"))
                .build());
        }
        if (activeEvolution) {
            ctx.enqueueEvent(ActivePokemonEventFactory.entered(
                ctx.getGameId(), action.playerId(), evolved, ActivePokemonEventFactory.SOURCE_EVOLUTION_ACTIVE));
        }

        ctx.setLastResult(GameActionResult.success(List.of()));

        if (evolved.isMega()) {
            ctx.transitionTo(new EndPhaseState(statusEffectManager, handlerRegistry));
        }
    }

    private void handleAttachEnergy(GameContext ctx, GameAction action) {
        if (ctx.isEnergyAttachedThisTurn()) {
            fail(ctx, "Already attached energy this turn");
            return;
        }
        PlayerBoard pb = ctx.getPlayerBoard(action.playerId());
        String cardId = action.cardId();

        if (!pb.getHand().contains(cardId)) {
            fail(ctx, "Card not in hand: " + cardId);
            return;
        }
        Card energyCard = ctx.getCardLookup().get(cardId);
        if (energyCard == null) {
            fail(ctx, "Card not found in lookup: " + cardId);
            return;
        }
        if (!"Energy".equalsIgnoreCase(energyCard.getSupertype())) {
            fail(ctx, "Card is not an Energy card: " + cardId);
            return;
        }

        EnergyProfile profile = ctx.getEnergyProfileLookup().get(cardId);
        if (profile == null) {
            fail(ctx, "No energy profile found for card: " + cardId);
            return;
        }

        String targetId = action.targetPokemonId();
        InPlayPokemon target = findPokemonByInstanceId(pb, targetId);
        if (target == null) {
            target = findPokemonByInstanceIdOrActive(pb, targetId);
        }
        if (target == null) {
            fail(ctx, "Target Pokemon not in play: " + targetId);
            return;
        }

        pb.getHand().remove(cardId);
        target.getAttachedEnergies().add(cardId);
        ctx.setEnergyAttachedThisTurn(true);

        // Rainbow Energy deals 10 damage to the Pokemon it is attached to
        if (profile.onAttachDamage() > 0) {
            target.applyDamage(profile.onAttachDamage());
        }

        ctx.enqueueEvent(GameEvent.builder()
            .eventType("ENERGY_ATTACHED")
            .gameId(ctx.getGameId())
            .payload(Map.of("playerId", action.playerId(), "cardId", cardId,
                "targetInstanceId", target.getInstanceId()))
            .build());

        ctx.setLastResult(GameActionResult.success(List.of()));
    }

    private void handlePlayItem(GameContext ctx, GameAction action) {
        PlayerBoard pb = ctx.getPlayerBoard(action.playerId());
        String cardId = action.cardId();

        if (!pb.getHand().contains(cardId)) {
            fail(ctx, "Card not in hand: " + cardId);
            return;
        }
        Card card = ctx.getCardLookup().get(cardId);
        if (card == null) {
            fail(ctx, "Card not found in lookup: " + cardId);
            return;
        }
        if (!isItem(card)) {
            fail(ctx, "Card is not an Item: " + cardId);
            return;
        }

        Playability playability = canPlayItem(pb, card, action);
        if (!playability.playable()) {
            fail(ctx, playability.reason());
            return;
        }

        PlayItemContext itemCtx = new PlayItemContext(pb, card);
        List<CardHandler> handlers = handlerRegistry.getActiveHandlersOrdered(ctx.getBoard(), action.playerId());
        for (CardHandler h : handlers) {
            h.onBeforePlayItem(itemCtx, ctx);
        }

        pb.getHand().remove(cardId);
        // Keep this event ahead of every event produced by the card effect.
        // The FE event sequencer blocks on the Trainer reveal before it
        // dispatches the following effect events (with its own safety timeout).
        enqueueTrainerPlayed(ctx, action.playerId(), cardId, "ITEM");
        applyItemEffect(ctx, pb, card, action);
        pb.getDiscardPile().add(cardId);

        ctx.setLastResult(GameActionResult.success(List.of()));
    }

    private void handlePlaySupporter(GameContext ctx, GameAction action) {
        if (ctx.isSupporterPlayedThisTurn()) {
            fail(ctx, "Already played a Supporter this turn");
            return;
        }
        PlayerBoard pb = ctx.getPlayerBoard(action.playerId());
        String cardId = action.cardId();

        if (!pb.getHand().contains(cardId)) {
            fail(ctx, "Card not in hand: " + cardId);
            return;
        }
        Card card = ctx.getCardLookup().get(cardId);
        if (card == null) {
            fail(ctx, "Card not found in lookup: " + cardId);
            return;
        }
        if (!isSupporter(card)) {
            fail(ctx, "Card is not a Supporter: " + cardId);
            return;
        }

        PlaySupporterContext suppCtx = new PlaySupporterContext(pb, card);
        List<CardHandler> handlers = handlerRegistry.getActiveHandlersOrdered(ctx.getBoard(), action.playerId());
        for (CardHandler h : handlers) {
            h.onBeforePlaySupporter(suppCtx, ctx);
        }

        pb.getHand().remove(cardId);
        enqueueTrainerPlayed(ctx, action.playerId(), cardId, "SUPPORTER");
        applySupporterEffect(ctx, pb, card, action);
        pb.getDiscardPile().add(cardId);
        ctx.setSupporterPlayedThisTurn(true);

        ctx.setLastResult(GameActionResult.success(List.of()));
    }

    private void enqueueTrainerPlayed(GameContext ctx, Long playerId, String cardId, String trainerType) {
        ctx.enqueueEvent(GameEvent.builder()
            .eventType("TRAINER_PLAYED")
            .gameId(ctx.getGameId())
            .payload(Map.of("playerId", playerId, "cardId", cardId,
                "trainerType", trainerType))
            .build());
    }

    private void handlePlayStadium(GameContext ctx, GameAction action) {
        PlayerBoard pb = ctx.getPlayerBoard(action.playerId());
        String cardId = action.cardId();

        if (!pb.getHand().contains(cardId)) {
            fail(ctx, "Card not in hand: " + cardId);
            return;
        }
        Card card = ctx.getCardLookup().get(cardId);
        if (card == null) {
            fail(ctx, "Card not found in lookup: " + cardId);
            return;
        }
        if (!isStadium(card)) {
            fail(ctx, "Card is not a Stadium: " + cardId);
            return;
        }
        if (cardId.equals(ctx.getBoard().getActiveStadiumCardId())) {
            fail(ctx, "Stadium already in play: " + card.getName());
            return;
        }
        String currentStadiumCardId = ctx.getBoard().getActiveStadiumCardId();
        if (currentStadiumCardId != null) {
            Long currentOwnerId = ctx.getBoard().getActiveStadiumOwnerId();
            if (currentOwnerId != null) {
                PlayerBoard prevOwnerBoard = safeGetBoard(ctx, currentOwnerId);
                if (prevOwnerBoard != null) {
                    prevOwnerBoard.getDiscardPile().add(currentStadiumCardId);
                }
            }
        }

        pb.getHand().remove(cardId);
        ctx.getBoard().setActiveStadiumCardId(cardId);
        ctx.getBoard().setActiveStadiumOwnerId(action.playerId());

        ctx.enqueueEvent(GameEvent.builder()
            .eventType("TRAINER_PLAYED")
            .gameId(ctx.getGameId())
            .payload(Map.of("playerId", action.playerId(), "cardId", cardId,
                "trainerType", "STADIUM"))
            .build());

        ctx.setLastResult(GameActionResult.success(List.of()));
    }

    private void handlePlayTool(GameContext ctx, GameAction action) {
        PlayerBoard pb = ctx.getPlayerBoard(action.playerId());
        String cardId = action.cardId();
        String targetId = action.targetPokemonId();

        if (!pb.getHand().contains(cardId)) {
            fail(ctx, "Card not in hand: " + cardId);
            return;
        }
        Card card = ctx.getCardLookup().get(cardId);
        if (card == null) {
            fail(ctx, "Card not found in lookup: " + cardId);
            return;
        }
        if (!isTool(card)) {
            fail(ctx, "Card is not a Pokemon Tool: " + cardId);
            return;
        }

        InPlayPokemon target = findPokemonByInstanceId(pb, targetId);
        if (target == null) {
            fail(ctx, "Target Pokemon not in play: " + targetId);
            return;
        }
        if (target.getAttachedTool() != null) {
            fail(ctx, "Pokemon already has a Tool attached");
            return;
        }

        pb.getHand().remove(cardId);
        target.setAttachedTool(cardId);

        ctx.enqueueEvent(GameEvent.builder()
            .eventType("TRAINER_PLAYED")
            .gameId(ctx.getGameId())
            .payload(Map.of("playerId", action.playerId(), "cardId", cardId,
                "trainerType", "TOOL", "targetInstanceId", target.getInstanceId()))
            .build());

        ctx.setLastResult(GameActionResult.success(List.of()));
    }

    private void handleRetreat(GameContext ctx, GameAction action) {
        if (ctx.isRetreatedThisTurn()) {
            fail(ctx, "Already retreated this turn");
            return;
        }
        PlayerBoard pb = ctx.getPlayerBoard(action.playerId());
        InPlayPokemon active = pb.getActive();
        if (active == null) {
            fail(ctx, "No active Pokemon");
            return;
        }
        if (active.getStatusConditions().contains(StatusCondition.ASLEEP)) {
            fail(ctx, "Active Pokemon is Asleep and cannot retreat");
            return;
        }
        if (active.getStatusConditions().contains(StatusCondition.PARALYZED)) {
            fail(ctx, "Active Pokemon is Paralyzed and cannot retreat");
            return;
        }

        String replacementId = action.targetPokemonId();
        InPlayPokemon replacement = findBenchPokemonByInstanceId(pb, replacementId);
        if (replacement == null) {
            fail(ctx, "Replacement Pokemon not on bench: " + replacementId);
            return;
        }

        RetreatContext retreatCtx = new RetreatContext(pb, active, replacementId);
        List<CardHandler> handlers = handlerRegistry.getActiveHandlersOrdered(ctx.getBoard(), action.playerId());
        for (CardHandler h : handlers) {
            h.onBeforeRetreat(retreatCtx, ctx);
        }

        int retreatCost = retreatCtx.getRetreatCostOverride() != null
            ? retreatCtx.getRetreatCostOverride()
            : active.getRetreatCost();
        List<String> energies = active.getAttachedEnergies();
        List<String> colorlessCost = new ArrayList<>();
        for (int i = 0; i < retreatCost; i++) {
            colorlessCost.add(EnergyRequirementValidator.COLORLESS);
        }
        if (!energyRequirementValidator.canAfford(colorlessCost, energies, ctx.getEnergyProfileLookup())) {
            fail(ctx, "Insufficient energy to retreat (cost=" + retreatCost + ")");
            return;
        }

        @SuppressWarnings("unchecked")
        List<Integer> energyIndices = action.extra() != null
            ? (List<Integer>) action.extra().get("energyIndices")
            : null;

        if (retreatCost == 0) {
            // No energy to pay — skip discard entirely
        } else if (energyIndices != null && !energyIndices.isEmpty()) {
            if (!energyRequirementValidator.validateEnergyIndices(energyIndices, retreatCost, energies, ctx.getEnergyProfileLookup())) {
                fail(ctx, "Selected energies do not cover retreat cost");
                return;
            }
            List<Integer> sorted = new ArrayList<>(energyIndices);
            Collections.sort(sorted, Collections.reverseOrder());
            for (int idx : sorted) {
                pb.getDiscardPile().add(energies.remove((int) idx));
            }
        } else {
            int paidUnits = 0;
            while (paidUnits < retreatCost && !energies.isEmpty()) {
                String removed = energies.remove(energies.size() - 1);
                paidUnits += energyRequirementValidator.providedUnits(removed, ctx.getEnergyProfileLookup());
                pb.getDiscardPile().add(removed);
            }
        }

        pb.getBench().remove(replacement);
        pb.setActive(replacement);
        pb.getBench().add(active);
        active.getStatusConditions().clear();
        ctx.enqueueEvent(ActivePokemonEventFactory.entered(
            ctx.getGameId(), action.playerId(), replacement, ActivePokemonEventFactory.SOURCE_RETREAT));

        ctx.setRetreatedThisTurn(true);

        ctx.enqueueEvent(GameEvent.builder()
            .eventType("RETREAT")
            .gameId(ctx.getGameId())
            .payload(Map.of("playerId", action.playerId(),
                "retreatedInstanceId", active.getInstanceId(),
                "newActiveInstanceId", replacement.getInstanceId()))
            .build());

        ctx.setLastResult(GameActionResult.success(List.of()));
    }

    private void handleUseAbility(GameContext ctx, GameAction action) {
        PlayerBoard pb = ctx.getPlayerBoard(action.playerId());
        String abilityName = action.attackName() != null ? action.attackName() : "";

        InPlayPokemon targetPokemon = findPokemonByInstanceIdOrActive(pb, action.targetPokemonId());

        AbilityDef ability = targetPokemon.getAbilities().stream()
            .filter(a -> a.getName().equals(abilityName))
            .findFirst()
            .orElseThrow(() -> new InvalidActionException("Unknown ability: " + abilityName));

        if (!ability.isActivated()) {
            throw new InvalidActionException("Passive abilities cannot be activated manually");
        }
        if (ability.isOncePerTurn() && targetPokemon.getAbilitiesUsedThisTurn().contains(abilityName)) {
            throw new InvalidActionException("Ability already used this turn: " + abilityName);
        }
        targetPokemon.getAbilitiesUsedThisTurn().add(abilityName);

        Map<String, Object> extra = action.extra() != null ? action.extra() : Map.of();
        UseAbilityContext abilityCtx = new UseAbilityContext(abilityName, targetPokemon, extra);
        List<CardHandler> handlers = handlerRegistry.getActiveHandlersOrdered(ctx.getBoard(), action.playerId());
        for (CardHandler h : handlers) {
            h.onBeforeUseAbility(abilityCtx, ctx);
        }

        checkAbilityKnockOuts(ctx);

        ctx.enqueueEvent(GameEvent.builder()
            .eventType("ABILITY_USED")
            .gameId(ctx.getGameId())
            .payload(Map.of("playerId", action.playerId(), "abilityName", abilityName))
            .build());

        ctx.setLastResult(GameActionResult.success(List.of()));
    }

    private void handleDeclareAttack(GameContext ctx, GameAction action) {
        if (ctx.isFirstTurnAttackBlocked()) {
            fail(ctx, "Cannot attack on the first turn");
            return;
        }
        PlayerBoard pb = ctx.getPlayerBoard(action.playerId());
        String attackName = action.attackName() != null ? action.attackName() : "";

        AttackValidationContext attackCtx = new AttackValidationContext(pb, attackName);
        List<CardHandler> handlers = handlerRegistry.getActiveHandlersOrdered(ctx.getBoard(), action.playerId());
        for (CardHandler h : handlers) {
            h.onBeforeAttackDeclared(attackCtx, ctx);
        }

        // Prefer the engine-wired pipeline (real AttackEffectRepository) over the local default
        // (NoOp repo). Without this, secondary attack effects — Poison/Burn/Sleep/Paralyze/Confuse,
        // direct-counter damage, energy discards — are silently dropped because findByCardId returns [].
        AttackPipeline pipeline = ctx.getAttackPipeline() != null ? ctx.getAttackPipeline() : attackPipeline;
        ctx.transitionTo(new AttackPhaseState(action, pipeline, handlerRegistry, statusEffectManager));
        if (ctx.getLastResult() == null) {
            ctx.setLastResult(GameActionResult.success(List.of()));
        }
    }

    private void handleEndTurn(GameContext ctx, GameAction action) {
        ctx.setLastResult(GameActionResult.success(List.of()));
        ctx.transitionTo(new EndPhaseState(statusEffectManager, handlerRegistry));
    }

    private record Playability(boolean playable, String reason) {
        static Playability ok() { return new Playability(true, null); }
        static Playability no(String reason) { return new Playability(false, reason); }
    }

    private Playability canPlayItem(PlayerBoard pb, Card card, GameAction action) {
        String name = card.getName();
        if (name == null) return Playability.ok();
        if (name.equalsIgnoreCase("Potion")) return canPlayPotion(pb, action);
        if (name.equalsIgnoreCase("Super Potion")) return canPlaySuperPotion(pb, action);
        return Playability.ok();
    }

    private Playability canPlayPotion(PlayerBoard pb, GameAction action) {
        String targetId = action.targetPokemonId();
        if (targetId != null) {
            InPlayPokemon target = findPokemonByInstanceId(pb, targetId);
            if (target == null) return Playability.no("Invalid target for Potion");
            if (target.getDamage() <= 0) return Playability.no("NO_EFFECT:Target Pokémon has no damage to heal");
            return Playability.ok();
        }
        boolean anyDamaged = streamMyPokemon(pb).anyMatch(p -> p.getDamage() > 0);
        if (!anyDamaged) return Playability.no("NO_EFFECT:No damaged Pokémon to heal");
        return Playability.ok();
    }

    private Playability canPlaySuperPotion(PlayerBoard pb, GameAction action) {
        String targetId = action.targetPokemonId();
        if (targetId != null) {
            InPlayPokemon target = findPokemonByInstanceId(pb, targetId);
            if (target == null) return Playability.no("Invalid target for Super Potion");
            if (target.getDamage() <= 0) return Playability.no("NO_EFFECT:Target Pokémon has no damage to heal");
            if (target.getAttachedEnergies().isEmpty())
                return Playability.no("NO_EFFECT:Target Pokémon has no Energy to discard");
            return Playability.ok();
        }
        boolean anyValid = streamMyPokemon(pb)
            .anyMatch(p -> p.getDamage() > 0 && !p.getAttachedEnergies().isEmpty());
        if (!anyValid) return Playability.no("NO_EFFECT:No damaged Pokémon with Energy attached");
        return Playability.ok();
    }

    private java.util.stream.Stream<InPlayPokemon> streamMyPokemon(PlayerBoard pb) {
        java.util.stream.Stream<InPlayPokemon> active = pb.getActive() != null
            ? java.util.stream.Stream.of(pb.getActive())
            : java.util.stream.Stream.empty();
        return java.util.stream.Stream.concat(active, pb.getBench().stream());
    }

    private void applyItemEffect(GameContext ctx, PlayerBoard pb, Card card, GameAction action) {
        String name = card.getName();
        if (name == null) return;
        if (name.equalsIgnoreCase("Potion")) {
            if (action.targetPokemonId() == null) {
                fail(ctx, "MISSING_PROMPT:targetInstanceId");
                return;
            }
            applyPotion(pb, action.targetPokemonId(), 30);
        } else if (name.equalsIgnoreCase("Super Potion")) {
            if (action.targetPokemonId() == null) {
                fail(ctx, "MISSING_PROMPT:targetInstanceId");
                return;
            }
            applySuperPotion(ctx, pb, action.targetPokemonId(), action);
        } else if (name.equalsIgnoreCase("Switch")) {
            if (action.targetPokemonId() == null) {
                fail(ctx, "MISSING_PROMPT:targetInstanceId");
                return;
            }
            applySwitch(ctx, pb, action.targetPokemonId());
        } else if (name.equalsIgnoreCase("Evosoda")) {
            List<String> ids = getSelectedCardIds(action);
            if (ids == null) {
                fail(ctx, "MISSING_PROMPT:selectedCardIds");
                return;
            }
            applyEvosoda(ctx, pb, ids);
        } else if (name.equalsIgnoreCase("Great Ball")) {
            List<String> ids = getSelectedCardIds(action);
            if (ids == null) {
                fail(ctx, "MISSING_PROMPT:selectedCardIds");
                return;
            }
            applyGreatBall(ctx, pb, ids);
        } else if (name.equalsIgnoreCase("Professor's Letter")) {
            List<String> ids = getSelectedCardIds(action);
            if (ids == null) {
                fail(ctx, "MISSING_PROMPT:selectedCardIds");
                return;
            }
            applyProfessorsLetter(ctx, pb, ids);
        } else if (name.equalsIgnoreCase("Max Revive")) {
            List<String> ids = getSelectedCardIds(action);
            if (ids == null || ids.isEmpty()) {
                fail(ctx, "MISSING_PROMPT:selectedCardIds");
                return;
            }
            applyMaxRevive(ctx, pb, ids.get(0), action.playerId());
        } else if (name.equalsIgnoreCase("Red Card")) {
            applyRedCard(ctx, action.playerId());
        } else if (name.equalsIgnoreCase("Roller Skates")) {
            applyRollerSkates(ctx, pb, action.playerId());
        }
    }

    @SuppressWarnings("unchecked")
    private List<String> getSelectedCardIds(GameAction action) {
        if (action.extra() == null) return null;
        Object raw = action.extra().get("selectedCardIds");
        if (!(raw instanceof List)) return null;
        return new ArrayList<>((List<String>) raw);
    }

    private void applyEvosoda(GameContext ctx, PlayerBoard pb, List<String> selectedIds) {
        if (selectedIds.isEmpty()) {
            // Player chose to skip — just shuffle and return.
            java.util.Collections.shuffle(pb.getDeck());
            return;
        }
        String cardId = selectedIds.get(0);
        Card card = ctx.getCardLookup().get(cardId);
        if (card == null || !isEvolutionPokemon(card)) return;
        if (!pb.getDeck().remove(cardId)) return;
        pb.getHand().add(cardId);
        java.util.Collections.shuffle(pb.getDeck());
        emitCardSearched(ctx, pb, cardId, "DECK", card.getName());
    }

    private void applyGreatBall(GameContext ctx, PlayerBoard pb, List<String> selectedIds) {
        int peek = Math.min(7, pb.getDeck().size());
        if (peek == 0) return;
        List<String> top7 = new ArrayList<>(pb.getDeck().subList(0, peek));
        pb.getDeck().subList(0, peek).clear();

        String chosenId = selectedIds.isEmpty() ? null : selectedIds.get(0);
        if (chosenId != null && top7.contains(chosenId)) {
            Card chosen = ctx.getCardLookup().get(chosenId);
            if (chosen != null && isPokemon(chosen)) {
                pb.getHand().add(chosenId);
                top7.remove(chosenId);
                emitCardSearched(ctx, pb, chosenId, "DECK", chosen.getName());
            } else {
                // Invalid selection (not a Pokemon) — return everything.
                chosenId = null;
            }
        }
        // Everything else goes back to deck and shuffled.
        pb.getDeck().addAll(top7);
        java.util.Collections.shuffle(pb.getDeck());
    }

    private void applyProfessorsLetter(GameContext ctx, PlayerBoard pb, List<String> selectedIds) {
        int taken = 0;
        for (String cardId : selectedIds) {
            if (taken >= 2) break;
            Card c = ctx.getCardLookup().get(cardId);
            if (c == null || !isBasicEnergy(c)) continue;
            if (!pb.getDeck().remove(cardId)) continue;
            pb.getHand().add(cardId);
            taken++;
        }
        java.util.Collections.shuffle(pb.getDeck());
        if (taken > 0) {
            ctx.enqueueEvent(GameEvent.builder()
                .eventType("CARDS_DRAWN")
                .gameId(ctx.getGameId())
                .payload(Map.of("playerId", pb.getUserId(), "count", taken, "source", "PROFESSORS_LETTER"))
                .privateEvent(true)
                .privateTargetUserId(pb.getUserId())
                .build());
        }
    }

    private void applyMaxRevive(GameContext ctx, PlayerBoard pb, String cardId, Long playerId) {
        if (pb.getBench().size() >= 5) return;
        Card card = ctx.getCardLookup().get(cardId);
        if (card == null || !isPokemon(card)) return;
        if (!pb.getDiscardPile().remove(cardId)) return;
        InPlayPokemon revived = cardMapper.toInPlay(card);
        revived.setTurnsInPlay(0);
        pb.getBench().add(revived);
        ctx.enqueueEvent(GameEvent.builder()
            .eventType("POKEMON_PLAYED")
            .gameId(ctx.getGameId())
            .payload(Map.of(
                "playerId", playerId,
                "cardId", cardId,
                "pokemonName", revived.getName() != null ? revived.getName() : "",
                "zone", "BENCH",
                "source", "MAX_REVIVE"
            ))
            .build());
    }

    private void applyTeamFlareGrunt(GameContext ctx, Long playerId) {
        PlayerBoard opponent = ctx.getOpponentBoard(playerId);
        InPlayPokemon active = opponent.getActive();
        if (active == null || active.getAttachedEnergies().isEmpty()) return;
        String discarded = active.getAttachedEnergies().remove(active.getAttachedEnergies().size() - 1);
        opponent.getDiscardPile().add(discarded);
    }

    private void applyRollerSkates(GameContext ctx, PlayerBoard pb, Long playerId) {
        ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult flip = ctx.getRandomizer() != null
            ? ctx.getRandomizer().flipCoin()
            : ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult.HEADS;
        java.util.HashMap<String, Object> payload = new java.util.HashMap<>();
        payload.put("context", "ITEM");
        payload.put("reason", "ROLLER_SKATES");
        payload.put("playerId", playerId);
        payload.put("result", flip.name());
        ctx.enqueueEvent(GameEvent.builder()
            .eventType("COIN_FLIP")
            .gameId(ctx.getGameId())
            .payload(payload)
            .build());
        if (flip == ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult.HEADS) {
            drawCards(pb, 3);
        }
    }

    private void applyCassius(GameContext ctx, PlayerBoard pb, String targetInstanceId) {
        InPlayPokemon target = findPokemonByInstanceId(pb, targetInstanceId);
        if (target == null) return;

        List<String> toShuffle = new ArrayList<>();
        toShuffle.add(target.getCardId());
        toShuffle.addAll(target.getAttachedEnergies());
        if (target.getAttachedTool() != null) {
            toShuffle.add(target.getAttachedTool());
        }

        boolean wasActive = pb.getActive() != null
            && pb.getActive().getInstanceId().equals(targetInstanceId);

        if (wasActive) {
            pb.setActive(null);
        } else {
            pb.getBench().removeIf(p -> p.getInstanceId().equals(targetInstanceId));
        }

        pb.getDeck().addAll(toShuffle);
        java.util.Collections.shuffle(pb.getDeck());

        if (wasActive) {
            if (pb.getBench().isEmpty()) {
                new VictoryConditionChecker().checkNoPokemon(ctx, pb.getUserId());
            } else {
                ctx.setAwaitingReplacement(true);
                ctx.setAwaitingReplacementPlayerId(pb.getUserId());
                ctx.enqueueEvent(GameEvent.builder()
                    .eventType("ACTIVE_REPLACEMENT_REQUIRED")
                    .gameId(ctx.getGameId())
                    .payload(Map.of("playerId", pb.getUserId()))
                    .build());
            }
        }
    }

    private void handleReplaceActiveAfterCassius(GameContext ctx, GameAction action) {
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
            fail(ctx, "Replacement Pokemon not on bench: " + action.targetPokemonId());
            return;
        }

        board.getBench().remove(replacement);
        board.setActive(replacement);
        ctx.setAwaitingReplacement(false);
        ctx.setAwaitingReplacementPlayerId(null);
        ctx.enqueueEvent(ActivePokemonEventFactory.entered(
            ctx.getGameId(), action.playerId(), replacement, ActivePokemonEventFactory.SOURCE_REPLACEMENT));

        ctx.enqueueEvent(GameEvent.builder()
            .eventType("ACTIVE_REPLACED")
            .gameId(ctx.getGameId())
            .payload(Map.of(
                "playerId", action.playerId(),
                "newActiveInstanceId", replacement.getInstanceId()
            ))
            .build());

        ctx.setLastResult(GameActionResult.success(List.of()));
    }

    private void applyRedCard(GameContext ctx, Long playerId) {
        PlayerBoard opponent = ctx.getOpponentBoard(playerId);
        opponent.getDeck().addAll(opponent.getHand());
        opponent.getHand().clear();
        java.util.Collections.shuffle(opponent.getDeck());
        drawCards(opponent, 4);
        ctx.enqueueEvent(GameEvent.builder()
            .eventType("CARDS_DRAWN")
            .gameId(ctx.getGameId())
            .payload(Map.of("playerId", opponent.getUserId(), "count", 4, "source", "RED_CARD"))
            .privateEvent(true)
            .privateTargetUserId(opponent.getUserId())
            .build());
    }

    private boolean isBasicEnergy(Card card) {
        if (!"Energy".equalsIgnoreCase(card.getSupertype())) return false;
        if (card.getSubtypes() == null) return true; // assume basic if no subtype
        return card.getSubtypes().stream().anyMatch(s -> "Basic".equalsIgnoreCase(s));
    }

    private void emitCardSearched(GameContext ctx, PlayerBoard pb, String cardId, String source, String cardName) {
        ctx.enqueueEvent(GameEvent.builder()
            .eventType("CARD_SEARCHED")
            .gameId(ctx.getGameId())
            .payload(Map.of(
                "playerId", pb.getUserId(),
                "cardId", cardId,
                "cardName", cardName != null ? cardName : "",
                "source", source
            ))
            .privateEvent(true)
            .privateTargetUserId(pb.getUserId())
            .build());
    }

    @SuppressWarnings("unchecked")
    private void applySuperPotion(GameContext ctx, PlayerBoard pb, String targetId, GameAction action) {
        InPlayPokemon target = findPokemonByInstanceId(pb, targetId);
        if (target == null) return;
        if (target.getAttachedEnergies().isEmpty()) {
            fail(ctx, "No Energy attached to discard for Super Potion");
            return;
        }
        List<Integer> energyIndices = action.extra() != null
            ? (List<Integer>) action.extra().get("energyIndices")
            : null;
        String discarded;
        if (energyIndices != null && !energyIndices.isEmpty()) {
            int idx = energyIndices.get(0);
            if (idx < 0 || idx >= target.getAttachedEnergies().size()) {
                fail(ctx, "Invalid energy index for Super Potion");
                return;
            }
            discarded = target.getAttachedEnergies().remove(idx);
        } else {
            discarded = target.getAttachedEnergies().remove(target.getAttachedEnergies().size() - 1);
        }
        pb.getDiscardPile().add(discarded);
        int healed = Math.min(target.getDamage(), 60);
        target.setDamage(target.getDamage() - healed);
        target.setCurrentHp(Math.min(target.getMaxHp(), target.getCurrentHp() + healed));
    }

    private void applyPotion(PlayerBoard pb, String targetId, int healAmount) {
        InPlayPokemon target = findPokemonByInstanceId(pb, targetId);
        if (target == null) return;
        int healed = Math.min(target.getDamage(), healAmount);
        target.setDamage(target.getDamage() - healed);
        target.setCurrentHp(Math.min(target.getMaxHp(), target.getCurrentHp() + healed));
    }

    private void applySwitch(GameContext ctx, PlayerBoard pb, String replacementId) {
        InPlayPokemon replacement = findBenchPokemonByInstanceId(pb, replacementId);
        if (replacement == null || pb.getActive() == null) return;
        InPlayPokemon old = pb.getActive();
        pb.getBench().remove(replacement);
        pb.setActive(replacement);
        pb.getBench().add(old);
        old.getStatusConditions().clear();
        ctx.enqueueEvent(ActivePokemonEventFactory.entered(
            ctx.getGameId(), pb.getUserId(), replacement, ActivePokemonEventFactory.SOURCE_SWITCH));
        ctx.enqueueEvent(GameEvent.builder()
            .eventType("STATUS_REMOVED")
            .gameId(ctx.getGameId())
            .payload(Map.of("pokemonName", old.getName(), "reason", "SWITCH"))
            .build());
    }

    private void applySupporterEffect(GameContext ctx, PlayerBoard pb, Card card, GameAction action) {
        String name = card.getName();
        if (name == null) return;
        if (name.equalsIgnoreCase("Professor Sycamore") || name.equalsIgnoreCase("Professor Juniper")) {
            applyProfessorSycamore(ctx, pb, action.playerId());
        } else if (name.equalsIgnoreCase("Shauna")) {
            applyShauna(ctx, pb, action.playerId());
        } else if (name.equalsIgnoreCase("Cassius")) {
            if (action.targetPokemonId() == null) {
                fail(ctx, "MISSING_PROMPT:targetInstanceId");
                return;
            }
            applyCassius(ctx, pb, action.targetPokemonId());
        } else if (name.equalsIgnoreCase("Team Flare Grunt")) {
            applyTeamFlareGrunt(ctx, action.playerId());
        }
    }

    private void applyProfessorSycamore(GameContext ctx, PlayerBoard pb, Long playerId) {
        List<String> discarded = new ArrayList<>(pb.getHand());
        pb.getDiscardPile().addAll(discarded);
        pb.getHand().clear();
        drawCards(pb, 7);
    }

    private void applyShauna(GameContext ctx, PlayerBoard pb, Long playerId) {
        pb.getDeck().addAll(pb.getHand());
        pb.getHand().clear();
        java.util.Collections.shuffle(pb.getDeck());
        drawCards(pb, 5);
    }

    private void drawCards(PlayerBoard pb, int count) {
        int drawn = Math.min(count, pb.getDeck().size());
        for (int i = 0; i < drawn; i++) {
            pb.getHand().add(pb.getDeck().remove(0));
        }
    }

    private InPlayPokemon findPokemonByInstanceId(PlayerBoard pb, String instanceId) {
        if (instanceId == null) return null;
        if (pb.getActive() != null && instanceId.equals(pb.getActive().getInstanceId())) {
            return pb.getActive();
        }
        return pb.getBench().stream()
            .filter(p -> instanceId.equals(p.getInstanceId()))
            .findFirst().orElse(null);
    }

    private InPlayPokemon findPokemonByInstanceIdOrActive(PlayerBoard pb, String instanceId) {
        if (instanceId == null && pb.getActive() != null) return pb.getActive();
        return findPokemonByInstanceId(pb, instanceId);
    }

    private InPlayPokemon findBenchPokemonByInstanceId(PlayerBoard pb, String instanceId) {
        if (instanceId == null) return null;
        return pb.getBench().stream()
            .filter(p -> instanceId.equals(p.getInstanceId()))
            .findFirst().orElse(null);
    }

    private void replaceInPlay(PlayerBoard pb, InPlayPokemon old, InPlayPokemon evolved) {
        if (pb.getActive() != null && pb.getActive().getInstanceId().equals(old.getInstanceId())) {
            pb.setActive(evolved);
        } else {
            int idx = -1;
            for (int i = 0; i < pb.getBench().size(); i++) {
                if (pb.getBench().get(i).getInstanceId().equals(old.getInstanceId())) {
                    idx = i;
                    break;
                }
            }
            if (idx >= 0) {
                pb.getBench().set(idx, evolved);
            }
        }
    }

    private boolean isBasicPokemon(Card card) {
        return isPokemon(card)
            && hasSubtype(card, "Basic")
            && !hasSubtype(card, "Restored")
            && (card.getEvolvesFrom() == null || card.getEvolvesFrom().isBlank());
    }

    private boolean isEvolutionPokemon(Card card) {
        return isPokemon(card) && !hasSubtype(card, "Basic");
    }

    private boolean isPokemon(Card card) {
        String st = card.getSupertype();
        return "Pokémon".equalsIgnoreCase(st) || "Pokemon".equalsIgnoreCase(st);
    }

    private boolean isItem(Card card) {
        return isTrainer(card) && hasSubtype(card, "Item");
    }

    private boolean isSupporter(Card card) {
        return isTrainer(card) && hasSubtype(card, "Supporter");
    }

    private boolean isStadium(Card card) {
        return isTrainer(card) && hasSubtype(card, "Stadium");
    }

    private boolean isTool(Card card) {
        return isTrainer(card) && hasSubtype(card, "Pokemon Tool");
    }

    private boolean isTrainer(Card card) {
        return "Trainer".equalsIgnoreCase(card.getSupertype());
    }

    private boolean hasSubtype(Card card, String subtype) {
        return card.getSubtypes() != null
            && card.getSubtypes().stream()
                .anyMatch(value -> normalizeCardLabel(subtype).equals(normalizeCardLabel(value)));
    }

    private String normalizeCardLabel(String value) {
        if (value == null) {
            return "";
        }
        return Normalizer.normalize(value, Normalizer.Form.NFD)
            .replaceAll("\\p{M}", "")
            .toLowerCase(Locale.ROOT);
    }

    private PlayerBoard safeGetBoard(GameContext ctx, Long playerId) {
        try {
            return ctx.getPlayerBoard(playerId);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private void checkAbilityKnockOuts(GameContext ctx) {
        if (ctx.isFinished() || ctx.getBoard() == null) {
            return;
        }
        KnockOutResolver koResolver = new KnockOutResolver(new VictoryConditionChecker(), handlerRegistry);
        List<PlayerBoard> boards = List.of(
            ctx.getBoard().getPlayer1Board(),
            ctx.getBoard().getPlayer2Board()
        );
        for (PlayerBoard board : boards) {
            if (ctx.isFinished()) break;
            if (board.getActive() != null && board.getActive().getCurrentHp() <= 0) {
                koResolver.resolveIfKnockedOut(ctx, board.getActive(), null);
            }
            for (InPlayPokemon bench : new ArrayList<>(board.getBench())) {
                if (ctx.isFinished()) break;
                if (bench.getCurrentHp() <= 0) {
                    koResolver.resolveIfKnockedOut(ctx, bench, null);
                }
            }
        }
    }

    private void fail(GameContext ctx, String message) {
        ctx.setLastResult(GameActionResult.failure(message));
    }
}
