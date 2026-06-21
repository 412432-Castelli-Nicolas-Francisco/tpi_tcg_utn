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
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyProfile;
import ar.edu.utn.frc.tup.piii.game.engine.service.EnergyRequirementValidator;
import ar.edu.utn.frc.tup.piii.shared.exception.GameActionBlockedException;

import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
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

    protected EnergyRequirementValidator getEnergyRequirementValidator() {
        return energyRequirementValidator;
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

    @Override
    public GameAction chooseAction(GameContext context) {
        List<GameAction> actions = getAvailableActions(context);
        if (actions.isEmpty()) {
            Long playerId = context == null ? null : context.getCurrentTurnPlayerId();
            return endTurn(playerId);
        }
        return actions.get(random.nextInt(actions.size()));
    }

    /**
     * MEDIUM does not play Trainer cards. HARD overrides this with the full
     * trainer-playing heuristic.
     */
    protected List<GameAction> trainerActions(GameContext context, PlayerBoard board, Long playerId) {
        return List.of();
    }

    // Same as EASY: target lowest HP bench Pokémon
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

    // Pheromotion-style deck search: pick the first eligible Pokémon. The
    // strategy already filtered the deck to matching type/supertype, so any
    // choice is legal — taking [0] is deterministic and avoids stalling.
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
        String targetId = pending.getAvailableTargetInstanceIds().stream()
            .map(id -> board.getBench().stream()
                .filter(pokemon -> Objects.equals(pokemon.getInstanceId(), id))
                .findFirst()
                .orElse(null))
            .filter(Objects::nonNull)
            .max(Comparator.comparingInt(InPlayPokemon::getCurrentHp))
            .map(InPlayPokemon::getInstanceId)
            .orElse(pending.getAvailableTargetInstanceIds().get(0));
        String energyCardId = board.getActive().getAttachedEnergies().get(energyIndex);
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
     *   1. The active does not yet have max(attack.getCost().size()) energies attached.
     *   2. There is a hand energy that, once attached, strictly reduces the unmet-cost count
     *      for at least one of the active's attacks (i.e. it actually progresses payment of
     *      a real attack, not just "intersects the type union"). When several candidates apply
     *      we pick the one with the largest progress; ties resolve by hand order.
     * If no progressing energy is in hand, nothing is attached.
     *
     * <p>This deck-agnostic rule prevents wasting attachments — e.g. attaching Darkness onto a
     * Pawniard whose costs are Metal/Colorless: a single Darkness fills the Colorless slot
     * (progress = 1) but a second Darkness no longer reduces the Metal shortfall, so the bot
     * stops attaching instead of stacking dead energies.
     */
    protected List<GameAction> attachEnergyActions(GameContext context, PlayerBoard board, Long playerId) {
        if (context.isEnergyAttachedThisTurn()) {
            return List.of();
        }
        InPlayPokemon active = board.getActive();
        if (active == null || active.getAttacks().isEmpty()) {
            return List.of();
        }
        if (isAtAttachCap(active)) {
            return List.of();
        }

        String cardId = pickProgressingEnergy(context, board, active);
        if (cardId == null) {
            return List.of();
        }
        return List.of(new GameAction(
            ActionType.ATTACH_ENERGY, playerId, cardId, active.getInstanceId(), null, null
        ));
    }

    /**
     * True when the Pokémon already has enough energies attached to cover its costliest attack;
     * any further attachment to this Pokémon would be wasted.
     */
    protected boolean isAtAttachCap(InPlayPokemon pokemon) {
        int cap = pokemon.getAttacks().stream()
            .mapToInt(attack -> attack.getCost().size())
            .max()
            .orElse(0);
        return cap == 0 || pokemon.getAttachedEnergies().size() >= cap;
    }

    /**
     * Picks the hand energy that, when attached to {@code target}, produces the largest
     * reduction in unmet-cost count across the target's attacks. Returns null if no hand
     * energy progresses any attack — meaning every candidate would be a wasted attachment.
     *
     * <p>Single source of truth: shortfall is computed by
     * {@link EnergyRequirementValidator#unmetCostCount}, so adding a new energy card type
     * or a new attack cost works automatically without bot-side rules.
     */
    protected String pickProgressingEnergy(GameContext context, PlayerBoard board, InPlayPokemon target) {
        Map<String, EnergyProfile> profiles = context.getEnergyProfileLookup();
        if (profiles == null) {
            return null;
        }
        String best = null;
        int bestGain = 0;
        for (String cardId : board.getHand()) {
            Card card = context.getCardLookup().get(cardId);
            if (card == null || !"Energy".equalsIgnoreCase(card.getSupertype())) {
                continue;
            }
            if (!profiles.containsKey(cardId)) {
                continue;
            }
            int gain = progressGain(context, target, cardId);
            if (gain > bestGain) {
                bestGain = gain;
                best = cardId;
            }
        }
        return best;
    }

    /**
     * Sum of per-attack progress (unmet-cost reductions) for attaching {@code candidateCardId}
     * onto {@code target}. Summing rather than maxing handles the common case where one energy
     * type contributes to several attacks at once — e.g. a Metal energy on a Pokémon with two
     * Metal-cost attacks scores 2, a Darkness that only fills one Colorless slot scores 1.
     * Returns 0 when the candidate would not progress any attack (so the bot skips it).
     */
    protected int progressGain(GameContext context, InPlayPokemon target, String candidateCardId) {
        Map<String, EnergyProfile> profiles = context.getEnergyProfileLookup();
        List<String> simulated = new ArrayList<>(target.getAttachedEnergies());
        simulated.add(candidateCardId);
        int total = 0;
        for (AttackDefinition attack : target.getAttacks()) {
            int before = energyRequirementValidator.unmetCostCount(
                attack.getCost(), target.getAttachedEnergies(), profiles);
            int after = energyRequirementValidator.unmetCostCount(
                attack.getCost(), simulated, profiles);
            total += Math.max(0, before - after);
        }
        return total;
    }

    /**
     * MEDIUM: prioritize any attack that KOs the opponent's active Pokémon;
     * otherwise pick the attack with the highest base damage.
     * Returns a single action (not a list of all options) so BotTurnService always executes
     * the chosen attack without an additional random pick.
     */
    private List<GameAction> attackActions(GameContext context, PlayerBoard board, Long playerId) {
        InPlayPokemon attacker = board.getActive();
        PlayerBoard opponentBoard = context.getOpponentBoard(playerId);
        if (opponentBoard == null) return List.of();
        InPlayPokemon defender = opponentBoard.getActive();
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
