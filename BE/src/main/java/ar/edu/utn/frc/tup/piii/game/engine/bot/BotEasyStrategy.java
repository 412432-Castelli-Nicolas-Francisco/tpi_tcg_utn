package ar.edu.utn.frc.tup.piii.game.engine.bot;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.game.engine.ActionType;
import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandler;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.cards.context.AttackValidationContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PendingEnergyMove;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.StatusCondition;
import ar.edu.utn.frc.tup.piii.game.engine.service.EnergyRequirementValidator;
import ar.edu.utn.frc.tup.piii.shared.exception.GameActionBlockedException;

import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.random.RandomGenerator;

public class BotEasyStrategy implements BotStrategy {

    private static final int MAX_BENCH_SIZE = 5;

    private final RandomGenerator random;
    private final EnergyRequirementValidator energyRequirementValidator;
    private final CardHandlerRegistry cardHandlerRegistry;

    public BotEasyStrategy() {
        this(new SecureRandom(), new EnergyRequirementValidator(), new CardHandlerRegistry(List.of()));
    }

    public BotEasyStrategy(RandomGenerator random) {
        this(random, new EnergyRequirementValidator(), new CardHandlerRegistry(List.of()));
    }

    public BotEasyStrategy(
        RandomGenerator random,
        EnergyRequirementValidator energyRequirementValidator,
        CardHandlerRegistry cardHandlerRegistry
    ) {
        this.random = Objects.requireNonNull(random);
        this.energyRequirementValidator = Objects.requireNonNull(energyRequirementValidator);
        this.cardHandlerRegistry = Objects.requireNonNull(cardHandlerRegistry);
    }

    @Override
    public List<GameAction> getAvailableActions(GameContext context) {
        if (context == null || context.getBoard() == null) {
            return List.of();
        }
        if (context.isAwaitingBenchSelection()) {
            return benchSelectionActions(context);
        }
        if (context.isAwaitingAttachSelection()) {
            return attachSelectionActions(context);
        }
        if (context.isAwaitingEnergyMoveSelection()) {
            return energyMoveSelectionActions(context);
        }
        if (context.isAwaitingSwitchSelection()) {
            return switchSelectionActions(context);
        }
        if (context.isAwaitingDeckSearchSelection()) {
            return deckSearchSelectionActions(context);
        }
        if (context.isAwaitingReplacement()) {
            return replacementActions(context);
        }
        if (context.isAwaitingPrize()) {
            return prizeActions(context);
        }

        Long playerId = context.getCurrentTurnPlayerId();
        PlayerBoard board = safeBoard(context, playerId);
        if (board == null) {
            return List.of();
        }

        List<GameAction> actions = new ArrayList<>();
        actions.addAll(playBasicActions(context, board, playerId));
        actions.addAll(trainerActions(context, board, playerId));
        actions.addAll(attachEnergyActions(context, board, playerId));
        actions.addAll(attackActions(context, board, playerId));
        actions.add(endTurn(playerId));
        return actions;
    }

    /**
     * EASY and MEDIUM do not play Trainer cards. HARD overrides this with the full
     * trainer-playing heuristic. Keeping this as a no-op here lets the shared
     * getAvailableActions() pipeline route trainer logic through difficulty-specific code.
     */
    protected List<GameAction> trainerActions(GameContext context, PlayerBoard board, Long playerId) {
        return List.of();
    }

    @Override
    public GameAction chooseAction(GameContext context) {
        List<GameAction> actions = getAvailableActions(context);
        if (actions.isEmpty()) {
            Long playerId = context == null ? null : context.getCurrentTurnPlayerId();
            return endTurn(playerId);
        }
        return actions.get(random.nextInt(actions.size()));
    }

    private List<GameAction> benchSelectionActions(GameContext context) {
        Long playerId = context.getAwaitingBenchSelectionPlayerId();
        if (playerId == null || context.getPendingBenchDamage() == null) {
            return List.of();
        }
        int count = context.getPendingBenchDamage().getCount();
        PlayerBoard opponentBoard = context.getOpponentBoard(playerId);
        if (opponentBoard == null || opponentBoard.getBench() == null) {
            return List.of();
        }
        List<String> picks = opponentBoard.getBench().stream()
            .filter(p -> p != null && p.getCurrentHp() > 0)
            .sorted(java.util.Comparator.comparingInt(ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon::getCurrentHp))
            .limit(count)
            .map(ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon::getInstanceId)
            .toList();
        return List.of(new GameAction(
            ActionType.SELECT_BENCH_TARGETS, playerId, null, null, null,
            java.util.Map.of("selectedInstanceIds", picks)
        ));
    }

    private List<GameAction> attachSelectionActions(GameContext context) {
        Long playerId = context.getAwaitingAttachSelectionPlayerId();
        if (playerId == null || context.getPendingDiscardEnergyAttach() == null) {
            return List.of();
        }
        int count = context.getPendingDiscardEnergyAttach().getCount();
        PlayerBoard board = context.getPlayerBoard(playerId);
        if (board == null || board.getBench() == null || board.getBench().isEmpty()) {
            return List.of();
        }
        List<InPlayPokemon> sorted = board.getBench().stream()
            .sorted(java.util.Comparator.comparingInt(InPlayPokemon::getCurrentHp))
            .toList();
        List<String> picks = new java.util.ArrayList<>(count);
        for (int i = 0; i < count; i++) {
            picks.add(sorted.get(i % sorted.size()).getInstanceId());
        }
        return List.of(new GameAction(
            ActionType.SELECT_ATTACH_TARGETS, playerId, null, null, null,
            java.util.Map.of("selectedInstanceIds", picks)
        ));
    }

    private List<GameAction> switchSelectionActions(GameContext context) {
        Long playerId = context.getAwaitingSwitchPlayerId();
        if (playerId == null) {
            return List.of();
        }
        PlayerBoard board = safeBoard(context, playerId);
        if (board == null || board.getBench() == null) {
            return List.of();
        }
        InPlayPokemon pick = board.getBench().stream()
            .filter(p -> p != null && p.getCurrentHp() > 0)
            .max(java.util.Comparator.comparingInt(InPlayPokemon::getCurrentHp))
            .orElse(null);
        if (pick == null) {
            return List.of();
        }
        return List.of(new GameAction(
            ActionType.SELECT_SWITCH_TARGET,
            playerId,
            null,
            pick.getInstanceId(),
            null,
            java.util.Map.of("targetInstanceId", pick.getInstanceId())
        ));
    }

    // Pheromotion-style deck search: the strategy already filtered the deck,
    // so picking the first eligible card is always legal. Deterministic so we
    // never stall on this pause.
    private List<GameAction> deckSearchSelectionActions(GameContext context) {
        Long playerId = context.getAwaitingDeckSearchPlayerId();
        var pending = context.getPendingDeckSearch();
        if (playerId == null || pending == null) {
            return List.of();
        }
        String pick = pending.getEligibleCardIds().isEmpty()
            ? "" : pending.getEligibleCardIds().get(0);
        return List.of(new GameAction(
            ActionType.SELECT_DECK_SEARCH_TARGET, playerId, pick, null, null, null
        ));
    }

    private List<GameAction> energyMoveSelectionActions(GameContext context) {
        Long playerId = context.getAwaitingEnergyMovePlayerId();
        PendingEnergyMove pending = context.getPendingEnergyMove();
        PlayerBoard board = safeBoard(context, playerId);
        if (playerId == null || pending == null || board == null || board.getActive() == null
            || pending.getAvailableEnergyIndices().isEmpty()
            || pending.getAvailableTargetInstanceIds().isEmpty()) {
            return List.of();
        }
        int energyIndex = pending.getAvailableEnergyIndices().get(0);
        if (energyIndex < 0 || energyIndex >= board.getActive().getAttachedEnergies().size()) {
            return List.of();
        }
        String energyCardId = board.getActive().getAttachedEnergies().get(energyIndex);
        String targetId = pending.getAvailableTargetInstanceIds().get(0);
        return List.of(new GameAction(
            ActionType.SELECT_ENERGY_MOVE, playerId, null, targetId, null,
            Map.of(
                "energyIndex", energyIndex,
                "energyCardId", energyCardId,
                "targetPokemonId", targetId
            )
        ));
    }

    private List<GameAction> prizeActions(GameContext context) {
        Long playerId = context.getAwaitingPrizePlayerId();
        if (playerId == null) {
            return List.of();
        }
        return List.of(new GameAction(ActionType.TAKE_PRIZE, playerId, null, null, null, null));
    }

    private List<GameAction> replacementActions(GameContext context) {
        Long playerId = context.getAwaitingReplacementPlayerId();
        PlayerBoard board = safeBoard(context, playerId);
        if (board == null) {
            return List.of();
        }
        return board.getBench().stream()
            .filter(p -> p != null && p.getCurrentHp() > 0)
            .map(pokemon -> new GameAction(
                ActionType.REPLACE_ACTIVE_AFTER_KO,
                playerId,
                null,
                pokemon.getInstanceId(),
                null,
                null
            ))
            .toList();
    }

    private List<GameAction> playBasicActions(GameContext context, PlayerBoard board, Long playerId) {
        if (board.getBench().size() >= MAX_BENCH_SIZE) {
            return List.of();
        }
        return board.getHand().stream()
            .filter(cardId -> isBasicPokemon(context.getCardLookup().get(cardId)))
            .map(cardId -> new GameAction(ActionType.PLAY_BASIC_POKEMON, playerId, cardId, null, null, null))
            .toList();
    }

    private List<GameAction> attachEnergyActions(GameContext context, PlayerBoard board, Long playerId) {
        if (context.isEnergyAttachedThisTurn() || board.getActive() == null) {
            return List.of();
        }
        return board.getHand().stream()
            .filter(cardId -> isEnergy(context.getCardLookup().get(cardId)))
            .map(cardId -> new GameAction(
                ActionType.ATTACH_ENERGY,
                playerId,
                cardId,
                board.getActive().getInstanceId(),
                null,
                null
            ))
            .toList();
    }

    private List<GameAction> attackActions(GameContext context, PlayerBoard board, Long playerId) {
        InPlayPokemon attacker = board.getActive();
        PlayerBoard opponentBoard = context.getOpponentBoard(playerId);
        if (opponentBoard == null) return List.of();
        if (attacker == null
            || opponentBoard.getActive() == null
            || context.isFirstTurnAttackBlocked()
            || attacker.getStatusConditions().contains(StatusCondition.ASLEEP)
            || attacker.getStatusConditions().contains(StatusCondition.PARALYZED)) {
            return List.of();
        }

        return attacker.getAttacks().stream()
            .filter(attack -> canPayAttack(context, attacker, attack))
            .filter(attack -> isAttackAllowedByHandlers(context, board, playerId, attack))
            .map(attack -> new GameAction(ActionType.DECLARE_ATTACK, playerId, null, null, attack.getName(), null))
            .toList();
    }

    private boolean canPayAttack(GameContext context, InPlayPokemon attacker, AttackDefinition attack) {
        return energyRequirementValidator.canAfford(
            attack.getCost(),
            attacker.getAttachedEnergies(),
            context.getEnergyProfileLookup()
        );
    }

    private boolean isAttackAllowedByHandlers(
        GameContext context,
        PlayerBoard board,
        Long playerId,
        AttackDefinition attack
    ) {
        AttackValidationContext attackContext = new AttackValidationContext(board, attack.getName());
        try {
            for (CardHandler handler : cardHandlerRegistry.getActiveHandlersOrdered(context.getBoard(), playerId)) {
                handler.onBeforeAttackDeclared(attackContext, context);
            }
            return true;
        } catch (GameActionBlockedException e) {
            return false;
        }
    }

    private PlayerBoard safeBoard(GameContext context, Long playerId) {
        if (playerId == null) {
            return null;
        }
        try {
            return context.getPlayerBoard(playerId);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private boolean isBasicPokemon(Card card) {
        return card != null
            && isPokemon(card)
            && hasSubtype(card, "Basic")
            && !hasSubtype(card, "Restored")
            && (card.getEvolvesFrom() == null || card.getEvolvesFrom().isBlank());
    }

    private boolean isPokemon(Card card) {
        if (card.getSupertype() == null) return false;
        String s = card.getSupertype();
        return "Pokémon".equalsIgnoreCase(s) || "Pokemon".equalsIgnoreCase(s);
    }

    private boolean isEnergy(Card card) {
        return card != null && "Energy".equalsIgnoreCase(card.getSupertype());
    }

    private boolean hasSubtype(Card card, String subtype) {
        return card.getSubtypes() != null
            && card.getSubtypes().stream().anyMatch(value -> subtype.equalsIgnoreCase(value));
    }

    private GameAction endTurn(Long playerId) {
        return new GameAction(ActionType.END_TURN, playerId, null, null, null, Map.of());
    }
}
