package ar.edu.utn.frc.tup.piii.game.engine.bot;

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
import java.util.random.RandomGenerator;

/**
 * HARD bot strategy.
 *
 * Inherits all of MEDIUM's logic (including the deck-agnostic progress-based attach rule
 * that only spends energy when it actually reduces some attack's unmet-cost count).
 *
 * The HARD-specific addition: once the active Pokémon is fully charged, pre-charge the bench
 * with the same correctness guarantees. Pick the bench Pokémon for which the candidate energy
 * yields the largest payment progress; tie-break by "closest to attack-ready" (fewest remaining
 * energy slots) and then highest HP.
 *
 * When a pre-charged bench Pokémon is promoted to the active slot, MEDIUM's progress check
 * naturally recognizes the existing energies and keeps attaching only if more are still useful.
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
