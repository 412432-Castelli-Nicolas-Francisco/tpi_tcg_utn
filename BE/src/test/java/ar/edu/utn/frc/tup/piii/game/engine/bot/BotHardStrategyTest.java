package ar.edu.utn.frc.tup.piii.game.engine.bot;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.game.engine.ActionType;
import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.DamageType;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyKind;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyProfile;
import ar.edu.utn.frc.tup.piii.game.engine.service.EnergyRequirementValidator;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class BotHardStrategyTest {

    private static final Long BOT_ID = 2L;
    private static final Long HUMAN_ID = 1L;

    // -------------------------------------------------------------------------
    // Active-first: MEDIUM behavior preserved
    // -------------------------------------------------------------------------

    @Test
    void attachEnergy_activeNotFull_attachesToActive() {
        // Active needs 2 Darkness; only 1 attached → still hungry
        InPlayPokemon active = pokemon("active", 100, List.of(attack("Evil Ball", List.of("Darkness", "Darkness"))));
        active.getAttachedEnergies().add("dark-1"); // 1 of 2

        InPlayPokemon bench = pokemon("bench-pawniard", 50, List.of(attack("Scratch", List.of("Colorless"))));

        PlayerBoard botBoard = board(active, bench);
        botBoard.getHand().add("dark-energy");

        GameContext ctx = context(botBoard);
        ctx.setBotDifficulty("HARD");
        registerEnergy(ctx, "dark-energy", "Darkness");

        List<GameAction> actions = new BotHardStrategy().getAvailableActions(ctx);

        assertThat(attachActions(actions))
            .hasSize(1)
            .first()
            .satisfies(a -> assertThat(a.targetPokemonId()).isEqualTo(active.getInstanceId()));
    }

    // -------------------------------------------------------------------------
    // Bench pre-charge: HARD-only behavior
    // -------------------------------------------------------------------------

    @Test
    void attachEnergy_activeFull_attachesToBench() {
        // Active already has 2 Darkness (cap = 2) → full
        InPlayPokemon active = pokemon("active", 100, List.of(attack("Evil Ball", List.of("Darkness", "Darkness"))));
        active.getAttachedEnergies().addAll(List.of("dark-1", "dark-2"));

        // Bench needs 1 Darkness
        InPlayPokemon bench = pokemon("bench-sableye", 60, List.of(attack("Confuse Ray", List.of("Darkness"))));

        PlayerBoard botBoard = board(active, bench);
        botBoard.getHand().add("dark-energy");

        GameContext ctx = context(botBoard);
        registerEnergy(ctx, "dark-energy", "Darkness");

        List<GameAction> actions = new BotHardStrategy().getAvailableActions(ctx);

        assertThat(attachActions(actions))
            .hasSize(1)
            .first()
            .satisfies(a -> assertThat(a.targetPokemonId()).isEqualTo(bench.getInstanceId()));
    }

    @Test
    void attachEnergy_activeFull_picksClosestToReadyBench() {
        // Active full
        InPlayPokemon active = pokemon("active", 120, List.of(attack("Y Cyclone", List.of("Darkness", "Darkness"))));
        active.getAttachedEnergies().addAll(List.of("d1", "d2"));

        // bench1: needs 2 more (has 0 of 2)
        InPlayPokemon bench1 = pokemon("bench-inkay", 40, List.of(attack("Ram", List.of("Colorless", "Darkness"))));
        // bench2: needs 1 more (has 1 of 2)
        InPlayPokemon bench2 = pokemon("bench-malamar", 90, List.of(attack("Psychic", List.of("Darkness", "Darkness"))));
        bench2.getAttachedEnergies().add("pre-dark");

        PlayerBoard botBoard = board(active, bench1, bench2);
        botBoard.getHand().add("dark-energy");

        GameContext ctx = context(botBoard);
        registerEnergy(ctx, "dark-energy", "Darkness");

        List<GameAction> actions = new BotHardStrategy().getAvailableActions(ctx);

        assertThat(attachActions(actions))
            .hasSize(1)
            .first()
            // bench2 needs only 1 more → closer to ready
            .satisfies(a -> assertThat(a.targetPokemonId()).isEqualTo(bench2.getInstanceId()));
    }

    @Test
    void attachEnergy_activeFull_tieBreaksToHigherHpBench() {
        InPlayPokemon active = pokemon("active", 120, List.of(attack("Evil Ball", List.of("Darkness", "Darkness"))));
        active.getAttachedEnergies().addAll(List.of("d1", "d2"));

        // Both bench need exactly 1 more energy; HP breaks the tie
        InPlayPokemon benchLowHp  = pokemon("bench-low",  40, List.of(attack("Hit", List.of("Darkness"))));
        InPlayPokemon benchHighHp = pokemon("bench-high", 90, List.of(attack("Hit", List.of("Darkness"))));

        PlayerBoard botBoard = board(active, benchLowHp, benchHighHp);
        botBoard.getHand().add("dark-energy");

        GameContext ctx = context(botBoard);
        registerEnergy(ctx, "dark-energy", "Darkness");

        List<GameAction> actions = new BotHardStrategy().getAvailableActions(ctx);

        assertThat(attachActions(actions))
            .hasSize(1)
            .first()
            .satisfies(a -> assertThat(a.targetPokemonId()).isEqualTo(benchHighHp.getInstanceId()));
    }

    @Test
    void attachEnergy_activeFull_benchAlsoFull_noAttachment() {
        InPlayPokemon active = pokemon("active", 120, List.of(attack("Evil Ball", List.of("Darkness", "Darkness"))));
        active.getAttachedEnergies().addAll(List.of("d1", "d2"));

        InPlayPokemon bench = pokemon("bench-sableye", 60, List.of(attack("Confuse Ray", List.of("Darkness"))));
        bench.getAttachedEnergies().add("dark-bench"); // bench also full (cap=1)

        PlayerBoard botBoard = board(active, bench);
        botBoard.getHand().add("dark-energy");

        GameContext ctx = context(botBoard);
        registerEnergy(ctx, "dark-energy", "Darkness");

        List<GameAction> actions = new BotHardStrategy().getAvailableActions(ctx);

        assertThat(attachActions(actions)).isEmpty();
    }

    @Test
    void attachEnergy_activeFull_noMatchingEnergyForBench_noAttachment() {
        InPlayPokemon active = pokemon("active", 120, List.of(attack("Evil Ball", List.of("Darkness", "Darkness"))));
        active.getAttachedEnergies().addAll(List.of("d1", "d2"));

        // Bench needs Fire, hand has Water
        InPlayPokemon bench = pokemon("bench-fire", 70, List.of(attack("Ember", List.of("Fire"))));

        PlayerBoard botBoard = board(active, bench);
        botBoard.getHand().add("water-energy");

        GameContext ctx = context(botBoard);
        registerEnergy(ctx, "water-energy", "Water");

        List<GameAction> actions = new BotHardStrategy().getAvailableActions(ctx);

        assertThat(attachActions(actions)).isEmpty();
    }

    @Test
    void attachEnergy_energyAlreadyAttachedThisTurn_skipped() {
        InPlayPokemon active = pokemon("active", 120, List.of(attack("Evil Ball", List.of("Darkness"))));
        InPlayPokemon bench = pokemon("bench", 60, List.of(attack("Hit", List.of("Darkness"))));

        PlayerBoard botBoard = board(active, bench);
        botBoard.getHand().add("dark-energy");

        GameContext ctx = context(botBoard);
        ctx.setEnergyAttachedThisTurn(true);
        registerEnergy(ctx, "dark-energy", "Darkness");

        List<GameAction> actions = new BotHardStrategy().getAvailableActions(ctx);

        assertThat(attachActions(actions)).isEmpty();
    }

    // -------------------------------------------------------------------------
    // Progress-based rule: deck-agnostic correctness
    // -------------------------------------------------------------------------

    @Test
    void attachEnergy_darknessOnPawniard_attachesOnceForColorlessSlotThenStops() {
        // Reproduces the user-reported bug: Pawniard's attacks cost Metal and Metal+Colorless.
        // A Darkness energy can pay the Colorless slot of Metal Claw (1 progress) but a second
        // Darkness no longer reduces shortfall (Metal is still missing) — bot must stop.
        InPlayPokemon pawniard = pokemon("pawniard", 60, List.of(
            attack("Cut Down", List.of("Metal")),
            attack("Metal Claw", List.of("Metal", "Colorless"))
        ));

        PlayerBoard botBoard = board(pawniard);
        botBoard.getHand().addAll(List.of("dark-1", "dark-2"));

        GameContext ctx = context(botBoard);
        registerEnergy(ctx, "dark-1", "Darkness");
        registerEnergy(ctx, "dark-2", "Darkness");

        // Turn 1: first Darkness IS attached (progress = 1: fills the Colorless slot of Metal Claw)
        List<GameAction> turn1 = new BotHardStrategy().getAvailableActions(ctx);
        assertThat(attachActions(turn1)).hasSize(1);

        // Simulate the attachment happening
        pawniard.getAttachedEnergies().add("dark-1");
        botBoard.getHand().remove("dark-1");
        ctx.setEnergyAttachedThisTurn(false); // simulate next turn

        // Turn 2: second Darkness must NOT be attached — gain = 0 (Metal slot still unmet, Colorless filled)
        List<GameAction> turn2 = new BotHardStrategy().getAvailableActions(ctx);
        assertThat(attachActions(turn2)).isEmpty();
    }

    @Test
    void attachEnergy_prefersMetalOverDarknessForPawniard() {
        // Same Pawniard, but hand has both Metal and Darkness. Metal yields larger progress
        // (closes Cut Down entirely AND covers Metal Claw's specific slot) — bot must pick Metal.
        InPlayPokemon pawniard = pokemon("pawniard", 60, List.of(
            attack("Cut Down", List.of("Metal")),
            attack("Metal Claw", List.of("Metal", "Colorless"))
        ));

        PlayerBoard botBoard = board(pawniard);
        botBoard.getHand().addAll(List.of("dark-1", "metal-1"));

        GameContext ctx = context(botBoard);
        registerEnergy(ctx, "dark-1", "Darkness");
        registerEnergy(ctx, "metal-1", "Metal");

        List<GameAction> actions = new BotHardStrategy().getAvailableActions(ctx);

        assertThat(attachActions(actions))
            .hasSize(1)
            .first()
            .satisfies(a -> assertThat(a.cardId()).isEqualTo("metal-1"));
    }

    @Test
    void attachEnergy_noProgressingEnergyInHand_skipsActive() {
        // Hand has only Darkness, Pokémon needs Metal+Metal. Darkness can't pay either Metal slot
        // (no Colorless slots to fill) → 0 progress → must not attach.
        InPlayPokemon bisharp = pokemon("bisharp", 90, List.of(
            attack("Metal Edge", List.of("Metal", "Metal"))
        ));

        PlayerBoard botBoard = board(bisharp);
        botBoard.getHand().add("dark-1");

        GameContext ctx = context(botBoard);
        registerEnergy(ctx, "dark-1", "Darkness");

        List<GameAction> actions = new BotHardStrategy().getAvailableActions(ctx);

        assertThat(attachActions(actions)).isEmpty();
    }

    @Test
    void attachEnergy_formerBenchPokemonNowActive_recognizesPreloadedEnergies() {
        // Simulates a Pokémon that was pre-charged on the bench (1 energy, cap=2)
        // then promoted to active. Bot should still attach 1 more energy to it.
        InPlayPokemon active = pokemon("malamar-active", 90,
            List.of(attack("Psychic", List.of("Darkness", "Darkness"))));
        active.getAttachedEnergies().add("pre-charged-dark"); // came from bench

        PlayerBoard botBoard = board(active);
        botBoard.getHand().add("dark-energy");

        GameContext ctx = context(botBoard);
        registerEnergy(ctx, "dark-energy", "Darkness");

        List<GameAction> actions = new BotHardStrategy().getAvailableActions(ctx);

        assertThat(attachActions(actions))
            .hasSize(1)
            .first()
            .satisfies(a -> {
                assertThat(a.type()).isEqualTo(ActionType.ATTACH_ENERGY);
                assertThat(a.targetPokemonId()).isEqualTo(active.getInstanceId());
            });
    }

    // -------------------------------------------------------------------------
    // Helpers
    // -------------------------------------------------------------------------

    private static List<GameAction> attachActions(List<GameAction> actions) {
        return actions.stream().filter(a -> a.type() == ActionType.ATTACH_ENERGY).toList();
    }

    private static InPlayPokemon pokemon(String id, int hp, List<AttackDefinition> attacks) {
        return InPlayPokemon.builder()
            .instanceId(id + "-inst")
            .cardId(id)
            .name(id)
            .maxHp(hp)
            .currentHp(hp)
            .attacks(new ArrayList<>(attacks))
            .build();
    }

    private static AttackDefinition attack(String name, List<String> cost) {
        return AttackDefinition.builder()
            .name(name)
            .cost(new ArrayList<>(cost))
            .damageType(DamageType.FIXED)
            .baseDamage(30)
            .build();
    }

    private static PlayerBoard board(InPlayPokemon active, InPlayPokemon... bench) {
        PlayerBoard pb = PlayerBoard.builder()
            .userId(BOT_ID)
            .active(active)
            .build();
        for (InPlayPokemon b : bench) {
            pb.getBench().add(b);
        }
        return pb;
    }

    private static GameContext context(PlayerBoard botBoard) {
        PlayerBoard humanBoard = PlayerBoard.builder()
            .userId(HUMAN_ID)
            .active(InPlayPokemon.builder()
                .instanceId("human-active")
                .cardId("human-active")
                .name("human-active")
                .maxHp(100)
                .currentHp(100)
                .build())
            .build();
        return GameContext.builder()
            .gameId(1L)
            .player1Id(HUMAN_ID)
            .player2Id(BOT_ID)
            .currentTurnPlayerId(BOT_ID)
            .matchType("PVE")
            .botDifficulty("HARD")
            .board(GameBoard.builder()
                .player1Board(humanBoard)
                .player2Board(botBoard)
                .build())
            .build();
    }

    private static void registerEnergy(GameContext ctx, String cardId, String type) {
        ctx.getCardLookup().put(cardId, Card.builder()
            .id(cardId).name(cardId).supertype("Energy").types(List.of(type)).build());
        ctx.getEnergyProfileLookup().put(cardId,
            new EnergyProfile(EnergyKind.BASIC, List.of(type), 1, false, false, 0));
    }
}
