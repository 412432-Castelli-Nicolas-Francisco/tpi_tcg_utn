package ar.edu.utn.frc.tup.piii.game.engine.bot;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.game.engine.ActionType;
import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.DamageType;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PendingBenchDamage;
import ar.edu.utn.frc.tup.piii.game.engine.model.PendingDiscardEnergyAttach;
import ar.edu.utn.frc.tup.piii.game.engine.model.PendingEnergyMove;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.StatusCondition;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyKind;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyProfile;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.Random;

import static org.assertj.core.api.Assertions.assertThat;

class BotEasyStrategyTest {

    private static final Long BOT_ID = 2L;
    private static final Long HUMAN_ID = 1L;

    // -------------------------------------------------------------------------
    // Null / empty context
    // -------------------------------------------------------------------------

    @Test
    void getAvailableActions_nullContext_returnsEmpty() {
        BotEasyStrategy strategy = new BotEasyStrategy();
        assertThat(strategy.getAvailableActions(null)).isEmpty();
    }

    @Test
    void getAvailableActions_nullBoard_returnsEmpty() {
        BotEasyStrategy strategy = new BotEasyStrategy();
        GameContext ctx = GameContext.builder().build();
        assertThat(strategy.getAvailableActions(ctx)).isEmpty();
    }

    @Test
    void chooseAction_noActions_returnsEndTurn() {
        BotEasyStrategy strategy = new BotEasyStrategy();
        GameContext ctx = GameContext.builder().build();
        GameAction action = strategy.chooseAction(ctx);
        assertThat(action.type()).isEqualTo(ActionType.END_TURN);
    }

    @Test
    void chooseAction_nullContext_returnsEndTurnWithNullPlayer() {
        BotEasyStrategy strategy = new BotEasyStrategy();
        GameAction action = strategy.chooseAction(null);
        assertThat(action.type()).isEqualTo(ActionType.END_TURN);
        assertThat(action.playerId()).isNull();
    }

    // -------------------------------------------------------------------------
    // Default constructor
    // -------------------------------------------------------------------------

    @Test
    void defaultConstructor_createsValidStrategy() {
        BotEasyStrategy strategy = new BotEasyStrategy();
        assertThat(strategy).isNotNull();
    }

    @Test
    void singleArgConstructor_createsValidStrategy() {
        BotEasyStrategy strategy = new BotEasyStrategy(new Random(42));
        assertThat(strategy).isNotNull();
    }

    // -------------------------------------------------------------------------
    // Play basic Pokemon
    // -------------------------------------------------------------------------

    @Test
    void getAvailableActions_basicPokemonInHand_addsPlayAction() {
        BotEasyStrategy strategy = new BotEasyStrategy(new Random(42));

        InPlayPokemon active = pokemon("active", 100, List.of());
        PlayerBoard botBoard = board(active);
        botBoard.getHand().add("basic-card");

        GameContext ctx = context(botBoard);
        ctx.getCardLookup().put("basic-card", Card.builder()
            .id("basic-card").name("Pikachu").number("1")
            .supertype("Pokémon").subtypes(List.of("Basic"))
            .build());

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions.stream().filter(a -> a.type() == ActionType.PLAY_BASIC_POKEMON))
            .hasSize(1);
    }

    @Test
    void getAvailableActions_benchFull_noPlayBasicActions() {
        BotEasyStrategy strategy = new BotEasyStrategy(new Random(42));

        InPlayPokemon active = pokemon("active", 100, List.of());
        PlayerBoard botBoard = board(active,
            pokemon("b1", 50, List.of()),
            pokemon("b2", 50, List.of()),
            pokemon("b3", 50, List.of()),
            pokemon("b4", 50, List.of()),
            pokemon("b5", 50, List.of()));
        botBoard.getHand().add("basic-card");

        GameContext ctx = context(botBoard);
        ctx.getCardLookup().put("basic-card", Card.builder()
            .id("basic-card").name("Pikachu").number("1")
            .supertype("Pokémon").subtypes(List.of("Basic"))
            .build());

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions.stream().filter(a -> a.type() == ActionType.PLAY_BASIC_POKEMON))
            .isEmpty();
    }

    @Test
    void getAvailableActions_restoredPokemon_notPlayedAsBasic() {
        BotEasyStrategy strategy = new BotEasyStrategy(new Random(42));

        InPlayPokemon active = pokemon("active", 100, List.of());
        PlayerBoard botBoard = board(active);
        botBoard.getHand().add("restored-card");

        GameContext ctx = context(botBoard);
        ctx.getCardLookup().put("restored-card", Card.builder()
            .id("restored-card").name("Aerodactyl").number("1")
            .supertype("Pokémon").subtypes(List.of("Basic", "Restored"))
            .build());

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions.stream().filter(a -> a.type() == ActionType.PLAY_BASIC_POKEMON))
            .isEmpty();
    }

    @Test
    void getAvailableActions_evolutionPokemon_notPlayedAsBasic() {
        BotEasyStrategy strategy = new BotEasyStrategy(new Random(42));

        InPlayPokemon active = pokemon("active", 100, List.of());
        PlayerBoard botBoard = board(active);
        botBoard.getHand().add("evo-card");

        GameContext ctx = context(botBoard);
        ctx.getCardLookup().put("evo-card", Card.builder()
            .id("evo-card").name("Raichu").number("1")
            .supertype("Pokémon").subtypes(List.of("Stage 1"))
            .evolvesFrom("Pikachu")
            .build());

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions.stream().filter(a -> a.type() == ActionType.PLAY_BASIC_POKEMON))
            .isEmpty();
    }

    // -------------------------------------------------------------------------
    // Attach energy
    // -------------------------------------------------------------------------

    @Test
    void getAvailableActions_energyInHand_addsAttachAction() {
        BotEasyStrategy strategy = new BotEasyStrategy(new Random(42));

        InPlayPokemon active = pokemon("active", 100, List.of());
        PlayerBoard botBoard = board(active);
        botBoard.getHand().add("energy-card");

        GameContext ctx = context(botBoard);
        ctx.getCardLookup().put("energy-card", Card.builder()
            .id("energy-card").name("Fire Energy").number("1")
            .supertype("Energy")
            .build());

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions.stream().filter(a -> a.type() == ActionType.ATTACH_ENERGY))
            .hasSize(1);
    }

    @Test
    void getAvailableActions_energyAlreadyAttached_noAttachAction() {
        BotEasyStrategy strategy = new BotEasyStrategy(new Random(42));

        InPlayPokemon active = pokemon("active", 100, List.of());
        PlayerBoard botBoard = board(active);
        botBoard.getHand().add("energy-card");

        GameContext ctx = context(botBoard);
        ctx.setEnergyAttachedThisTurn(true);
        ctx.getCardLookup().put("energy-card", Card.builder()
            .id("energy-card").name("Fire Energy").number("1")
            .supertype("Energy")
            .build());

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions.stream().filter(a -> a.type() == ActionType.ATTACH_ENERGY))
            .isEmpty();
    }

    @Test
    void getAvailableActions_noActive_noAttachAction() {
        BotEasyStrategy strategy = new BotEasyStrategy(new Random(42));

        PlayerBoard botBoard = PlayerBoard.builder().userId(BOT_ID).build();
        botBoard.getHand().add("energy-card");

        GameContext ctx = context(botBoard);
        ctx.getCardLookup().put("energy-card", Card.builder()
            .id("energy-card").name("Fire Energy").number("1")
            .supertype("Energy")
            .build());

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions.stream().filter(a -> a.type() == ActionType.ATTACH_ENERGY))
            .isEmpty();
    }

    // -------------------------------------------------------------------------
    // Attack actions
    // -------------------------------------------------------------------------

    @Test
    void getAvailableActions_affordableAttack_addsDeclareAttack() {
        BotEasyStrategy strategy = new BotEasyStrategy(new Random(42));

        InPlayPokemon active = pokemon("active", 100,
            List.of(attack("Thunderbolt", List.of("Colorless"))));
        active.getAttachedEnergies().add("fire-1");

        PlayerBoard botBoard = board(active);
        GameContext ctx = context(botBoard);
        registerEnergy(ctx, "fire-1", "Fire");

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions.stream().filter(a -> a.type() == ActionType.DECLARE_ATTACK))
            .isNotEmpty();
    }

    @Test
    void getAvailableActions_firstTurnAttackBlocked_noAttackActions() {
        BotEasyStrategy strategy = new BotEasyStrategy(new Random(42));

        InPlayPokemon active = pokemon("active", 100,
            List.of(attack("Thunderbolt", List.of("Colorless"))));
        active.getAttachedEnergies().add("fire-1");

        PlayerBoard botBoard = board(active);
        GameContext ctx = context(botBoard);
        ctx.setFirstTurnAttackBlocked(true);
        registerEnergy(ctx, "fire-1", "Fire");

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions.stream().filter(a -> a.type() == ActionType.DECLARE_ATTACK))
            .isEmpty();
    }

    @Test
    void getAvailableActions_asleepPokemon_noAttackActions() {
        BotEasyStrategy strategy = new BotEasyStrategy(new Random(42));

        InPlayPokemon active = pokemon("active", 100,
            List.of(attack("Thunderbolt", List.of("Colorless"))));
        active.getAttachedEnergies().add("fire-1");
        active.getStatusConditions().add(StatusCondition.ASLEEP);

        PlayerBoard botBoard = board(active);
        GameContext ctx = context(botBoard);
        registerEnergy(ctx, "fire-1", "Fire");

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions.stream().filter(a -> a.type() == ActionType.DECLARE_ATTACK))
            .isEmpty();
    }

    @Test
    void getAvailableActions_paralyzedPokemon_noAttackActions() {
        BotEasyStrategy strategy = new BotEasyStrategy(new Random(42));

        InPlayPokemon active = pokemon("active", 100,
            List.of(attack("Thunderbolt", List.of("Colorless"))));
        active.getAttachedEnergies().add("fire-1");
        active.getStatusConditions().add(StatusCondition.PARALYZED);

        PlayerBoard botBoard = board(active);
        GameContext ctx = context(botBoard);
        registerEnergy(ctx, "fire-1", "Fire");

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions.stream().filter(a -> a.type() == ActionType.DECLARE_ATTACK))
            .isEmpty();
    }

    @Test
    void getAvailableActions_noOpponentActive_noAttackActions() {
        BotEasyStrategy strategy = new BotEasyStrategy(new Random(42));

        InPlayPokemon active = pokemon("active", 100,
            List.of(attack("Thunderbolt", List.of("Colorless"))));
        active.getAttachedEnergies().add("fire-1");

        PlayerBoard botBoard = board(active);
        PlayerBoard humanBoard = PlayerBoard.builder()
            .userId(HUMAN_ID)
            .build(); // no active
        GameContext ctx = GameContext.builder()
            .gameId(1L).player1Id(HUMAN_ID).player2Id(BOT_ID)
            .currentTurnPlayerId(BOT_ID)
            .board(GameBoard.builder().player1Board(humanBoard).player2Board(botBoard).build())
            .build();
        registerEnergy(ctx, "fire-1", "Fire");

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions.stream().filter(a -> a.type() == ActionType.DECLARE_ATTACK))
            .isEmpty();
    }

    // -------------------------------------------------------------------------
    // Replacement after KO
    // -------------------------------------------------------------------------

    @Test
    void getAvailableActions_awaitingReplacement_returnsBenchOptions() {
        BotEasyStrategy strategy = new BotEasyStrategy(new Random(42));

        InPlayPokemon bench1 = pokemon("bench1", 60, List.of());
        InPlayPokemon bench2 = pokemon("bench2", 80, List.of());
        PlayerBoard botBoard = PlayerBoard.builder()
            .userId(BOT_ID)
            .bench(new ArrayList<>(List.of(bench1, bench2)))
            .build();

        GameContext ctx = context(botBoard);
        ctx.setAwaitingReplacement(true);
        ctx.setAwaitingReplacementPlayerId(BOT_ID);

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions).hasSize(2);
        assertThat(actions).allSatisfy(a ->
            assertThat(a.type()).isEqualTo(ActionType.REPLACE_ACTIVE_AFTER_KO));
    }

    @Test
    void getAvailableActions_awaitingReplacement_noBench_returnsEmpty() {
        BotEasyStrategy strategy = new BotEasyStrategy(new Random(42));

        PlayerBoard botBoard = PlayerBoard.builder().userId(BOT_ID).build();
        GameContext ctx = context(botBoard);
        ctx.setAwaitingReplacement(true);
        ctx.setAwaitingReplacementPlayerId(BOT_ID);

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions).isEmpty();
    }

    // -------------------------------------------------------------------------
    // Prize actions
    // -------------------------------------------------------------------------

    @Test
    void getAvailableActions_awaitingPrize_returnsTakePrize() {
        BotEasyStrategy strategy = new BotEasyStrategy(new Random(42));

        InPlayPokemon active = pokemon("active", 100, List.of());
        PlayerBoard botBoard = board(active);
        GameContext ctx = context(botBoard);
        ctx.setAwaitingPrize(true);
        ctx.setAwaitingPrizePlayerId(BOT_ID);

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions).hasSize(1);
        assertThat(actions.get(0).type()).isEqualTo(ActionType.TAKE_PRIZE);
    }

    @Test
    void getAvailableActions_awaitingPrize_nullPlayer_returnsEmpty() {
        BotEasyStrategy strategy = new BotEasyStrategy(new Random(42));

        InPlayPokemon active = pokemon("active", 100, List.of());
        PlayerBoard botBoard = board(active);
        GameContext ctx = context(botBoard);
        ctx.setAwaitingPrize(true);
        ctx.setAwaitingPrizePlayerId(null);

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions).isEmpty();
    }

    // -------------------------------------------------------------------------
    // Bench selection actions
    // -------------------------------------------------------------------------

    @Test
    void getAvailableActions_awaitingBenchSelection_returnsTargets() {
        BotEasyStrategy strategy = new BotEasyStrategy(new Random(42));

        InPlayPokemon active = pokemon("active", 100, List.of());
        PlayerBoard botBoard = board(active);
        PlayerBoard humanBoard = PlayerBoard.builder()
            .userId(HUMAN_ID)
            .active(pokemon("human-active", 100, List.of()))
            .bench(new ArrayList<>(List.of(
                pokemon("h-bench1", 40, List.of()),
                pokemon("h-bench2", 80, List.of()))))
            .build();

        GameContext ctx = GameContext.builder()
            .gameId(1L).player1Id(HUMAN_ID).player2Id(BOT_ID)
            .currentTurnPlayerId(BOT_ID)
            .board(GameBoard.builder().player1Board(humanBoard).player2Board(botBoard).build())
            .awaitingBenchSelection(true)
            .awaitingBenchSelectionPlayerId(BOT_ID)
            .pendingBenchDamage(PendingBenchDamage.builder().count(1).build())
            .build();

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions).hasSize(1);
        assertThat(actions.get(0).type()).isEqualTo(ActionType.SELECT_BENCH_TARGETS);
    }

    @Test
    void getAvailableActions_awaitingBenchSelection_nullPlayer_returnsEmpty() {
        BotEasyStrategy strategy = new BotEasyStrategy(new Random(42));
        InPlayPokemon active = pokemon("active", 100, List.of());
        PlayerBoard botBoard = board(active);
        GameContext ctx = context(botBoard);
        ctx.setAwaitingBenchSelection(true);
        ctx.setAwaitingBenchSelectionPlayerId(null);

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions).isEmpty();
    }

    // -------------------------------------------------------------------------
    // Attach selection actions
    // -------------------------------------------------------------------------

    @Test
    void getAvailableActions_awaitingAttachSelection_returnsTargets() {
        BotEasyStrategy strategy = new BotEasyStrategy(new Random(42));

        InPlayPokemon bench1 = pokemon("bench1", 40, List.of());
        InPlayPokemon bench2 = pokemon("bench2", 80, List.of());
        PlayerBoard botBoard = PlayerBoard.builder()
            .userId(BOT_ID)
            .active(pokemon("active", 100, List.of()))
            .bench(new ArrayList<>(List.of(bench1, bench2)))
            .build();

        GameContext ctx = context(botBoard);
        ctx.setAwaitingAttachSelection(true);
        ctx.setAwaitingAttachSelectionPlayerId(BOT_ID);
        ctx.setPendingDiscardEnergyAttach(PendingDiscardEnergyAttach.builder().count(2).build());

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions).hasSize(1);
        assertThat(actions.get(0).type()).isEqualTo(ActionType.SELECT_ATTACH_TARGETS);
    }

    @Test
    void getAvailableActions_awaitingAttachSelection_emptyBench_returnsEmpty() {
        BotEasyStrategy strategy = new BotEasyStrategy(new Random(42));

        PlayerBoard botBoard = PlayerBoard.builder()
            .userId(BOT_ID)
            .active(pokemon("active", 100, List.of()))
            .build();

        GameContext ctx = context(botBoard);
        ctx.setAwaitingAttachSelection(true);
        ctx.setAwaitingAttachSelectionPlayerId(BOT_ID);
        ctx.setPendingDiscardEnergyAttach(PendingDiscardEnergyAttach.builder().count(1).build());

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions).isEmpty();
    }

    @Test
    void getAvailableActions_awaitingAttachSelection_nullPlayer_returnsEmpty() {
        BotEasyStrategy strategy = new BotEasyStrategy(new Random(42));
        InPlayPokemon active = pokemon("active", 100, List.of());
        PlayerBoard botBoard = board(active);
        GameContext ctx = context(botBoard);
        ctx.setAwaitingAttachSelection(true);
        ctx.setAwaitingAttachSelectionPlayerId(null);

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions).isEmpty();
    }

    // -------------------------------------------------------------------------
    // Switch selection actions
    // -------------------------------------------------------------------------

    @Test
    void getAvailableActions_awaitingSwitchSelection_returnsHighestHpBench() {
        BotEasyStrategy strategy = new BotEasyStrategy(new Random(42));

        InPlayPokemon bench1 = pokemon("bench1", 40, List.of());
        InPlayPokemon bench2 = pokemon("bench2", 80, List.of());
        PlayerBoard botBoard = PlayerBoard.builder()
            .userId(BOT_ID)
            .active(pokemon("active", 100, List.of()))
            .bench(new ArrayList<>(List.of(bench1, bench2)))
            .build();

        GameContext ctx = context(botBoard);
        ctx.setAwaitingSwitchSelection(true);
        ctx.setAwaitingSwitchPlayerId(BOT_ID);

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions).hasSize(1);
        assertThat(actions.get(0).type()).isEqualTo(ActionType.SELECT_SWITCH_TARGET);
        assertThat(actions.get(0).targetPokemonId()).isEqualTo(bench2.getInstanceId());
    }

    @Test
    void getAvailableActions_awaitingSwitchSelection_allDead_returnsEmpty() {
        BotEasyStrategy strategy = new BotEasyStrategy(new Random(42));

        InPlayPokemon bench1 = pokemon("bench1", 0, List.of());
        bench1.setCurrentHp(0);
        PlayerBoard botBoard = PlayerBoard.builder()
            .userId(BOT_ID)
            .active(pokemon("active", 100, List.of()))
            .bench(new ArrayList<>(List.of(bench1)))
            .build();

        GameContext ctx = context(botBoard);
        ctx.setAwaitingSwitchSelection(true);
        ctx.setAwaitingSwitchPlayerId(BOT_ID);

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions).isEmpty();
    }

    @Test
    void getAvailableActions_awaitingSwitchSelection_nullPlayer_returnsEmpty() {
        BotEasyStrategy strategy = new BotEasyStrategy(new Random(42));
        InPlayPokemon active = pokemon("active", 100, List.of());
        PlayerBoard botBoard = board(active);
        GameContext ctx = context(botBoard);
        ctx.setAwaitingSwitchSelection(true);
        ctx.setAwaitingSwitchPlayerId(null);

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions).isEmpty();
    }

    // -------------------------------------------------------------------------
    // Energy move selection
    // -------------------------------------------------------------------------

    @Test
    void getAvailableActions_awaitingEnergyMove_returnsAction() {
        BotEasyStrategy strategy = new BotEasyStrategy(new Random(42));

        InPlayPokemon active = pokemon("active", 100, List.of());
        active.getAttachedEnergies().add("energy-1");
        InPlayPokemon bench1 = pokemon("bench1", 60, List.of());

        PlayerBoard botBoard = PlayerBoard.builder()
            .userId(BOT_ID)
            .active(active)
            .bench(new ArrayList<>(List.of(bench1)))
            .build();

        GameContext ctx = context(botBoard);
        ctx.setAwaitingEnergyMoveSelection(true);
        ctx.setAwaitingEnergyMovePlayerId(BOT_ID);
        ctx.setPendingEnergyMove(PendingEnergyMove.builder()
            .availableEnergyIndices(new ArrayList<>(List.of(0)))
            .availableTargetInstanceIds(new ArrayList<>(List.of(bench1.getInstanceId())))
            .build());

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions).hasSize(1);
        assertThat(actions.get(0).type()).isEqualTo(ActionType.SELECT_ENERGY_MOVE);
    }

    @Test
    void getAvailableActions_awaitingEnergyMove_invalidIndex_returnsEmpty() {
        BotEasyStrategy strategy = new BotEasyStrategy(new Random(42));

        InPlayPokemon active = pokemon("active", 100, List.of());
        PlayerBoard botBoard = PlayerBoard.builder()
            .userId(BOT_ID)
            .active(active)
            .build();

        GameContext ctx = context(botBoard);
        ctx.setAwaitingEnergyMoveSelection(true);
        ctx.setAwaitingEnergyMovePlayerId(BOT_ID);
        ctx.setPendingEnergyMove(PendingEnergyMove.builder()
            .availableEnergyIndices(new ArrayList<>(List.of(5)))
            .availableTargetInstanceIds(new ArrayList<>(List.of("target")))
            .build());

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions).isEmpty();
    }

    @Test
    void getAvailableActions_awaitingEnergyMove_emptyIndices_returnsEmpty() {
        BotEasyStrategy strategy = new BotEasyStrategy(new Random(42));

        InPlayPokemon active = pokemon("active", 100, List.of());
        PlayerBoard botBoard = PlayerBoard.builder()
            .userId(BOT_ID)
            .active(active)
            .build();

        GameContext ctx = context(botBoard);
        ctx.setAwaitingEnergyMoveSelection(true);
        ctx.setAwaitingEnergyMovePlayerId(BOT_ID);
        ctx.setPendingEnergyMove(PendingEnergyMove.builder()
            .availableEnergyIndices(new ArrayList<>())
            .availableTargetInstanceIds(new ArrayList<>(List.of("target")))
            .build());

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions).isEmpty();
    }

    // -------------------------------------------------------------------------
    // Trainer actions always empty
    // -------------------------------------------------------------------------

    @Test
    void trainerActions_alwaysEmpty() {
        BotEasyStrategy strategy = new BotEasyStrategy(new Random(42));

        InPlayPokemon active = pokemon("active", 100, List.of());
        PlayerBoard botBoard = board(active);
        botBoard.getHand().add("trainer-card");

        GameContext ctx = context(botBoard);
        ctx.getCardLookup().put("trainer-card", Card.builder()
            .id("trainer-card").name("Professor Oak").number("1")
            .supertype("Trainer").subtypes(List.of("Supporter"))
            .build());

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions.stream().filter(a -> a.type() == ActionType.PLAY_SUPPORTER
            || a.type() == ActionType.PLAY_ITEM))
            .isEmpty();
    }

    // -------------------------------------------------------------------------
    // End turn always present
    // -------------------------------------------------------------------------

    @Test
    void getAvailableActions_alwaysContainsEndTurn() {
        BotEasyStrategy strategy = new BotEasyStrategy(new Random(42));

        InPlayPokemon active = pokemon("active", 100, List.of());
        PlayerBoard botBoard = board(active);
        GameContext ctx = context(botBoard);

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions.stream().filter(a -> a.type() == ActionType.END_TURN))
            .hasSize(1);
    }

    // -------------------------------------------------------------------------
    // chooseAction picks from available
    // -------------------------------------------------------------------------

    @Test
    void chooseAction_picksFromAvailableActions() {
        BotEasyStrategy strategy = new BotEasyStrategy(new Random(0));

        InPlayPokemon active = pokemon("active", 100, List.of());
        PlayerBoard botBoard = board(active);
        GameContext ctx = context(botBoard);

        GameAction action = strategy.chooseAction(ctx);
        assertThat(action).isNotNull();
        assertThat(action.type()).isEqualTo(ActionType.END_TURN);
    }

    // -------------------------------------------------------------------------
    // safeBoard returns null for unknown player
    // -------------------------------------------------------------------------

    @Test
    void getAvailableActions_unknownCurrentPlayer_returnsEmpty() {
        BotEasyStrategy strategy = new BotEasyStrategy(new Random(42));

        InPlayPokemon active = pokemon("active", 100, List.of());
        PlayerBoard botBoard = board(active);
        GameContext ctx = context(botBoard);
        ctx.setCurrentTurnPlayerId(999L);

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions).isEmpty();
    }

    // -------------------------------------------------------------------------
    // Negative energy index
    // -------------------------------------------------------------------------

    @Test
    void getAvailableActions_awaitingEnergyMove_negativeIndex_returnsEmpty() {
        BotEasyStrategy strategy = new BotEasyStrategy(new Random(42));

        InPlayPokemon active = pokemon("active", 100, List.of());
        active.getAttachedEnergies().add("energy-1");
        PlayerBoard botBoard = PlayerBoard.builder()
            .userId(BOT_ID)
            .active(active)
            .build();

        GameContext ctx = context(botBoard);
        ctx.setAwaitingEnergyMoveSelection(true);
        ctx.setAwaitingEnergyMovePlayerId(BOT_ID);
        ctx.setPendingEnergyMove(PendingEnergyMove.builder()
            .availableEnergyIndices(new ArrayList<>(List.of(-1)))
            .availableTargetInstanceIds(new ArrayList<>(List.of("target")))
            .build());

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions).isEmpty();
    }

    // ── deckSearchSelectionActions ────────────────────────────────────────────

    @Test
    void getAvailableActions_awaitingDeckSearch_withEligibleCard_returnsSelection() {
        InPlayPokemon active = pokemon("active", 100, List.of());
        PlayerBoard botBoard = board(active);
        GameContext ctx = context(botBoard);
        ctx.setAwaitingDeckSearchSelection(true);
        ctx.setAwaitingDeckSearchPlayerId(BOT_ID);
        ctx.setPendingDeckSearch(
            ar.edu.utn.frc.tup.piii.game.engine.model.PendingDeckSearch.builder()
                .eligibleCardIds(new ArrayList<>(List.of("chosen-card")))
                .build());

        List<GameAction> actions = new BotEasyStrategy().getAvailableActions(ctx);

        assertThat(actions).hasSize(1);
        assertThat(actions.get(0).type()).isEqualTo(ActionType.SELECT_DECK_SEARCH_TARGET);
        assertThat(actions.get(0).cardId()).isEqualTo("chosen-card");
    }

    @Test
    void getAvailableActions_awaitingDeckSearch_emptyEligible_returnsEmptyPickAction() {
        InPlayPokemon active = pokemon("active", 100, List.of());
        PlayerBoard botBoard = board(active);
        GameContext ctx = context(botBoard);
        ctx.setAwaitingDeckSearchSelection(true);
        ctx.setAwaitingDeckSearchPlayerId(BOT_ID);
        ctx.setPendingDeckSearch(
            ar.edu.utn.frc.tup.piii.game.engine.model.PendingDeckSearch.builder()
                .eligibleCardIds(new ArrayList<>())
                .build());

        List<GameAction> actions = new BotEasyStrategy().getAvailableActions(ctx);

        assertThat(actions).hasSize(1);
        assertThat(actions.get(0).cardId()).isEmpty();
    }

    @Test
    void getAvailableActions_awaitingDeckSearch_nullPlayer_returnsEmpty() {
        InPlayPokemon active = pokemon("active", 100, List.of());
        PlayerBoard botBoard = board(active);
        GameContext ctx = context(botBoard);
        ctx.setAwaitingDeckSearchSelection(true);
        ctx.setAwaitingDeckSearchPlayerId(null); // null → deckSearch returns empty
        ctx.setPendingDeckSearch(null);

        List<GameAction> actions = new BotEasyStrategy().getAvailableActions(ctx);
        assertThat(actions).isEmpty();
    }

    @Test
    void getAvailableActions_pokemon_with_blank_evolvesFrom_counted_as_basic() {
        InPlayPokemon active = pokemon("a", 100, List.of());
        PlayerBoard botBoard = board(active);
        GameContext ctx = context(botBoard);
        // Card with blank evolvesFrom should be treated as basic
        ctx.getCardLookup().put("blank-evo", Card.builder()
            .id("blank-evo").name("Blank Evo").supertype("Pokémon")
            .subtypes(List.of("Basic")).evolvesFrom("").build());
        botBoard.getHand().add("blank-evo");

        List<GameAction> actions = new BotEasyStrategy().getAvailableActions(ctx);
        assertThat(actions).anyMatch(a -> a.type() == ActionType.PLAY_BASIC_POKEMON
            && "blank-evo".equals(a.cardId()));
    }

    // -------------------------------------------------------------------------
    // Helpers
    // -------------------------------------------------------------------------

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
