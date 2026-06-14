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
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.StatusCondition;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyProfile;
import ar.edu.utn.frc.tup.piii.game.engine.service.EnergyRequirementValidator;
import ar.edu.utn.frc.tup.piii.shared.exception.GameActionBlockedException;

import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.Map;
import java.util.Objects;
import java.util.random.RandomGenerator;

public class BotMediumStrategy implements BotStrategy {

    private static final int MAX_BENCH_SIZE = 5;

    private final RandomGenerator random;
    private final EnergyRequirementValidator energyRequirementValidator;
    private final CardHandlerRegistry cardHandlerRegistry;

    public BotMediumStrategy() {
        this(new SecureRandom(), new EnergyRequirementValidator(), new CardHandlerRegistry(List.of()));
    }

    public BotMediumStrategy(RandomGenerator random) {
        this(random, new EnergyRequirementValidator(), new CardHandlerRegistry(List.of()));
    }

    public BotMediumStrategy(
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
        if (context.isAwaitingSwitchSelection()) {
            return switchSelectionActions(context);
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
        actions.addAll(attachEnergyActions(context, board, playerId));
        actions.addAll(attackActions(context, board, playerId));
        actions.add(endTurn(playerId));
        return actions;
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

    // Same as EASY: target lowest HP bench Pokémon
    private List<GameAction> benchSelectionActions(GameContext context) {
        Long playerId = context.getAwaitingBenchSelectionPlayerId();
        if (playerId == null || context.getPendingBenchDamage() == null) {
            return List.of();
        }
        int count = context.getPendingBenchDamage().getCount();
        List<String> picks = context.getOpponentBoard(playerId).getBench().stream()
            .sorted(Comparator.comparingInt(InPlayPokemon::getCurrentHp))
            .limit(count)
            .map(InPlayPokemon::getInstanceId)
            .toList();
        return List.of(new GameAction(
            ActionType.SELECT_BENCH_TARGETS, playerId, null, null, null,
            Map.of("selectedInstanceIds", picks)
        ));
    }

    // Same as EASY: distribute to lowest HP bench Pokémon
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
            .sorted(Comparator.comparingInt(InPlayPokemon::getCurrentHp))
            .toList();
        List<String> picks = new ArrayList<>(count);
        for (int i = 0; i < count; i++) {
            picks.add(sorted.get(i % sorted.size()).getInstanceId());
        }
        return List.of(new GameAction(
            ActionType.SELECT_ATTACH_TARGETS, playerId, null, null, null,
            Map.of("selectedInstanceIds", picks)
        ));
    }

    // Same as EASY: switch to highest HP bench Pokémon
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
            .max(Comparator.comparingInt(InPlayPokemon::getCurrentHp))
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
            Map.of("targetInstanceId", pick.getInstanceId())
        ));
    }

    private List<GameAction> prizeActions(GameContext context) {
        Long playerId = context.getAwaitingPrizePlayerId();
        if (playerId == null) {
            return List.of();
        }
        return List.of(new GameAction(ActionType.TAKE_PRIZE, playerId, null, null, null, null));
    }

    // MEDIUM: replace with highest HP bench Pokémon instead of random
    private List<GameAction> replacementActions(GameContext context) {
        Long playerId = context.getAwaitingReplacementPlayerId();
        PlayerBoard board = safeBoard(context, playerId);
        if (board == null) {
            return List.of();
        }
        return board.getBench().stream()
            .filter(p -> p != null && p.getCurrentHp() > 0)
            .max(Comparator.comparingInt(InPlayPokemon::getCurrentHp))
            .map(pokemon -> List.of(new GameAction(
                ActionType.REPLACE_ACTIVE_AFTER_KO, playerId, null, pokemon.getInstanceId(), null, null
            )))
            .orElse(List.of());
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

    /**
     * MEDIUM: attach energy to the active Pokémon only if:
     *   1. The energy type matches what the active's attacks require (Colorless included so
     *      DCE is eligible for Colorless-cost slots; Rainbow is always eligible).
     *   2. The active does not yet have max(attack.getCost().size()) energies attached.
     * If no matching energy is in hand, nothing is attached.
     */
    private List<GameAction> attachEnergyActions(GameContext context, PlayerBoard board, Long playerId) {
        if (context.isEnergyAttachedThisTurn()) {
            return List.of();
        }
        InPlayPokemon active = board.getActive();
        if (active == null || active.getAttacks().isEmpty()) {
            return List.of();
        }

        // Cap: max number of energy cards needed across all attacks
        int cap = active.getAttacks().stream()
            .mapToInt(attack -> attack.getCost().size())
            .max()
            .orElse(0);

        if (cap == 0 || active.getAttachedEnergies().size() >= cap) {
            return List.of();
        }

        // Needed types: union of ALL cost types across all attacks (Colorless included)
        Set<String> neededTypes = active.getAttacks().stream()
            .flatMap(attack -> attack.getCost().stream())
            .map(type -> type.toLowerCase(Locale.ROOT))
            .collect(Collectors.toSet());

        // Find the first energy card in hand that matches
        String matchingCardId = board.getHand().stream()
            .filter(cardId -> isMatchingEnergy(context, cardId, neededTypes))
            .findFirst()
            .orElse(null);

        if (matchingCardId == null) {
            return List.of();
        }
        return List.of(new GameAction(
            ActionType.ATTACH_ENERGY, playerId, matchingCardId, active.getInstanceId(), null, null
        ));
    }

    private boolean isMatchingEnergy(GameContext context, String cardId, Set<String> neededTypes) {
        Card card = context.getCardLookup().get(cardId);
        if (card == null || !"Energy".equalsIgnoreCase(card.getSupertype())) {
            return false;
        }
        EnergyProfile profile = context.getEnergyProfileLookup().get(cardId);
        if (profile == null) {
            return false;
        }
        if (profile.providesAny()) {
            return true; // Rainbow — always matches any cost
        }
        return profile.provides().stream()
            .anyMatch(type -> neededTypes.contains(type.toLowerCase(Locale.ROOT)));
    }

    /**
     * MEDIUM: prioritize any attack that KOs the opponent's active Pokémon;
     * otherwise pick the attack with the highest base damage.
     * Returns a single action (not a list of all options) so BotTurnService always executes
     * the chosen attack without an additional random pick.
     */
    private List<GameAction> attackActions(GameContext context, PlayerBoard board, Long playerId) {
        InPlayPokemon attacker = board.getActive();
        InPlayPokemon defender = context.getOpponentBoard(playerId).getActive();
        if (attacker == null
            || defender == null
            || context.isFirstTurnAttackBlocked()
            || attacker.getStatusConditions().contains(StatusCondition.ASLEEP)
            || attacker.getStatusConditions().contains(StatusCondition.PARALYZED)) {
            return List.of();
        }

        List<AttackDefinition> affordable = attacker.getAttacks().stream()
            .filter(attack -> canPayAttack(context, attacker, attack))
            .filter(attack -> isAttackAllowedByHandlers(context, board, playerId, attack))
            .toList();

        if (affordable.isEmpty()) {
            return List.of();
        }

        // KO priority: finish the opponent if any attack can do it
        AttackDefinition best = affordable.stream()
            .filter(attack -> attack.getBaseDamage() >= defender.getCurrentHp())
            .max(Comparator.comparingInt(AttackDefinition::getBaseDamage))
            .orElse(null);

        if (best == null) {
            best = affordable.stream()
                .max(Comparator.comparingInt(AttackDefinition::getBaseDamage))
                .orElse(affordable.get(0));
        }

        return List.of(new GameAction(ActionType.DECLARE_ATTACK, playerId, null, null, best.getName(), null));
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
