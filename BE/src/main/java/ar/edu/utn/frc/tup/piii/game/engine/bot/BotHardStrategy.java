package ar.edu.utn.frc.tup.piii.game.engine.bot;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.game.engine.ActionType;
import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.service.EnergyRequirementValidator;

import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.function.Predicate;
import java.util.random.RandomGenerator;
import java.util.stream.Stream;

/**
 * HARD bot strategy.
 *
 * Inherits all of MEDIUM's logic (including the deck-agnostic progress-based attach rule
 * that only spends energy when it actually reduces some attack's unmet-cost count) and
 * adds two HARD-specific layers:
 *
 * <h3>Trainer card playing</h3>
 * EASY and MEDIUM never play Trainers — the {@code trainerActions()} hook returns empty
 * on those. HARD overrides the hook with a prioritized heuristic that plays every Trainer
 * in the curated HARD deck when (and only when) it has a real effect. Order matters:
 * search/setup cards run first so the supporters at the end of the list don't discard
 * cards that the bot would have used.
 *
 * <h3>Bench pre-charge</h3>
 * Once the active is fully charged, scans the bench for the best pre-charge target using
 * the same progress-based rule MEDIUM uses for the active. Picks largest payment progress,
 * tie-break by closest-to-attack-ready (fewest remaining energy slots) and then highest HP.
 */
public class BotHardStrategy extends BotMediumStrategy {

    public BotHardStrategy() {
        super(new SecureRandom(), new EnergyRequirementValidator(), new CardHandlerRegistry(List.of()));
    }

    public BotHardStrategy(RandomGenerator random) {
        super(random, new EnergyRequirementValidator(), new CardHandlerRegistry(List.of()));
    }

    public BotHardStrategy(
        RandomGenerator random,
        EnergyRequirementValidator energyRequirementValidator,
        CardHandlerRegistry cardHandlerRegistry
    ) {
        super(random, energyRequirementValidator, cardHandlerRegistry);
    }

    // ── Trainer playing ─────────────────────────────────────────────────────

    /**
     * Returns up to one trainer action per category, ordered by priority:
     * 1) Search / setup (Great Ball, Professor's Letter, Evosoda)
     * 2) Healing (Super Potion, Potion)
     * 3) Recovery (Max Revive)
     * 4) Tools (Muscle Band, Hard Charm)
     * 5) Stadium (Shadow Circle)
     * 6) Disruption (Team Flare Grunt, Red Card)
     * 7) Supporter (Professor Sycamore, Shauna) — last so the bot doesn't discard
     *    cards it still wanted to play this turn.
     *
     * Each helper returns null when the card isn't in hand or has no effect right now.
     * chooseAction() consumes this list head-first so priority is preserved.
     */
    @Override
    protected List<GameAction> trainerActions(GameContext ctx, PlayerBoard pb, Long playerId) {
        if (ctx == null || pb == null || playerId == null) return List.of();
        List<GameAction> out = new ArrayList<>();
        addIfNotNull(out, greatBallAction(ctx, pb, playerId));
        addIfNotNull(out, professorsLetterAction(ctx, pb, playerId));
        addIfNotNull(out, evosodaAction(ctx, pb, playerId));
        addIfNotNull(out, superPotionAction(ctx, pb, playerId));
        addIfNotNull(out, potionAction(ctx, pb, playerId));
        addIfNotNull(out, maxReviveAction(ctx, pb, playerId));
        addIfNotNull(out, muscleBandAction(ctx, pb, playerId));
        addIfNotNull(out, hardCharmAction(ctx, pb, playerId));
        addIfNotNull(out, shadowCircleAction(ctx, pb, playerId));
        addIfNotNull(out, redCardAction(ctx, pb, playerId));
        if (!ctx.isSupporterPlayedThisTurn()) {
            addIfNotNull(out, teamFlareGruntAction(ctx, pb, playerId));
            addIfNotNull(out, professorSycamoreAction(ctx, pb, playerId));
            addIfNotNull(out, shaunaAction(ctx, pb, playerId));
        }
        return out;
    }

    /**
     * Prefer trainer actions over the random pool: if any trainer is playable this turn,
     * play the highest-priority one. Otherwise fall back to MEDIUM's random selection over
     * basic-plays / attaches / attacks / endTurn.
     */
    @Override
    public GameAction chooseAction(GameContext context) {
        if (context != null && context.getBoard() != null) {
            Long playerId = context.getCurrentTurnPlayerId();
            PlayerBoard pb = playerId != null ? context.getPlayerBoard(playerId) : null;
            if (pb != null && isNoSelectionPending(context)) {
                List<GameAction> trainers = trainerActions(context, pb, playerId);
                if (!trainers.isEmpty()) {
                    return trainers.get(0);
                }
            }
        }
        return super.chooseAction(context);
    }

    private boolean isNoSelectionPending(GameContext ctx) {
        return !ctx.isAwaitingBenchSelection()
            && !ctx.isAwaitingAttachSelection()
            && !ctx.isAwaitingEnergyMoveSelection()
            && !ctx.isAwaitingSwitchSelection()
            && !ctx.isAwaitingDeckSearchSelection()
            && !ctx.isAwaitingReplacement()
            && !ctx.isAwaitingPrize();
    }

    // ── Item: Great Ball ────────────────────────────────────────────────────

    private GameAction greatBallAction(GameContext ctx, PlayerBoard pb, Long playerId) {
        String cardId = findInHand(ctx, pb, "Great Ball");
        if (cardId == null) return null;
        // Pick the best Pokémon in top-7: prefer evolutions of basics we already have in play,
        // then evolutions in general, then any Pokémon.
        int peek = Math.min(7, pb.getDeck().size());
        if (peek == 0) return null;
        List<String> top7 = pb.getDeck().subList(0, peek);
        String pick = null;
        for (String id : top7) {
            Card c = ctx.getCardLookup().get(id);
            if (c != null && isPokemonCard(c) && evolvesFromInPlay(ctx, pb, c)) { pick = id; break; }
        }
        if (pick == null) {
            for (String id : top7) {
                Card c = ctx.getCardLookup().get(id);
                if (c != null && isEvolutionCard(c)) { pick = id; break; }
            }
        }
        if (pick == null) {
            for (String id : top7) {
                Card c = ctx.getCardLookup().get(id);
                if (c != null && isPokemonCard(c)) { pick = id; break; }
            }
        }
        if (pick == null) return null;
        return new GameAction(ActionType.PLAY_ITEM, playerId, cardId, null, null,
            Map.of("selectedCardIds", List.of(pick)));
    }

    // ── Item: Professor's Letter ────────────────────────────────────────────

    private GameAction professorsLetterAction(GameContext ctx, PlayerBoard pb, Long playerId) {
        String cardId = findInHand(ctx, pb, "Professor's Letter");
        if (cardId == null) return null;
        List<String> picks = pb.getDeck().stream()
            .filter(id -> {
                Card c = ctx.getCardLookup().get(id);
                return c != null && isBasicEnergyCard(c);
            })
            .limit(2)
            .toList();
        if (picks.isEmpty()) return null;
        return new GameAction(ActionType.PLAY_ITEM, playerId, cardId, null, null,
            Map.of("selectedCardIds", picks));
    }

    // ── Item: Evosoda ───────────────────────────────────────────────────────

    private GameAction evosodaAction(GameContext ctx, PlayerBoard pb, Long playerId) {
        String cardId = findInHand(ctx, pb, "Evosoda");
        if (cardId == null) return null;
        // Pick an evolution in deck that can evolve a Pokémon currently in play.
        String pick = pb.getDeck().stream()
            .filter(id -> {
                Card c = ctx.getCardLookup().get(id);
                return c != null && isEvolutionCard(c) && evolvesFromInPlay(ctx, pb, c);
            })
            .findFirst()
            .orElse(null);
        if (pick == null) return null;
        return new GameAction(ActionType.PLAY_ITEM, playerId, cardId, null, null,
            Map.of("selectedCardIds", List.of(pick)));
    }

    // ── Item: Super Potion ──────────────────────────────────────────────────

    private GameAction superPotionAction(GameContext ctx, PlayerBoard pb, Long playerId) {
        String cardId = findInHand(ctx, pb, "Super Potion");
        if (cardId == null) return null;
        // Most damaged Pokémon that also has at least one energy to discard.
        InPlayPokemon target = streamAll(pb)
            .filter(p -> p.getDamage() >= 60 && !p.getAttachedEnergies().isEmpty())
            .max(Comparator.comparingInt(InPlayPokemon::getDamage))
            .orElse(null);
        if (target == null) return null;
        return new GameAction(ActionType.PLAY_ITEM, playerId, cardId, target.getInstanceId(), null, null);
    }

    // ── Item: Potion (not in HARD deck today, but supported) ────────────────

    private GameAction potionAction(GameContext ctx, PlayerBoard pb, Long playerId) {
        String cardId = findInHand(ctx, pb, "Potion");
        if (cardId == null) return null;
        InPlayPokemon target = streamAll(pb)
            .filter(p -> p.getDamage() >= 30)
            .max(Comparator.comparingInt(InPlayPokemon::getDamage))
            .orElse(null);
        if (target == null) return null;
        return new GameAction(ActionType.PLAY_ITEM, playerId, cardId, target.getInstanceId(), null, null);
    }

    // ── Item: Max Revive ────────────────────────────────────────────────────

    private GameAction maxReviveAction(GameContext ctx, PlayerBoard pb, Long playerId) {
        String cardId = findInHand(ctx, pb, "Max Revive");
        if (cardId == null) return null;
        if (pb.getBench().size() >= 5) return null;
        // Highest-HP Pokémon in discard (proxy for "biggest threat to revive").
        String pick = pb.getDiscardPile().stream()
            .filter(id -> {
                Card c = ctx.getCardLookup().get(id);
                return c != null && isPokemonCard(c);
            })
            .max(Comparator.comparingInt(id -> parseHp(ctx.getCardLookup().get(id))))
            .orElse(null);
        if (pick == null) return null;
        return new GameAction(ActionType.PLAY_ITEM, playerId, cardId, null, null,
            Map.of("selectedCardIds", List.of(pick)));
    }

    // ── Tool: Muscle Band ───────────────────────────────────────────────────

    private GameAction muscleBandAction(GameContext ctx, PlayerBoard pb, Long playerId) {
        String cardId = findInHand(ctx, pb, "Muscle Band");
        if (cardId == null) return null;
        // Active is the offensive Pokémon — attach there first.
        InPlayPokemon active = pb.getActive();
        if (active == null || active.getAttachedTool() != null || active.getAttacks().isEmpty()) {
            return null;
        }
        return new GameAction(ActionType.PLAY_TOOL, playerId, cardId, active.getInstanceId(), null, null);
    }

    // ── Tool: Hard Charm ────────────────────────────────────────────────────

    private GameAction hardCharmAction(GameContext ctx, PlayerBoard pb, Long playerId) {
        String cardId = findInHand(ctx, pb, "Hard Charm");
        if (cardId == null) return null;
        // Highest-HP Pokémon without a tool — keep the beefier one alive longer.
        InPlayPokemon target = streamAll(pb)
            .filter(p -> p.getAttachedTool() == null)
            .max(Comparator.comparingInt(InPlayPokemon::getMaxHp))
            .orElse(null);
        if (target == null) return null;
        return new GameAction(ActionType.PLAY_TOOL, playerId, cardId, target.getInstanceId(), null, null);
    }

    // ── Stadium: Shadow Circle ──────────────────────────────────────────────

    private GameAction shadowCircleAction(GameContext ctx, PlayerBoard pb, Long playerId) {
        String cardId = findInHand(ctx, pb, "Shadow Circle");
        if (cardId == null) return null;
        // Skip if Shadow Circle already in play.
        String activeStadium = ctx.getBoard() != null ? ctx.getBoard().getActiveStadiumCardId() : null;
        if (cardId.equals(activeStadium)) return null;
        // Worth playing if at least one of our Pokémon is Darkness-typed.
        boolean hasDarkness = streamAll(pb).anyMatch(p ->
            p.getTypes() != null && p.getTypes().stream()
                .anyMatch(t -> "Darkness".equalsIgnoreCase(t)));
        if (!hasDarkness) return null;
        return new GameAction(ActionType.PLAY_STADIUM, playerId, cardId, null, null, null);
    }

    // ── Supporter: Team Flare Grunt ─────────────────────────────────────────

    private GameAction teamFlareGruntAction(GameContext ctx, PlayerBoard pb, Long playerId) {
        String cardId = findInHand(ctx, pb, "Team Flare Grunt");
        if (cardId == null) return null;
        PlayerBoard opp = ctx.getOpponentBoard(playerId);
        if (opp == null || opp.getActive() == null || opp.getActive().getAttachedEnergies().isEmpty()) {
            return null;
        }
        return new GameAction(ActionType.PLAY_SUPPORTER, playerId, cardId, null, null, null);
    }

    // ── Item: Red Card ──────────────────────────────────────────────────────

    private GameAction redCardAction(GameContext ctx, PlayerBoard pb, Long playerId) {
        String cardId = findInHand(ctx, pb, "Red Card");
        if (cardId == null) return null;
        PlayerBoard opp = ctx.getOpponentBoard(playerId);
        if (opp == null) return null;
        // Worth it when opponent has built up a hand — threshold 5+.
        if (opp.getHand().size() < 5) return null;
        return new GameAction(ActionType.PLAY_ITEM, playerId, cardId, null, null, null);
    }

    // ── Supporter: Professor Sycamore ───────────────────────────────────────

    private GameAction professorSycamoreAction(GameContext ctx, PlayerBoard pb, Long playerId) {
        String cardId = findInHand(ctx, pb, "Professor Sycamore");
        if (cardId == null) return null;
        // Play when our hand is small (Sycamore = discard + draw 7).
        // "Small" excludes Sycamore itself; threshold ≤2 other cards.
        long others = pb.getHand().stream().filter(id -> !id.equals(cardId)).count();
        if (others > 2) return null;
        return new GameAction(ActionType.PLAY_SUPPORTER, playerId, cardId, null, null, null);
    }

    // ── Supporter: Shauna ───────────────────────────────────────────────────

    private GameAction shaunaAction(GameContext ctx, PlayerBoard pb, Long playerId) {
        String cardId = findInHand(ctx, pb, "Shauna");
        if (cardId == null) return null;
        // Shauna shuffles hand to deck and draws 5 — net positive only if our current
        // hand is small AND we don't want to discard cards (Sycamore would be better).
        long others = pb.getHand().stream().filter(id -> !id.equals(cardId)).count();
        if (others > 3) return null;
        return new GameAction(ActionType.PLAY_SUPPORTER, playerId, cardId, null, null, null);
    }

    // ── Helpers: card identification ────────────────────────────────────────

    private String findInHand(GameContext ctx, PlayerBoard pb, String cardName) {
        if (pb.getHand() == null || cardName == null) return null;
        for (String id : pb.getHand()) {
            Card c = ctx.getCardLookup().get(id);
            if (c != null && cardName.equalsIgnoreCase(c.getName())) return id;
        }
        return null;
    }

    private static boolean isPokemonCard(Card c) {
        return "Pokémon".equalsIgnoreCase(c.getSupertype())
            || "Pokemon".equalsIgnoreCase(c.getSupertype());
    }

    private static boolean isEvolutionCard(Card c) {
        if (!isPokemonCard(c)) return false;
        var subs = c.getSubtypes();
        if (subs == null) return false;
        return subs.stream().anyMatch(s ->
            "Stage 1".equalsIgnoreCase(s)
                || "Stage 2".equalsIgnoreCase(s)
                || "MEGA".equalsIgnoreCase(s));
    }

    private static boolean isBasicEnergyCard(Card c) {
        if (!"Energy".equalsIgnoreCase(c.getSupertype())) return false;
        var subs = c.getSubtypes();
        if (subs == null) return true;
        return subs.stream().anyMatch(s -> "Basic".equalsIgnoreCase(s));
    }

    /**
     * True when {@code evolution} can be played on top of any Pokémon currently in play
     * for this board: matches by {@code evolvesFrom} == name of the in-play Pokémon.
     */
    private static boolean evolvesFromInPlay(GameContext ctx, PlayerBoard pb, Card evolution) {
        if (evolution.getEvolvesFrom() == null) return false;
        Predicate<InPlayPokemon> matches = p ->
            evolution.getEvolvesFrom().equalsIgnoreCase(p.getName());
        return streamAll(pb).anyMatch(matches);
    }

    private static Stream<InPlayPokemon> streamAll(PlayerBoard pb) {
        Stream<InPlayPokemon> active = pb.getActive() != null
            ? Stream.of(pb.getActive()) : Stream.empty();
        return Stream.concat(active, pb.getBench().stream());
    }

    private static void addIfNotNull(List<GameAction> list, GameAction action) {
        if (action != null) list.add(action);
    }

    private static int parseHp(Card c) {
        if (c == null || c.getHp() == null) return 0;
        try { return Integer.parseInt(c.getHp().trim()); } catch (NumberFormatException e) { return 0; }
    }

    // ── Bench pre-charge (unchanged from previous HARD logic) ───────────────

    /**
     * First tries the active (via super). If no useful attachment to the active exists
     * (either the active is at its cap or no hand energy progresses an active attack),
     * scans the bench for the best pre-charge target using the same progress-based rule.
     */
    @Override
    protected List<GameAction> attachEnergyActions(GameContext context, PlayerBoard board, Long playerId) {
        List<GameAction> activeAttach = super.attachEnergyActions(context, board, playerId);
        if (!activeAttach.isEmpty() || context.isEnergyAttachedThisTurn()) {
            return activeAttach;
        }

        if (board.getBench() == null || board.getBench().isEmpty()) {
            return List.of();
        }

        record BenchCandidate(InPlayPokemon pokemon, String cardId, int gain, int remaining) {}

        List<BenchCandidate> candidates = new ArrayList<>();
        for (InPlayPokemon bench : board.getBench()) {
            if (bench == null || bench.getAttacks().isEmpty() || isAtAttachCap(bench)) {
                continue;
            }
            String cardId = pickProgressingEnergy(context, board, bench);
            if (cardId == null) {
                continue;
            }
            int cap = bench.getAttacks().stream()
                .mapToInt(attack -> attack.getCost().size())
                .max()
                .orElse(0);
            int remaining = cap - bench.getAttachedEnergies().size();
            int gain = progressGain(context, bench, cardId);
            candidates.add(new BenchCandidate(bench, cardId, gain, remaining));
        }

        if (candidates.isEmpty()) {
            return List.of();
        }

        // Largest progress first; tie-break by closest-to-ready (fewer remaining slots),
        // then highest HP (keep the beefier Pokémon charged).
        BenchCandidate best = candidates.stream()
            .min(Comparator.comparingInt((BenchCandidate c) -> -c.gain())
                .thenComparingInt(BenchCandidate::remaining)
                .thenComparingInt(c -> -c.pokemon().getCurrentHp()))
            .orElseThrow();

        return List.of(new GameAction(
            ActionType.ATTACH_ENERGY, playerId, best.cardId(), best.pokemon().getInstanceId(), null, null
        ));
    }

}
