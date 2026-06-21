package ar.edu.utn.frc.tup.piii.game.engine.bot;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.game.engine.ActionType;
import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyProfile;
import ar.edu.utn.frc.tup.piii.game.engine.service.EnergyRequirementValidator;

import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;

/**
 * Chooses among already-generated HARD actions. It never creates a new action,
 * so card legality and the existing energy/trainer heuristics remain the source
 * of truth.
 */
public class HardTacticalPlanner {

    private static final int SELECTION_SCORE = 20_000;
    private static final int WINNING_SCORE = 15_000;
    private static final int KO_SCORE = 10_000;

    private final EnergyRequirementValidator energyValidator = new EnergyRequirementValidator();

    public GameAction choose(GameContext context, List<GameAction> actions) {
        if (actions == null || actions.isEmpty()) {
            return null;
        }
        return actions.stream()
            .max(Comparator
                .comparingInt((GameAction action) -> score(context, action, actions))
                .thenComparing(action -> action.cardId() == null ? "" : action.cardId()))
            .orElse(actions.get(0));
    }

    private int score(GameContext context, GameAction action, List<GameAction> actions) {
        if (action == null) {
            return Integer.MIN_VALUE;
        }
        return switch (action.type()) {
            case SELECT_BENCH_TARGETS, SELECT_ATTACH_TARGETS, SELECT_ENERGY_MOVE,
                 SELECT_SWITCH_TARGET, SELECT_DECK_SEARCH_TARGET, TAKE_PRIZE,
                 REPLACE_ACTIVE_AFTER_KO -> SELECTION_SCORE + selectionScore(action);
            case DECLARE_ATTACK -> attackScore(context, action);
            case PLAY_SUPPORTER -> supporterScore(context, action, actions);
            case PLAY_ITEM -> itemScore(context, action, actions);
            case PLAY_TOOL -> toolScore(context, action, actions);
            case PLAY_STADIUM -> stadiumScore(context, action);
            case ATTACH_ENERGY -> attachScore(context, action);
            case PLAY_BASIC_POKEMON -> basicScore(context, action);
            case END_TURN -> -1_000;
            default -> 0;
        };
    }

    private int selectionScore(GameAction action) {
        if (action.type() == ActionType.TAKE_PRIZE) return 500;
        if (action.type() == ActionType.REPLACE_ACTIVE_AFTER_KO) return 350;
        return 250;
    }

    private int attackScore(GameContext context, GameAction action) {
        PlayerBoard bot = ownBoard(context, action.playerId());
        PlayerBoard opponent = opponentBoard(context, action.playerId());
        if (bot == null || bot.getActive() == null || opponent == null || opponent.getActive() == null) {
            return 5_000;
        }

        int damage = estimateAttackDamage(context, bot.getActive(), opponent.getActive(), action.attackName());
        int score = 5_000 + damage * 20;
        if (damage >= opponent.getActive().getCurrentHp()) {
            score += KO_SCORE;
            score += isEx(opponent.getActive()) ? 1_500 : 700;
            if (opponent.getPrizes().size() <= (isEx(opponent.getActive()) ? 2 : 1)) {
                score += WINNING_SCORE;
            }
        }
        if ("Evil Ball".equalsIgnoreCase(action.attackName())) {
            score += 900;
        }
        if ("Y Cyclone".equalsIgnoreCase(action.attackName()) && hasUsefulBenchTarget(bot)) {
            score += 700;
        }
        if ("Oblivion Wing".equalsIgnoreCase(action.attackName()) && hasDarknessInDiscard(context, bot)) {
            score += 550;
        }
        return score;
    }

    private int supporterScore(GameContext context, GameAction action, List<GameAction> actions) {
        String name = cardName(context, action.cardId());
        if ("Team Flare Grunt".equalsIgnoreCase(name)) {
            PlayerBoard opponent = opponentBoard(context, action.playerId());
            int opponentActiveEnergy = opponent != null && opponent.getActive() != null
                ? energyUnits(context, opponent.getActive())
                : 0;
            return 8_200 + opponentActiveEnergy * 500;
        }
        if ("Professor Sycamore".equalsIgnoreCase(name)) {
            if (hasKoAttack(context, actions, action.playerId())) {
                return 1_000;
            }
            return 6_100 + handPressureScore(context, action.playerId());
        }
        if ("Shauna".equalsIgnoreCase(name)) {
            if (hasKoAttack(context, actions, action.playerId())) {
                return 900;
            }
            return 5_700 + handPressureScore(context, action.playerId());
        }
        return 5_000;
    }

    private int itemScore(GameContext context, GameAction action, List<GameAction> actions) {
        String name = cardName(context, action.cardId());
        if ("Professor's Letter".equalsIgnoreCase(name)) {
            return hasAttach(actions) ? 4_800 : 7_600;
        }
        if ("Great Ball".equalsIgnoreCase(name)) {
            return 7_200 + selectedCardThreatScore(context, action);
        }
        if ("Evosoda".equalsIgnoreCase(name)) {
            return 7_000 + selectedCardThreatScore(context, action);
        }
        if ("Red Card".equalsIgnoreCase(name)) {
            PlayerBoard opponent = opponentBoard(context, action.playerId());
            int handSize = opponent == null || opponent.getHand() == null ? 0 : opponent.getHand().size();
            return 6_400 + Math.max(0, handSize - 4) * 500;
        }
        if ("Super Potion".equalsIgnoreCase(name)) {
            return 6_200 + targetDamageScore(context, action);
        }
        if ("Max Revive".equalsIgnoreCase(name)) {
            return 5_900 + selectedCardThreatScore(context, action);
        }
        return 5_000;
    }

    private int toolScore(GameContext context, GameAction action, List<GameAction> actions) {
        String name = cardName(context, action.cardId());
        if ("Muscle Band".equalsIgnoreCase(name)) {
            return hasNearKoAttack(context, actions, action.playerId(), 20) ? 8_000 : 6_000;
        }
        if ("Hard Charm".equalsIgnoreCase(name)) {
            return 5_800 + targetHpScore(context, action);
        }
        return 5_000;
    }

    private int stadiumScore(GameContext context, GameAction action) {
        String name = cardName(context, action.cardId());
        if ("Shadow Circle".equalsIgnoreCase(name)) {
            return 5_700 + darknessEnergyInPlayScore(context, action.playerId());
        }
        return 5_000;
    }

    private int attachScore(GameContext context, GameAction action) {
        PlayerBoard bot = ownBoard(context, action.playerId());
        if (bot == null) {
            return 4_000;
        }
        InPlayPokemon target = findPokemon(bot, action.targetPokemonId());
        if (target == null) {
            return 4_000;
        }
        int score = 6_600 + progressGain(context, target, action.cardId()) * 700;
        if (bot.getActive() != null && Objects.equals(target.getInstanceId(), bot.getActive().getInstanceId())) {
            score += 500;
        }
        if (isYveltalEx(target)) {
            score += 350;
        }
        return score;
    }

    private int basicScore(GameContext context, GameAction action) {
        Card card = card(context, action.cardId());
        if (card == null) {
            return 4_500;
        }
        int score = 4_700;
        if ("Yveltal-EX".equalsIgnoreCase(card.getName())) score += 1_200;
        if ("Yveltal".equalsIgnoreCase(card.getName())) score += 900;
        if ("Zorua".equalsIgnoreCase(card.getName())) score += 700;
        if ("Sableye".equalsIgnoreCase(card.getName())) score += 200;
        score += parseHp(card) / 10;
        return score;
    }

    private int estimateAttackDamage(
        GameContext context,
        InPlayPokemon attacker,
        InPlayPokemon defender,
        String attackName
    ) {
        AttackDefinition attack = attacker.getAttacks().stream()
            .filter(candidate -> Objects.equals(candidate.getName(), attackName))
            .findFirst()
            .orElse(null);
        if (attack == null) {
            return 0;
        }
        int damage = attack.getBaseDamage();
        if ("Evil Ball".equalsIgnoreCase(attackName)) {
            damage += 20 * (energyUnits(context, attacker) + energyUnits(context, defender));
        }
        if ("Muscle Band".equalsIgnoreCase(attachedToolName(context, attacker))) {
            damage += 20;
        }
        return Math.max(0, damage);
    }

    private boolean hasKoAttack(GameContext context, List<GameAction> actions, Long playerId) {
        return bestAttackDamage(context, actions, playerId)
            .map(damage -> {
                PlayerBoard opponent = opponentBoard(context, playerId);
                return opponent != null && opponent.getActive() != null
                    && damage >= opponent.getActive().getCurrentHp();
            })
            .orElse(false);
    }

    private boolean hasNearKoAttack(GameContext context, List<GameAction> actions, Long playerId, int extraDamage) {
        return bestAttackDamage(context, actions, playerId)
            .map(damage -> {
                PlayerBoard opponent = opponentBoard(context, playerId);
                return opponent != null && opponent.getActive() != null
                    && damage + extraDamage >= opponent.getActive().getCurrentHp();
            })
            .orElse(false);
    }

    private Optional<Integer> bestAttackDamage(GameContext context, List<GameAction> actions, Long playerId) {
        PlayerBoard bot = ownBoard(context, playerId);
        PlayerBoard opponent = opponentBoard(context, playerId);
        if (bot == null || bot.getActive() == null || opponent == null || opponent.getActive() == null) {
            return Optional.empty();
        }
        return actions.stream()
            .filter(action -> action.type() == ActionType.DECLARE_ATTACK)
            .map(action -> estimateAttackDamage(context, bot.getActive(), opponent.getActive(), action.attackName()))
            .max(Integer::compareTo);
    }

    private int progressGain(GameContext context, InPlayPokemon target, String candidateCardId) {
        if (context == null || target == null || candidateCardId == null) {
            return 0;
        }
        Map<String, EnergyProfile> profiles = context.getEnergyProfileLookup();
        List<String> simulated = new java.util.ArrayList<>(target.getAttachedEnergies());
        simulated.add(candidateCardId);
        int total = 0;
        for (AttackDefinition attack : target.getAttacks()) {
            int before = energyValidator.unmetCostCount(
                attack.getCost(), target.getAttachedEnergies(), profiles);
            int after = energyValidator.unmetCostCount(
                attack.getCost(), simulated, profiles);
            total += Math.max(0, before - after);
        }
        return total;
    }

    private boolean hasAttach(List<GameAction> actions) {
        return actions.stream().anyMatch(action -> action.type() == ActionType.ATTACH_ENERGY);
    }

    private int handPressureScore(GameContext context, Long playerId) {
        PlayerBoard bot = ownBoard(context, playerId);
        int handSize = bot == null || bot.getHand() == null ? 0 : bot.getHand().size();
        return Math.max(0, 5 - handSize) * 250;
    }

    private int selectedCardThreatScore(GameContext context, GameAction action) {
        if (action.extra() == null) return 0;
        Object raw = action.extra().get("selectedCardIds");
        if (!(raw instanceof List<?> selected) || selected.isEmpty()) return 0;
        return selected.stream()
            .filter(String.class::isInstance)
            .map(String.class::cast)
            .map(context.getCardLookup()::get)
            .filter(Objects::nonNull)
            .mapToInt(card -> {
                if ("Yveltal-EX".equalsIgnoreCase(card.getName())) return 900;
                if ("Yveltal".equalsIgnoreCase(card.getName())) return 700;
                if ("Zoroark".equalsIgnoreCase(card.getName())) return 650;
                if ("Darkness Energy".equalsIgnoreCase(card.getName())) return 350;
                return parseHp(card) / 5;
            })
            .sum();
    }

    private int targetDamageScore(GameContext context, GameAction action) {
        PlayerBoard bot = ownBoard(context, action.playerId());
        InPlayPokemon target = bot == null ? null : findPokemon(bot, action.targetPokemonId());
        return target == null ? 0 : target.getDamage() * 10;
    }

    private int targetHpScore(GameContext context, GameAction action) {
        PlayerBoard bot = ownBoard(context, action.playerId());
        InPlayPokemon target = bot == null ? null : findPokemon(bot, action.targetPokemonId());
        return target == null ? 0 : target.getMaxHp() * 4;
    }

    private int darknessEnergyInPlayScore(GameContext context, Long playerId) {
        PlayerBoard bot = ownBoard(context, playerId);
        if (bot == null) return 0;
        return bot.getAllPokemonInPlay().stream()
            .mapToInt(pokemon -> (int) pokemon.getAttachedEnergies().stream()
                .filter(cardId -> "Darkness Energy".equalsIgnoreCase(cardName(context, cardId))
                    || energyProvides(context, cardId, "Darkness"))
                .count())
            .sum() * 250;
    }

    private boolean hasUsefulBenchTarget(PlayerBoard bot) {
        return bot != null && bot.getBench() != null && bot.getBench().stream()
            .anyMatch(pokemon -> pokemon != null && pokemon.getCurrentHp() > 0);
    }

    private boolean hasDarknessInDiscard(GameContext context, PlayerBoard bot) {
        return bot != null && bot.getDiscardPile() != null && bot.getDiscardPile().stream()
            .anyMatch(cardId -> "Darkness Energy".equalsIgnoreCase(cardName(context, cardId))
                || energyProvides(context, cardId, "Darkness"));
    }

    private int energyUnits(GameContext context, InPlayPokemon pokemon) {
        if (context == null || pokemon == null || pokemon.getAttachedEnergies() == null) {
            return 0;
        }
        return pokemon.getAttachedEnergies().stream()
            .mapToInt(cardId -> energyValidator.providedUnits(cardId, context.getEnergyProfileLookup()))
            .sum();
    }

    private boolean energyProvides(GameContext context, String cardId, String type) {
        if (context == null || cardId == null) return false;
        EnergyProfile profile = context.getEnergyProfileLookup().get(cardId);
        return profile != null && profile.provides() != null
            && profile.provides().stream().anyMatch(type::equalsIgnoreCase);
    }

    private PlayerBoard ownBoard(GameContext context, Long playerId) {
        if (context == null || playerId == null) return null;
        try {
            return context.getPlayerBoard(playerId);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private PlayerBoard opponentBoard(GameContext context, Long playerId) {
        if (context == null || playerId == null) return null;
        try {
            return context.getOpponentBoard(playerId);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private InPlayPokemon findPokemon(PlayerBoard board, String instanceId) {
        if (board == null || instanceId == null) return null;
        if (board.getActive() != null && instanceId.equals(board.getActive().getInstanceId())) {
            return board.getActive();
        }
        return board.getBench().stream()
            .filter(pokemon -> instanceId.equals(pokemon.getInstanceId()))
            .findFirst()
            .orElse(null);
    }

    private String cardName(GameContext context, String cardId) {
        Card card = card(context, cardId);
        return card == null || card.getName() == null ? "" : card.getName();
    }

    private String attachedToolName(GameContext context, InPlayPokemon pokemon) {
        return pokemon == null ? "" : cardName(context, pokemon.getAttachedTool());
    }

    private Card card(GameContext context, String cardId) {
        return context == null || cardId == null ? null : context.getCardLookup().get(cardId);
    }

    private boolean isYveltalEx(InPlayPokemon pokemon) {
        return pokemon != null && "Yveltal-EX".equalsIgnoreCase(pokemon.getName());
    }

    private boolean isEx(InPlayPokemon pokemon) {
        return pokemon != null && (pokemon.isEx()
            || pokemon.getName() != null && pokemon.getName().toLowerCase(Locale.ROOT).contains("-ex"));
    }

    private int parseHp(Card card) {
        if (card == null || card.getHp() == null) return 0;
        try {
            return Integer.parseInt(card.getHp().trim());
        } catch (NumberFormatException e) {
            return 0;
        }
    }
}
