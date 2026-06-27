package ar.edu.utn.frc.tup.piii.game.engine.bot;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.game.engine.ActionType;
import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.DamageType;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PendingEnergyMove;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.StatusCondition;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyKind;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyProfile;
import ar.edu.utn.frc.tup.piii.game.engine.service.EnergyRequirementValidator;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.Random;

import static org.assertj.core.api.Assertions.assertThat;

class BotMediumStrategyTest {

    private static final Long BOT_ID = 2L;
    private static final Long HUMAN_ID = 1L;

    // -------------------------------------------------------------------------
    // Null / empty context
    // -------------------------------------------------------------------------

    @Test
    void getAvailableActions_nullContext_returnsEmpty() {
        BotMediumStrategy strategy = new BotMediumStrategy();
        assertThat(strategy.getAvailableActions(null)).isEmpty();
    }

    @Test
    void getAvailableActions_nullBoard_returnsEmpty() {
        BotMediumStrategy strategy = new BotMediumStrategy();
        GameContext ctx = GameContext.builder().build();
        assertThat(strategy.getAvailableActions(ctx)).isEmpty();
    }

    @Test
    void chooseAction_noActions_returnsEndTurn() {
        BotMediumStrategy strategy = new BotMediumStrategy();
        GameContext ctx = GameContext.builder().build();
        GameAction action = strategy.chooseAction(ctx);
        assertThat(action.type()).isEqualTo(ActionType.END_TURN);
    }

    @Test
    void chooseAction_nullContext_returnsEndTurnWithNullPlayer() {
        BotMediumStrategy strategy = new BotMediumStrategy();
        GameAction action = strategy.chooseAction(null);
        assertThat(action.type()).isEqualTo(ActionType.END_TURN);
        assertThat(action.playerId()).isNull();
    }

    // -------------------------------------------------------------------------
    // Constructors
    // -------------------------------------------------------------------------

    @Test
    void defaultConstructor_createsValidStrategy() {
        BotMediumStrategy strategy = new BotMediumStrategy();
        assertThat(strategy).isNotNull();
    }

    @Test
    void singleArgConstructor_createsValidStrategy() {
        BotMediumStrategy strategy = new BotMediumStrategy(new Random(42));
        assertThat(strategy).isNotNull();
    }

    @Test
    void threeArgConstructor_createsValidStrategy() {
        BotMediumStrategy strategy = new BotMediumStrategy(
            new Random(42),
            new EnergyRequirementValidator(),
            new ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry(List.of()));
        assertThat(strategy).isNotNull();
        assertThat(strategy.getEnergyRequirementValidator()).isNotNull();
    }

    // -------------------------------------------------------------------------
    // attachEnergyActions: progress-based heuristic
    // -------------------------------------------------------------------------

    @Test
    void attachEnergy_progressingEnergy_attachesToActive() {
        BotMediumStrategy strategy = new BotMediumStrategy(new Random(42));

        InPlayPokemon active = pokemon("active", 100,
            List.of(attack("Flamethrower", List.of("Fire", "Fire"))));

        PlayerBoard botBoard = board(active);
        botBoard.getHand().add("fire-energy");

        GameContext ctx = context(botBoard);
        registerEnergy(ctx, "fire-energy", "Fire");

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        List<GameAction> attachActions = actions.stream()
            .filter(a -> a.type() == ActionType.ATTACH_ENERGY).toList();

        assertThat(attachActions).hasSize(1);
        assertThat(attachActions.get(0).targetPokemonId()).isEqualTo(active.getInstanceId());
    }

    @Test
    void attachEnergy_energyAlreadyAttached_skips() {
        BotMediumStrategy strategy = new BotMediumStrategy(new Random(42));

        InPlayPokemon active = pokemon("active", 100,
            List.of(attack("Flamethrower", List.of("Fire", "Fire"))));
        PlayerBoard botBoard = board(active);
        botBoard.getHand().add("fire-energy");

        GameContext ctx = context(botBoard);
        ctx.setEnergyAttachedThisTurn(true);
        registerEnergy(ctx, "fire-energy", "Fire");

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions.stream().filter(a -> a.type() == ActionType.ATTACH_ENERGY)).isEmpty();
    }

    @Test
    void attachEnergy_activeAtCap_noAttach() {
        BotMediumStrategy strategy = new BotMediumStrategy(new Random(42));

        InPlayPokemon active = pokemon("active", 100,
            List.of(attack("Flamethrower", List.of("Fire", "Fire"))));
        active.getAttachedEnergies().addAll(List.of("fire-1", "fire-2"));

        PlayerBoard botBoard = board(active);
        botBoard.getHand().add("fire-energy");

        GameContext ctx = context(botBoard);
        registerEnergy(ctx, "fire-energy", "Fire");

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions.stream().filter(a -> a.type() == ActionType.ATTACH_ENERGY)).isEmpty();
    }

    @Test
    void attachEnergy_noActiveAttacks_noAttach() {
        BotMediumStrategy strategy = new BotMediumStrategy(new Random(42));

        InPlayPokemon active = pokemon("active", 100, List.of());
        PlayerBoard botBoard = board(active);
        botBoard.getHand().add("fire-energy");

        GameContext ctx = context(botBoard);
        registerEnergy(ctx, "fire-energy", "Fire");

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions.stream().filter(a -> a.type() == ActionType.ATTACH_ENERGY)).isEmpty();
    }

    @Test
    void attachEnergy_noActive_noAttach() {
        BotMediumStrategy strategy = new BotMediumStrategy(new Random(42));

        PlayerBoard botBoard = PlayerBoard.builder().userId(BOT_ID).build();
        botBoard.getHand().add("fire-energy");

        GameContext ctx = context(botBoard);
        registerEnergy(ctx, "fire-energy", "Fire");

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions.stream().filter(a -> a.type() == ActionType.ATTACH_ENERGY)).isEmpty();
    }

    @Test
    void attachEnergy_noProgressingEnergy_noAttach() {
        BotMediumStrategy strategy = new BotMediumStrategy(new Random(42));

        // Active needs Metal but only Water is in hand
        InPlayPokemon active = pokemon("active", 100,
            List.of(attack("Metal Claw", List.of("Metal", "Metal"))));
        active.getAttachedEnergies().addAll(List.of("metal-1", "metal-2"));

        PlayerBoard botBoard = board(active);
        botBoard.getHand().add("water-energy");

        GameContext ctx = context(botBoard);
        registerEnergy(ctx, "water-energy", "Water");

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions.stream().filter(a -> a.type() == ActionType.ATTACH_ENERGY)).isEmpty();
    }

    @Test
    void attachEnergy_nullEnergyProfiles_noAttach() {
        BotMediumStrategy strategy = new BotMediumStrategy(new Random(42));

        InPlayPokemon active = pokemon("active", 100,
            List.of(attack("Flamethrower", List.of("Fire"))));
        PlayerBoard botBoard = board(active);
        botBoard.getHand().add("fire-energy");

        GameContext ctx = context(botBoard);
        ctx.getCardLookup().put("fire-energy", Card.builder()
            .id("fire-energy").name("Fire Energy").supertype("Energy").types(List.of("Fire")).build());
        ctx.setEnergyProfileLookup(null);

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions.stream().filter(a -> a.type() == ActionType.ATTACH_ENERGY)).isEmpty();
    }

    @Test
    void attachEnergy_energyNotInProfiles_skipped() {
        BotMediumStrategy strategy = new BotMediumStrategy(new Random(42));

        InPlayPokemon active = pokemon("active", 100,
            List.of(attack("Flamethrower", List.of("Fire"))));
        PlayerBoard botBoard = board(active);
        botBoard.getHand().add("fire-energy");

        GameContext ctx = context(botBoard);
        ctx.getCardLookup().put("fire-energy", Card.builder()
            .id("fire-energy").name("Fire Energy").supertype("Energy").types(List.of("Fire")).build());
        // Don't register in energyProfileLookup

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions.stream().filter(a -> a.type() == ActionType.ATTACH_ENERGY)).isEmpty();
    }

    @Test
    void attachEnergy_nonEnergyCardInHand_ignored() {
        BotMediumStrategy strategy = new BotMediumStrategy(new Random(42));

        InPlayPokemon active = pokemon("active", 100,
            List.of(attack("Flamethrower", List.of("Fire"))));
        PlayerBoard botBoard = board(active);
        botBoard.getHand().add("trainer-card");

        GameContext ctx = context(botBoard);
        ctx.getCardLookup().put("trainer-card", Card.builder()
            .id("trainer-card").name("Potion").supertype("Trainer").build());

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions.stream().filter(a -> a.type() == ActionType.ATTACH_ENERGY)).isEmpty();
    }

    // -------------------------------------------------------------------------
    // isAtAttachCap
    // -------------------------------------------------------------------------

    @Test
    void isAtAttachCap_noCostAttacks_returnsTrue() {
        BotMediumStrategy strategy = new BotMediumStrategy(new Random(42));
        InPlayPokemon p = pokemon("p", 100, List.of(attack("Free Attack", List.of())));
        assertThat(strategy.isAtAttachCap(p)).isTrue();
    }

    @Test
    void isAtAttachCap_belowCap_returnsFalse() {
        BotMediumStrategy strategy = new BotMediumStrategy(new Random(42));
        InPlayPokemon p = pokemon("p", 100, List.of(attack("Slash", List.of("Fire", "Fire"))));
        p.getAttachedEnergies().add("e1");
        assertThat(strategy.isAtAttachCap(p)).isFalse();
    }

    @Test
    void isAtAttachCap_atCap_returnsTrue() {
        BotMediumStrategy strategy = new BotMediumStrategy(new Random(42));
        InPlayPokemon p = pokemon("p", 100, List.of(attack("Slash", List.of("Fire", "Fire"))));
        p.getAttachedEnergies().addAll(List.of("e1", "e2"));
        assertThat(strategy.isAtAttachCap(p)).isTrue();
    }

    // -------------------------------------------------------------------------
    // progressGain
    // -------------------------------------------------------------------------

    @Test
    void progressGain_progressingEnergy_returnsPositive() {
        BotMediumStrategy strategy = new BotMediumStrategy(new Random(42));

        InPlayPokemon target = pokemon("target", 100,
            List.of(attack("Flamethrower", List.of("Fire", "Fire"))));

        GameContext ctx = context(board(target));
        registerEnergy(ctx, "fire-energy", "Fire");

        int gain = strategy.progressGain(ctx, target, "fire-energy");
        assertThat(gain).isPositive();
    }

    // -------------------------------------------------------------------------
    // Attack actions: KO priority & highest damage
    // -------------------------------------------------------------------------

    @Test
    void attackActions_koAttackPrioritized() {
        BotMediumStrategy strategy = new BotMediumStrategy(new Random(42));

        InPlayPokemon active = pokemon("active", 100, List.of(
            attack("Scratch", List.of("Colorless")),
            attack("Mega Punch", List.of("Colorless"))
        ));
        active.getAttacks().get(0).setBaseDamage(10);
        active.getAttacks().get(1).setBaseDamage(50);
        active.getAttachedEnergies().add("e1");

        PlayerBoard botBoard = board(active);
        PlayerBoard humanBoard = PlayerBoard.builder()
            .userId(HUMAN_ID)
            .active(pokemon("human", 40, List.of()))
            .build();

        GameContext ctx = GameContext.builder()
            .gameId(1L).player1Id(HUMAN_ID).player2Id(BOT_ID)
            .currentTurnPlayerId(BOT_ID)
            .board(GameBoard.builder().player1Board(humanBoard).player2Board(botBoard).build())
            .build();
        registerEnergy(ctx, "e1", "Fire");

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        List<GameAction> attacks = actions.stream()
            .filter(a -> a.type() == ActionType.DECLARE_ATTACK).toList();

        // Medium should return exactly 1 attack (the best one)
        assertThat(attacks).hasSize(1);
        assertThat(attacks.get(0).attackName()).isEqualTo("Mega Punch");
    }

    @Test
    void attackActions_noKoAvailable_picksHighestDamage() {
        BotMediumStrategy strategy = new BotMediumStrategy(new Random(42));

        InPlayPokemon active = pokemon("active", 100, List.of(
            attack("Scratch", List.of("Colorless")),
            attack("Mega Punch", List.of("Colorless"))
        ));
        active.getAttacks().get(0).setBaseDamage(10);
        active.getAttacks().get(1).setBaseDamage(50);
        active.getAttachedEnergies().add("e1");

        PlayerBoard botBoard = board(active);
        GameContext ctx = context(botBoard);
        registerEnergy(ctx, "e1", "Fire");

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        List<GameAction> attacks = actions.stream()
            .filter(a -> a.type() == ActionType.DECLARE_ATTACK).toList();

        assertThat(attacks).hasSize(1);
        assertThat(attacks.get(0).attackName()).isEqualTo("Mega Punch");
    }

    @Test
    void attackActions_asleep_noAttack() {
        BotMediumStrategy strategy = new BotMediumStrategy(new Random(42));

        InPlayPokemon active = pokemon("active", 100,
            List.of(attack("Scratch", List.of("Colorless"))));
        active.getAttachedEnergies().add("e1");
        active.getStatusConditions().add(StatusCondition.ASLEEP);

        PlayerBoard botBoard = board(active);
        GameContext ctx = context(botBoard);
        registerEnergy(ctx, "e1", "Fire");

        List<GameAction> attacks = strategy.getAvailableActions(ctx).stream()
            .filter(a -> a.type() == ActionType.DECLARE_ATTACK).toList();
        assertThat(attacks).isEmpty();
    }

    @Test
    void attackActions_paralyzed_noAttack() {
        BotMediumStrategy strategy = new BotMediumStrategy(new Random(42));

        InPlayPokemon active = pokemon("active", 100,
            List.of(attack("Scratch", List.of("Colorless"))));
        active.getAttachedEnergies().add("e1");
        active.getStatusConditions().add(StatusCondition.PARALYZED);

        PlayerBoard botBoard = board(active);
        GameContext ctx = context(botBoard);
        registerEnergy(ctx, "e1", "Fire");

        List<GameAction> attacks = strategy.getAvailableActions(ctx).stream()
            .filter(a -> a.type() == ActionType.DECLARE_ATTACK).toList();
        assertThat(attacks).isEmpty();
    }

    @Test
    void attackActions_firstTurnBlocked_noAttack() {
        BotMediumStrategy strategy = new BotMediumStrategy(new Random(42));

        InPlayPokemon active = pokemon("active", 100,
            List.of(attack("Scratch", List.of("Colorless"))));
        active.getAttachedEnergies().add("e1");

        PlayerBoard botBoard = board(active);
        GameContext ctx = context(botBoard);
        ctx.setFirstTurnAttackBlocked(true);
        registerEnergy(ctx, "e1", "Fire");

        List<GameAction> attacks = strategy.getAvailableActions(ctx).stream()
            .filter(a -> a.type() == ActionType.DECLARE_ATTACK).toList();
        assertThat(attacks).isEmpty();
    }

    // -------------------------------------------------------------------------
    // Replacement: MEDIUM picks highest HP
    // -------------------------------------------------------------------------

    @Test
    void replacementActions_picksHighestHp() {
        BotMediumStrategy strategy = new BotMediumStrategy(new Random(42));

        InPlayPokemon bench1 = pokemon("bench1", 40, List.of());
        InPlayPokemon bench2 = pokemon("bench2", 100, List.of());
        InPlayPokemon bench3 = pokemon("bench3", 70, List.of());

        PlayerBoard botBoard = PlayerBoard.builder()
            .userId(BOT_ID)
            .bench(new ArrayList<>(List.of(bench1, bench2, bench3)))
            .build();

        GameContext ctx = context(botBoard);
        ctx.setAwaitingReplacement(true);
        ctx.setAwaitingReplacementPlayerId(BOT_ID);

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions).hasSize(1);
        assertThat(actions.get(0).targetPokemonId()).isEqualTo(bench2.getInstanceId());
    }

    @Test
    void replacementActions_allDead_returnsEmpty() {
        BotMediumStrategy strategy = new BotMediumStrategy(new Random(42));

        InPlayPokemon bench1 = pokemon("bench1", 0, List.of());
        bench1.setCurrentHp(0);

        PlayerBoard botBoard = PlayerBoard.builder()
            .userId(BOT_ID)
            .bench(new ArrayList<>(List.of(bench1)))
            .build();

        GameContext ctx = context(botBoard);
        ctx.setAwaitingReplacement(true);
        ctx.setAwaitingReplacementPlayerId(BOT_ID);

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions).isEmpty();
    }

    // -------------------------------------------------------------------------
    // Bench selection, attach selection, switch, prize, energy move
    // -------------------------------------------------------------------------

    @Test
    void benchSelectionActions_nullPlayerId_returnsEmpty() {
        BotMediumStrategy strategy = new BotMediumStrategy(new Random(42));
        InPlayPokemon active = pokemon("active", 100, List.of());
        PlayerBoard botBoard = board(active);
        GameContext ctx = context(botBoard);
        ctx.setAwaitingBenchSelection(true);
        ctx.setAwaitingBenchSelectionPlayerId(null);

        assertThat(strategy.getAvailableActions(ctx)).isEmpty();
    }

    @Test
    void benchSelectionActions_nullPending_returnsEmpty() {
        BotMediumStrategy strategy = new BotMediumStrategy(new Random(42));
        InPlayPokemon active = pokemon("active", 100, List.of());
        PlayerBoard botBoard = board(active);
        GameContext ctx = context(botBoard);
        ctx.setAwaitingBenchSelection(true);
        ctx.setAwaitingBenchSelectionPlayerId(BOT_ID);
        ctx.setPendingBenchDamage(null);

        assertThat(strategy.getAvailableActions(ctx)).isEmpty();
    }

    @Test
    void attachSelectionActions_nullPlayerId_returnsEmpty() {
        BotMediumStrategy strategy = new BotMediumStrategy(new Random(42));
        InPlayPokemon active = pokemon("active", 100, List.of());
        PlayerBoard botBoard = board(active);
        GameContext ctx = context(botBoard);
        ctx.setAwaitingAttachSelection(true);
        ctx.setAwaitingAttachSelectionPlayerId(null);

        assertThat(strategy.getAvailableActions(ctx)).isEmpty();
    }

    @Test
    void attachSelectionActions_nullPending_returnsEmpty() {
        BotMediumStrategy strategy = new BotMediumStrategy(new Random(42));
        InPlayPokemon active = pokemon("active", 100, List.of());
        PlayerBoard botBoard = board(active);
        GameContext ctx = context(botBoard);
        ctx.setAwaitingAttachSelection(true);
        ctx.setAwaitingAttachSelectionPlayerId(BOT_ID);
        ctx.setPendingDiscardEnergyAttach(null);

        assertThat(strategy.getAvailableActions(ctx)).isEmpty();
    }

    @Test
    void switchSelectionActions_nullPlayerId_returnsEmpty() {
        BotMediumStrategy strategy = new BotMediumStrategy(new Random(42));
        InPlayPokemon active = pokemon("active", 100, List.of());
        PlayerBoard botBoard = board(active);
        GameContext ctx = context(botBoard);
        ctx.setAwaitingSwitchSelection(true);
        ctx.setAwaitingSwitchPlayerId(null);

        assertThat(strategy.getAvailableActions(ctx)).isEmpty();
    }

    @Test
    void prizeActions_nullPlayer_returnsEmpty() {
        BotMediumStrategy strategy = new BotMediumStrategy(new Random(42));
        InPlayPokemon active = pokemon("active", 100, List.of());
        PlayerBoard botBoard = board(active);
        GameContext ctx = context(botBoard);
        ctx.setAwaitingPrize(true);
        ctx.setAwaitingPrizePlayerId(null);

        assertThat(strategy.getAvailableActions(ctx)).isEmpty();
    }

    @Test
    void prizeActions_validPlayer_returnsTakePrize() {
        BotMediumStrategy strategy = new BotMediumStrategy(new Random(42));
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
    void energyMoveSelectionActions_picksHighestHpTarget() {
        BotMediumStrategy strategy = new BotMediumStrategy(new Random(42));

        InPlayPokemon active = pokemon("active", 100, List.of());
        active.getAttachedEnergies().add("energy-1");
        InPlayPokemon bench1 = pokemon("bench1", 40, List.of());
        InPlayPokemon bench2 = pokemon("bench2", 80, List.of());

        PlayerBoard botBoard = PlayerBoard.builder()
            .userId(BOT_ID)
            .active(active)
            .bench(new ArrayList<>(List.of(bench1, bench2)))
            .build();

        GameContext ctx = context(botBoard);
        ctx.setAwaitingEnergyMoveSelection(true);
        ctx.setAwaitingEnergyMovePlayerId(BOT_ID);
        ctx.setPendingEnergyMove(PendingEnergyMove.builder()
            .availableEnergyIndices(new ArrayList<>(List.of(0)))
            .availableTargetInstanceIds(new ArrayList<>(List.of(
                bench1.getInstanceId(), bench2.getInstanceId())))
            .build());

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions).hasSize(1);
        assertThat(actions.get(0).type()).isEqualTo(ActionType.SELECT_ENERGY_MOVE);
        String targetId = (String) actions.get(0).extra().get("targetPokemonId");
        assertThat(targetId).isEqualTo(bench2.getInstanceId());
    }

    @Test
    void energyMoveSelectionActions_nullPending_returnsEmpty() {
        BotMediumStrategy strategy = new BotMediumStrategy(new Random(42));
        InPlayPokemon active = pokemon("active", 100, List.of());
        PlayerBoard botBoard = board(active);
        GameContext ctx = context(botBoard);
        ctx.setAwaitingEnergyMoveSelection(true);
        ctx.setAwaitingEnergyMovePlayerId(BOT_ID);
        ctx.setPendingEnergyMove(null);

        assertThat(strategy.getAvailableActions(ctx)).isEmpty();
    }

    @Test
    void energyMoveSelectionActions_invalidIndex_returnsEmpty() {
        BotMediumStrategy strategy = new BotMediumStrategy(new Random(42));

        InPlayPokemon active = pokemon("active", 100, List.of());
        PlayerBoard botBoard = PlayerBoard.builder()
            .userId(BOT_ID).active(active).build();

        GameContext ctx = context(botBoard);
        ctx.setAwaitingEnergyMoveSelection(true);
        ctx.setAwaitingEnergyMovePlayerId(BOT_ID);
        ctx.setPendingEnergyMove(PendingEnergyMove.builder()
            .availableEnergyIndices(new ArrayList<>(List.of(5)))
            .availableTargetInstanceIds(new ArrayList<>(List.of("target")))
            .build());

        assertThat(strategy.getAvailableActions(ctx)).isEmpty();
    }

    // -------------------------------------------------------------------------
    // Trainer actions always empty for MEDIUM
    // -------------------------------------------------------------------------

    @Test
    void trainerActions_alwaysEmpty() {
        BotMediumStrategy strategy = new BotMediumStrategy(new Random(42));
        InPlayPokemon active = pokemon("active", 100, List.of());
        PlayerBoard botBoard = board(active);
        GameContext ctx = context(botBoard);

        List<GameAction> result = strategy.trainerActions(ctx, botBoard, BOT_ID);
        assertThat(result).isEmpty();
    }

    // -------------------------------------------------------------------------
    // End turn always present
    // -------------------------------------------------------------------------

    @Test
    void getAvailableActions_alwaysContainsEndTurn() {
        BotMediumStrategy strategy = new BotMediumStrategy(new Random(42));
        InPlayPokemon active = pokemon("active", 100, List.of());
        PlayerBoard botBoard = board(active);
        GameContext ctx = context(botBoard);

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions.stream().filter(a -> a.type() == ActionType.END_TURN)).hasSize(1);
    }

    // -------------------------------------------------------------------------
    // Unknown player returns empty
    // -------------------------------------------------------------------------

    @Test
    void getAvailableActions_unknownCurrentPlayer_returnsEmpty() {
        BotMediumStrategy strategy = new BotMediumStrategy(new Random(42));
        InPlayPokemon active = pokemon("active", 100, List.of());
        PlayerBoard botBoard = board(active);
        GameContext ctx = context(botBoard);
        ctx.setCurrentTurnPlayerId(999L);

        assertThat(strategy.getAvailableActions(ctx)).isEmpty();
    }

    // -------------------------------------------------------------------------
    // Play basic
    // -------------------------------------------------------------------------

    @Test
    void playBasicActions_basicPokemon_added() {
        BotMediumStrategy strategy = new BotMediumStrategy(new Random(42));

        InPlayPokemon active = pokemon("active", 100, List.of());
        PlayerBoard botBoard = board(active);
        botBoard.getHand().add("basic-card");

        GameContext ctx = context(botBoard);
        ctx.getCardLookup().put("basic-card", Card.builder()
            .id("basic-card").name("Pikachu").number("1")
            .supertype("Pokemon").subtypes(List.of("Basic"))
            .build());

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions.stream().filter(a -> a.type() == ActionType.PLAY_BASIC_POKEMON))
            .hasSize(1);
    }

    @Test
    void playBasicActions_benchFull_noPlayActions() {
        BotMediumStrategy strategy = new BotMediumStrategy(new Random(42));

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
            .supertype("Pokemon").subtypes(List.of("Basic"))
            .build());

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions.stream().filter(a -> a.type() == ActionType.PLAY_BASIC_POKEMON))
            .isEmpty();
    }

    // ── deckSearchSelectionActions ─────────────────────────────────────────────

    @Test
    void getAvailableActions_awaitingDeckSearch_withEligibleCard_returnsSelection() {
        BotMediumStrategy strategy = new BotMediumStrategy(new Random(42));
        InPlayPokemon active = pokemon("active", 100, List.of());
        PlayerBoard botBoard = board(active);
        GameContext ctx = context(botBoard);
        ctx.setAwaitingDeckSearchSelection(true);
        ctx.setAwaitingDeckSearchPlayerId(BOT_ID);
        ctx.setPendingDeckSearch(
            ar.edu.utn.frc.tup.piii.game.engine.model.PendingDeckSearch.builder()
                .eligibleCardIds(new ArrayList<>(List.of("xy1-1")))
                .build());

        List<GameAction> actions = strategy.getAvailableActions(ctx);

        assertThat(actions).hasSize(1);
        assertThat(actions.get(0).type()).isEqualTo(ActionType.SELECT_DECK_SEARCH_TARGET);
        assertThat(actions.get(0).cardId()).isEqualTo("xy1-1");
    }

    @Test
    void getAvailableActions_awaitingDeckSearch_emptyEligible_picksEmptyString() {
        BotMediumStrategy strategy = new BotMediumStrategy(new Random(42));
        InPlayPokemon active = pokemon("active", 100, List.of());
        PlayerBoard botBoard = board(active);
        GameContext ctx = context(botBoard);
        ctx.setAwaitingDeckSearchSelection(true);
        ctx.setAwaitingDeckSearchPlayerId(BOT_ID);
        ctx.setPendingDeckSearch(
            ar.edu.utn.frc.tup.piii.game.engine.model.PendingDeckSearch.builder()
                .eligibleCardIds(new ArrayList<>())
                .build());

        List<GameAction> actions = strategy.getAvailableActions(ctx);

        assertThat(actions).hasSize(1);
        assertThat(actions.get(0).cardId()).isEmpty();
    }

    @Test
    void getAvailableActions_awaitingDeckSearch_nullPending_returnsEmpty() {
        BotMediumStrategy strategy = new BotMediumStrategy(new Random(42));
        InPlayPokemon active = pokemon("active", 100, List.of());
        GameContext ctx = context(board(active));
        ctx.setAwaitingDeckSearchSelection(true);
        ctx.setAwaitingDeckSearchPlayerId(null);
        ctx.setPendingDeckSearch(null);

        assertThat(strategy.getAvailableActions(ctx)).isEmpty();
    }

    // ── benchSelectionActions (happy path) ─────────────────────────────────────

    @Test
    void benchSelectionActions_picksLowestHpBench() {
        BotMediumStrategy strategy = new BotMediumStrategy(new Random(42));
        InPlayPokemon active = pokemon("active", 100, List.of());
        PlayerBoard botBoard = board(active);
        GameContext ctx = context(botBoard);

        // Opponent board with two bench pokemon
        InPlayPokemon low = pokemon("low", 30, List.of());
        InPlayPokemon high = pokemon("high", 80, List.of());
        ctx.getPlayerBoard(HUMAN_ID).getBench().add(low);
        ctx.getPlayerBoard(HUMAN_ID).getBench().add(high);

        ctx.setAwaitingBenchSelection(true);
        ctx.setAwaitingBenchSelectionPlayerId(BOT_ID);
        ctx.setPendingBenchDamage(
            ar.edu.utn.frc.tup.piii.game.engine.model.PendingBenchDamage.builder()
                .count(1)
                .build());

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions).hasSize(1);
        assertThat(actions.get(0).type()).isEqualTo(ActionType.SELECT_BENCH_TARGETS);
        @SuppressWarnings("unchecked")
        var selected = (List<String>) actions.get(0).extra().get("selectedInstanceIds");
        assertThat(selected).containsExactly(low.getInstanceId());
    }

    // ── attachSelectionActions (happy path) ────────────────────────────────────

    @Test
    void attachSelectionActions_picksLowestHpBench() {
        BotMediumStrategy strategy = new BotMediumStrategy(new Random(42));
        InPlayPokemon active = pokemon("active", 100, List.of());
        InPlayPokemon benchLow = pokemon("bench-low", 20, List.of());
        InPlayPokemon benchHigh = pokemon("bench-high", 90, List.of());
        PlayerBoard botBoard = board(active, benchLow, benchHigh);
        GameContext ctx = context(botBoard);
        ctx.setAwaitingAttachSelection(true);
        ctx.setAwaitingAttachSelectionPlayerId(BOT_ID);
        ctx.setPendingDiscardEnergyAttach(
            ar.edu.utn.frc.tup.piii.game.engine.model.PendingDiscardEnergyAttach.builder()
                .count(1)
                .build());

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions).hasSize(1);
        assertThat(actions.get(0).type()).isEqualTo(ActionType.SELECT_ATTACH_TARGETS);
        @SuppressWarnings("unchecked")
        var selected = (List<String>) actions.get(0).extra().get("selectedInstanceIds");
        assertThat(selected).containsExactly(benchLow.getInstanceId());
    }

    // ── attackActions: no opponent active ─────────────────────────────────────

    @Test
    void attackActions_nullOpponentActive_noAttackActions() {
        BotMediumStrategy strategy = new BotMediumStrategy(new Random(42));
        AttackDefinition atk = attack("Tackle", List.of());
        InPlayPokemon active = pokemon("active", 100, List.of(atk));
        PlayerBoard botBoard = board(active);
        GameContext ctx = context(botBoard);
        // Remove human active
        ctx.getPlayerBoard(HUMAN_ID).setActive(null);

        List<GameAction> actions = strategy.getAvailableActions(ctx);
        assertThat(actions.stream().filter(a -> a.type() == ActionType.DECLARE_ATTACK)).isEmpty();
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
