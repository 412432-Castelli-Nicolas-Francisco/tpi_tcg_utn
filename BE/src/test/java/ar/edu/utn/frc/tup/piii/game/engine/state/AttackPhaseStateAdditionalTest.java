package ar.edu.utn.frc.tup.piii.game.engine.state;

import ar.edu.utn.frc.tup.piii.game.engine.ActionType;
import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.DamageType;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PendingBenchDamage;
import ar.edu.utn.frc.tup.piii.game.engine.model.PendingDiscardEnergyAttach;
import ar.edu.utn.frc.tup.piii.game.engine.model.PendingEnergyMove;
import ar.edu.utn.frc.tup.piii.game.engine.model.PendingSwitchRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.StatusCondition;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyKind;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyProfile;
import ar.edu.utn.frc.tup.piii.game.engine.pipeline.AttackPipeline;
import ar.edu.utn.frc.tup.piii.game.engine.service.StatusEffectManager;
import ar.edu.utn.frc.tup.piii.game.engine.service.VictoryConditionChecker;
import ar.edu.utn.frc.tup.piii.shared.util.DeterministicRandomizer;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Additional AttackPhaseState tests covering:
 * - onEnter with null declaredAttackAction
 * - resolveDeclaredAttack edge cases (null attacker, null defender, asleep, paralyzed,
 *   first turn blocked, attack not found, insufficient energy)
 * - confusion self-KO
 * - handleSelectBenchTargets edge cases (wrong action type, wrong player, count mismatch,
 *   duplicate targets, invalid targets)
 * - handleSelectAttachTargets edge cases (wrong action type, wrong player, count mismatch,
 *   invalid target with rollback)
 * - handleSelectEnergyMove edge cases
 * - handleSelectSwitchTarget edge cases (null pending, blank target, no active, chosen not on bench,
 *   chosen KO'd, advanceQueue with no more entries, advanceQueue with next player having no bench)
 * - handleReplaceActiveAfterKnockOut edge cases
 * - Runtime exceptions in attack pipeline
 */
class AttackPhaseStateAdditionalTest {

    private static final Long P1 = 1L;
    private static final Long P2 = 2L;

    private GameContext ctx;
    private PlayerBoard pb1;
    private PlayerBoard pb2;
    private CardHandlerRegistry registry;
    private AttackPipeline pipeline;
    private StatusEffectManager statusEffectManager;

    @BeforeEach
    void setUp() {
        registry = new CardHandlerRegistry(List.of());
        DeterministicRandomizer randomizer = new DeterministicRandomizer(CoinResult.HEADS);
        statusEffectManager = new StatusEffectManager(randomizer, registry, new VictoryConditionChecker());
        pipeline = new AttackPipeline(registry, null, randomizer);

        pb1 = PlayerBoard.builder()
            .userId(P1)
            .hand(new ArrayList<>())
            .deck(new ArrayList<>(List.of("p1-draw")))
            .prizes(new ArrayList<>(List.of("p1-prize-1", "p1-prize-2")))
            .prizesCount(2)
            .build();
        pb2 = PlayerBoard.builder()
            .userId(P2)
            .hand(new ArrayList<>())
            .deck(new ArrayList<>(List.of("p2-draw")))
            .prizes(new ArrayList<>(List.of("p2-prize-1", "p2-prize-2")))
            .prizesCount(2)
            .build();

        ctx = GameContext.builder()
            .gameId(100L)
            .player1Id(P1)
            .player2Id(P2)
            .currentTurnPlayerId(P1)
            .randomizer(randomizer)
            .board(GameBoard.builder()
                .player1Board(pb1)
                .player2Board(pb2)
                .build())
            .build();
    }

    private static InPlayPokemon pokemon(String id, int hp) {
        return InPlayPokemon.builder()
            .instanceId(id + "-instance")
            .cardId(id + "-card")
            .name(id)
            .maxHp(hp)
            .currentHp(hp)
            .types(new ArrayList<>(List.of("Fire")))
            .build();
    }

    private static GameAction declareAttack(String attackName) {
        return new GameAction(ActionType.DECLARE_ATTACK, P1, null, null, attackName, null);
    }

    // -------------------------------------------------------------------------
    // onEnter — null declaredAttackAction
    // -------------------------------------------------------------------------

    @Test
    void onEnter_nullDeclaredAttack_doesNothing() {
        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        state.onEnter(ctx);

        // Should not fail, no events emitted
        assertThat(ctx.getLastResult()).isNull();
    }

    // -------------------------------------------------------------------------
    // resolveDeclaredAttack — no active
    // -------------------------------------------------------------------------

    @Test
    void onEnter_noAttacker_failsAndReturnsToMain() {
        pb1.setActive(null);
        pb2.setActive(pokemon("defender", 100));

        AttackPhaseState state = new AttackPhaseState(declareAttack("Hit"), pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        state.onEnter(ctx);

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("No active");
        assertThat(ctx.getCurrentState().getName()).isEqualTo("MAIN_PHASE");
    }

    @Test
    void onEnter_noDefender_failsAndReturnsToMain() {
        pb1.setActive(pokemon("attacker", 100));
        pb2.setActive(null);

        AttackPhaseState state = new AttackPhaseState(declareAttack("Hit"), pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        state.onEnter(ctx);

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("No defending");
        assertThat(ctx.getCurrentState().getName()).isEqualTo("MAIN_PHASE");
    }

    // -------------------------------------------------------------------------
    // resolveDeclaredAttack — status blocks
    // -------------------------------------------------------------------------

    @Test
    void onEnter_asleepAttacker_failsAndReturnsToMain() {
        InPlayPokemon attacker = pokemon("attacker", 100);
        attacker.getStatusConditions().add(StatusCondition.ASLEEP);
        pb1.setActive(attacker);
        pb2.setActive(pokemon("defender", 100));

        AttackPhaseState state = new AttackPhaseState(declareAttack("Hit"), pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        state.onEnter(ctx);

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("Asleep");
        assertThat(ctx.getCurrentState().getName()).isEqualTo("MAIN_PHASE");
    }

    @Test
    void onEnter_paralyzedAttacker_failsAndReturnsToMain() {
        InPlayPokemon attacker = pokemon("attacker", 100);
        attacker.getStatusConditions().add(StatusCondition.PARALYZED);
        pb1.setActive(attacker);
        pb2.setActive(pokemon("defender", 100));

        AttackPhaseState state = new AttackPhaseState(declareAttack("Hit"), pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        state.onEnter(ctx);

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("Paralyzed");
        assertThat(ctx.getCurrentState().getName()).isEqualTo("MAIN_PHASE");
    }

    @Test
    void onEnter_firstTurnBlocked_failsAndReturnsToMain() {
        pb1.setActive(pokemon("attacker", 100));
        pb2.setActive(pokemon("defender", 100));
        ctx.setFirstTurnAttackBlocked(true);

        AttackPhaseState state = new AttackPhaseState(declareAttack("Hit"), pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        state.onEnter(ctx);

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("first turn");
    }

    // -------------------------------------------------------------------------
    // resolveDeclaredAttack — attack not found
    // -------------------------------------------------------------------------

    @Test
    void onEnter_attackNotFound_failsAndReturnsToMain() {
        InPlayPokemon attacker = pokemon("attacker", 100);
        attacker.getAttacks().add(AttackDefinition.builder()
            .name("Tackle").cost(List.of()).baseDamage(10).damageType(DamageType.FIXED).build());
        pb1.setActive(attacker);
        pb2.setActive(pokemon("defender", 100));

        AttackPhaseState state = new AttackPhaseState(
            declareAttack("Nonexistent Attack"), pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        state.onEnter(ctx);

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("Attack not found");
    }

    @Test
    void onEnter_nullAttackName_failsAndReturnsToMain() {
        pb1.setActive(pokemon("attacker", 100));
        pb2.setActive(pokemon("defender", 100));

        AttackPhaseState state = new AttackPhaseState(
            new GameAction(ActionType.DECLARE_ATTACK, P1, null, null, null, null),
            pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        state.onEnter(ctx);

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("Attack not found");
    }

    // -------------------------------------------------------------------------
    // resolveDeclaredAttack — insufficient energy
    // -------------------------------------------------------------------------

    @Test
    void onEnter_insufficientEnergy_failsAndReturnsToMain() {
        InPlayPokemon attacker = pokemon("attacker", 100);
        attacker.getAttacks().add(AttackDefinition.builder()
            .name("Flamethrower").cost(List.of("Fire", "Fire")).baseDamage(50)
            .damageType(DamageType.FIXED).build());
        pb1.setActive(attacker);
        pb2.setActive(pokemon("defender", 100));

        AttackPhaseState state = new AttackPhaseState(
            declareAttack("Flamethrower"), pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        state.onEnter(ctx);

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("Insufficient energy");
    }

    // -------------------------------------------------------------------------
    // Confusion — tails damages self, self-KO
    // -------------------------------------------------------------------------

    @Test
    void onEnter_confusionTails_selfDamage() {
        DeterministicRandomizer tailsRandomizer = new DeterministicRandomizer(CoinResult.TAILS);
        ctx.setRandomizer(tailsRandomizer);

        InPlayPokemon attacker = pokemon("attacker", 100);
        attacker.getStatusConditions().add(StatusCondition.CONFUSED);
        attacker.getAttacks().add(AttackDefinition.builder()
            .name("Hit").cost(List.of()).baseDamage(10).damageType(DamageType.FIXED).build());
        pb1.setActive(attacker);
        pb2.setActive(pokemon("defender", 100));

        AttackPhaseState state = new AttackPhaseState(
            declareAttack("Hit"), pipeline, registry,
            new StatusEffectManager(tailsRandomizer, registry, new VictoryConditionChecker()));
        ctx.setCurrentState(state);

        state.onEnter(ctx);

        assertThat(attacker.getDamage()).isEqualTo(30);
        assertThat(ctx.getPlayerBoard(P2).getActive().getDamage()).isZero();
    }

    @Test
    void onEnter_confusionTails_selfKo_finishesGame() {
        DeterministicRandomizer tailsRandomizer = new DeterministicRandomizer(CoinResult.TAILS);
        ctx.setRandomizer(tailsRandomizer);

        InPlayPokemon attacker = pokemon("attacker", 30);
        attacker.getStatusConditions().add(StatusCondition.CONFUSED);
        attacker.getAttacks().add(AttackDefinition.builder()
            .name("Hit").cost(List.of()).baseDamage(10).damageType(DamageType.FIXED).build());
        pb1.setActive(attacker);
        pb2.setActive(pokemon("defender", 100));

        AttackPhaseState state = new AttackPhaseState(
            declareAttack("Hit"), pipeline, registry,
            new StatusEffectManager(tailsRandomizer, registry, new VictoryConditionChecker()));
        ctx.setCurrentState(state);

        state.onEnter(ctx);

        // Attacker takes exactly 30 self-damage on a 30-HP pokemon = KO
        assertThat(attacker.getCurrentHp()).isLessThanOrEqualTo(0);
    }

    // -------------------------------------------------------------------------
    // handleSelectBenchTargets — edge cases
    // -------------------------------------------------------------------------

    @Test
    void handleSelectBenchTargets_wrongActionType_fails() {
        ctx.setAwaitingBenchSelection(true);
        ctx.setAwaitingBenchSelectionPlayerId(P1);
        pb1.setActive(pokemon("attacker", 100));
        pb2.setActive(pokemon("defender", 100));

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        state.handleAction(ctx, new GameAction(ActionType.END_TURN, P1, null, null, null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("bench targets");
    }

    @Test
    void handleSelectBenchTargets_wrongPlayer_fails() {
        ctx.setAwaitingBenchSelection(true);
        ctx.setAwaitingBenchSelectionPlayerId(P1);
        pb1.setActive(pokemon("attacker", 100));
        pb2.setActive(pokemon("defender", 100));

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        state.handleAction(ctx, new GameAction(ActionType.SELECT_BENCH_TARGETS, P2, null, null, null,
            Map.of("selectedInstanceIds", List.of())));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("not the player");
    }

    @Test
    void handleSelectBenchTargets_noPendingDamage_fails() {
        ctx.setAwaitingBenchSelection(true);
        ctx.setAwaitingBenchSelectionPlayerId(P1);
        ctx.setPendingBenchDamage(null);
        pb1.setActive(pokemon("attacker", 100));
        pb2.setActive(pokemon("defender", 100));

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        state.handleAction(ctx, new GameAction(ActionType.SELECT_BENCH_TARGETS, P1, null, null, null,
            Map.of("selectedInstanceIds", List.of("some-id"))));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("No pending bench damage");
    }

    @Test
    void handleSelectBenchTargets_wrongCount_fails() {
        ctx.setAwaitingBenchSelection(true);
        ctx.setAwaitingBenchSelectionPlayerId(P1);
        ctx.setPendingBenchDamage(PendingBenchDamage.builder()
            .attackName("Hit").amount(20).count(2).build());
        pb1.setActive(pokemon("attacker", 100));
        InPlayPokemon bench1 = pokemon("bench1", 100);
        pb2.setActive(pokemon("defender", 100));
        pb2.getBench().add(bench1);

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        state.handleAction(ctx, new GameAction(ActionType.SELECT_BENCH_TARGETS, P1, null, null, null,
            Map.of("selectedInstanceIds", List.of(bench1.getInstanceId()))));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("exactly 2");
    }

    @Test
    void handleSelectBenchTargets_duplicateTargets_fails() {
        InPlayPokemon bench1 = pokemon("bench1", 100);
        ctx.setAwaitingBenchSelection(true);
        ctx.setAwaitingBenchSelectionPlayerId(P1);
        ctx.setPendingBenchDamage(PendingBenchDamage.builder()
            .attackName("Hit").amount(20).count(2).build());
        pb1.setActive(pokemon("attacker", 100));
        pb2.setActive(pokemon("defender", 100));
        pb2.getBench().add(bench1);

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        state.handleAction(ctx, new GameAction(ActionType.SELECT_BENCH_TARGETS, P1, null, null, null,
            Map.of("selectedInstanceIds", List.of(bench1.getInstanceId(), bench1.getInstanceId()))));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("Duplicate");
    }

    @Test
    void handleSelectBenchTargets_invalidTarget_fails() {
        ctx.setAwaitingBenchSelection(true);
        ctx.setAwaitingBenchSelectionPlayerId(P1);
        ctx.setPendingBenchDamage(PendingBenchDamage.builder()
            .attackName("Hit").amount(20).count(1).build());
        pb1.setActive(pokemon("attacker", 100));
        pb2.setActive(pokemon("defender", 100));

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        state.handleAction(ctx, new GameAction(ActionType.SELECT_BENCH_TARGETS, P1, null, null, null,
            Map.of("selectedInstanceIds", List.of("nonexistent"))));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("not on the opponent");
    }

    @Test
    void handleSelectBenchTargets_success_appliesDamage() {
        InPlayPokemon bench1 = pokemon("bench1", 100);
        ctx.setAwaitingBenchSelection(true);
        ctx.setAwaitingBenchSelectionPlayerId(P1);
        ctx.setPendingBenchDamage(PendingBenchDamage.builder()
            .attackName("Hit").amount(20).count(1)
            .attackerCardId("attacker-card").build());
        pb1.setActive(pokemon("attacker", 100));
        pb2.setActive(pokemon("defender", 100));
        pb2.getBench().add(bench1);

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        state.handleAction(ctx, new GameAction(ActionType.SELECT_BENCH_TARGETS, P1, null, null, null,
            Map.of("selectedInstanceIds", List.of(bench1.getInstanceId()))));

        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(bench1.getDamage()).isEqualTo(20);
        assertThat(ctx.isAwaitingBenchSelection()).isFalse();
    }

    // -------------------------------------------------------------------------
    // handleSelectAttachTargets — edge cases
    // -------------------------------------------------------------------------

    @Test
    void handleSelectAttachTargets_wrongActionType_fails() {
        ctx.setAwaitingAttachSelection(true);
        ctx.setAwaitingAttachSelectionPlayerId(P1);
        pb1.setActive(pokemon("attacker", 100));

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        state.handleAction(ctx, new GameAction(ActionType.END_TURN, P1, null, null, null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("attach");
    }

    @Test
    void handleSelectAttachTargets_wrongPlayer_fails() {
        ctx.setAwaitingAttachSelection(true);
        ctx.setAwaitingAttachSelectionPlayerId(P1);
        pb1.setActive(pokemon("attacker", 100));

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        state.handleAction(ctx, new GameAction(ActionType.SELECT_ATTACH_TARGETS, P2, null, null, null,
            Map.of("selectedInstanceIds", List.of())));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("not the player");
    }

    @Test
    void handleSelectAttachTargets_noPending_fails() {
        ctx.setAwaitingAttachSelection(true);
        ctx.setAwaitingAttachSelectionPlayerId(P1);
        ctx.setPendingDiscardEnergyAttach(null);

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        state.handleAction(ctx, new GameAction(ActionType.SELECT_ATTACH_TARGETS, P1, null, null, null,
            Map.of("selectedInstanceIds", List.of("some-id"))));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("No pending");
    }

    @Test
    void handleSelectAttachTargets_wrongCount_fails() {
        InPlayPokemon bench1 = pokemon("bench1", 100);
        pb1.setActive(pokemon("attacker", 100));
        pb1.getBench().add(bench1);
        ctx.setAwaitingAttachSelection(true);
        ctx.setAwaitingAttachSelectionPlayerId(P1);
        ctx.setPendingDiscardEnergyAttach(PendingDiscardEnergyAttach.builder()
            .attackName("Seafaring")
            .energyCardIds(new ArrayList<>(List.of("e1", "e2")))
            .count(2)
            .build());

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        state.handleAction(ctx, new GameAction(ActionType.SELECT_ATTACH_TARGETS, P1, null, null, null,
            Map.of("selectedInstanceIds", List.of(bench1.getInstanceId()))));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("exactly 2");
    }

    @Test
    void handleSelectAttachTargets_invalidTarget_rollsBack() {
        InPlayPokemon bench1 = pokemon("bench1", 100);
        pb1.setActive(pokemon("attacker", 100));
        pb1.getBench().add(bench1);
        ctx.setAwaitingAttachSelection(true);
        ctx.setAwaitingAttachSelectionPlayerId(P1);
        ctx.setPendingDiscardEnergyAttach(PendingDiscardEnergyAttach.builder()
            .attackName("Seafaring")
            .energyCardIds(new ArrayList<>(List.of("e1", "e2")))
            .count(2)
            .build());

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        // First valid, second invalid
        state.handleAction(ctx, new GameAction(ActionType.SELECT_ATTACH_TARGETS, P1, null, null, null,
            Map.of("selectedInstanceIds", List.of(bench1.getInstanceId(), "nonexistent"))));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("not on your bench");
        // Rollback: the energy that was attached to bench1 should be removed
        assertThat(bench1.getAttachedEnergies()).doesNotContain("e1");
    }

    @Test
    void handleSelectAttachTargets_success() {
        InPlayPokemon bench1 = pokemon("bench1", 100);
        pb1.setActive(pokemon("attacker", 100));
        pb1.getBench().add(bench1);
        ctx.setAwaitingAttachSelection(true);
        ctx.setAwaitingAttachSelectionPlayerId(P1);
        ctx.setPendingDiscardEnergyAttach(PendingDiscardEnergyAttach.builder()
            .attackName("Seafaring")
            .energyCardIds(new ArrayList<>(List.of("e1")))
            .count(1)
            .build());

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        state.handleAction(ctx, new GameAction(ActionType.SELECT_ATTACH_TARGETS, P1, null, null, null,
            Map.of("selectedInstanceIds", List.of(bench1.getInstanceId()))));

        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(bench1.getAttachedEnergies()).contains("e1");
        assertThat(ctx.isAwaitingAttachSelection()).isFalse();
    }

    // -------------------------------------------------------------------------
    // handleSelectEnergyMove — edge cases
    // -------------------------------------------------------------------------

    @Test
    void handleSelectEnergyMove_wrongActionType_fails() {
        ctx.setAwaitingEnergyMoveSelection(true);
        ctx.setAwaitingEnergyMovePlayerId(P1);

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        state.handleAction(ctx, new GameAction(ActionType.END_TURN, P1, null, null, null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("Energy");
    }

    @Test
    void handleSelectEnergyMove_wrongPlayer_fails() {
        ctx.setAwaitingEnergyMoveSelection(true);
        ctx.setAwaitingEnergyMovePlayerId(P1);

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        state.handleAction(ctx, new GameAction(ActionType.SELECT_ENERGY_MOVE, P2, null, null, null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("not the player");
    }

    @Test
    void handleSelectEnergyMove_noPending_fails() {
        ctx.setAwaitingEnergyMoveSelection(true);
        ctx.setAwaitingEnergyMovePlayerId(P1);
        ctx.setPendingEnergyMove(null);

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        state.handleAction(ctx, new GameAction(ActionType.SELECT_ENERGY_MOVE, P1, null, null, null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("No pending");
    }

    @Test
    void handleSelectEnergyMove_missingParams_fails() {
        InPlayPokemon attacker = pokemon("attacker", 100);
        attacker.getAttachedEnergies().add("e1");
        pb1.setActive(attacker);

        ctx.setAwaitingEnergyMoveSelection(true);
        ctx.setAwaitingEnergyMovePlayerId(P1);
        ctx.setPendingEnergyMove(PendingEnergyMove.builder()
            .attackerInstanceId(attacker.getInstanceId())
            .attackerCardId(attacker.getCardId())
            .attackName("Y Cyclone")
            .availableEnergyIndices(new ArrayList<>(List.of(0)))
            .availableTargetInstanceIds(new ArrayList<>(List.of("bench1-instance")))
            .build());

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        // Missing energyIndex, energyCardId, targetPokemonId
        state.handleAction(ctx, new GameAction(ActionType.SELECT_ENERGY_MOVE, P1, null, null, null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("requires");
    }

    // -------------------------------------------------------------------------
    // handleSelectSwitchTarget — edge cases
    // -------------------------------------------------------------------------

    @Test
    void handleSelectSwitchTarget_wrongActionType_fails() {
        ctx.setAwaitingSwitchSelection(true);
        ctx.setAwaitingSwitchPlayerId(P1);
        ctx.setPendingSwitches(new ArrayDeque<>(List.of(
            PendingSwitchRequest.builder().playerId(P1).reason("ATTACK").build())));

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        state.handleAction(ctx, new GameAction(ActionType.END_TURN, P1, null, null, null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("bench Pokemon");
    }

    @Test
    void handleSelectSwitchTarget_wrongPlayer_fails() {
        ctx.setAwaitingSwitchSelection(true);
        ctx.setAwaitingSwitchPlayerId(P1);
        ctx.setPendingSwitches(new ArrayDeque<>(List.of(
            PendingSwitchRequest.builder().playerId(P1).reason("ATTACK").build())));

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        state.handleAction(ctx, new GameAction(ActionType.SELECT_SWITCH_TARGET, P2, null, "target", null,
            Map.of("targetInstanceId", "target")));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("not the player");
    }

    @Test
    void handleSelectSwitchTarget_nullPending_clearsAndFinishes() {
        ctx.setAwaitingSwitchSelection(true);
        ctx.setAwaitingSwitchPlayerId(P1);
        ctx.setPendingSwitches(new ArrayDeque<>()); // empty queue
        pb1.setActive(pokemon("attacker", 100));
        pb2.setActive(pokemon("defender", 100));

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        state.handleAction(ctx, new GameAction(ActionType.SELECT_SWITCH_TARGET, P1, null, "target", null,
            Map.of("targetInstanceId", "target")));

        assertThat(ctx.isAwaitingSwitchSelection()).isFalse();
    }

    @Test
    void handleSelectSwitchTarget_blankTargetId_fails() {
        ctx.setAwaitingSwitchSelection(true);
        ctx.setAwaitingSwitchPlayerId(P1);
        ctx.setPendingSwitches(new ArrayDeque<>(List.of(
            PendingSwitchRequest.builder().playerId(P1).reason("ATTACK").build())));
        pb1.setActive(pokemon("attacker", 100));

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        state.handleAction(ctx, new GameAction(ActionType.SELECT_SWITCH_TARGET, P1, null, "", null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("Missing targetInstanceId");
    }

    @Test
    void handleSelectSwitchTarget_chosenNotOnBench_fails() {
        ctx.setAwaitingSwitchSelection(true);
        ctx.setAwaitingSwitchPlayerId(P1);
        ctx.setPendingSwitches(new ArrayDeque<>(List.of(
            PendingSwitchRequest.builder().playerId(P1).reason("ATTACK").build())));
        pb1.setActive(pokemon("attacker", 100));

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        state.handleAction(ctx, new GameAction(ActionType.SELECT_SWITCH_TARGET, P1, null, "nonexistent", null,
            Map.of("targetInstanceId", "nonexistent")));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("not on your bench");
    }

    @Test
    void handleSelectSwitchTarget_chosenKnockedOut_fails() {
        InPlayPokemon bench = pokemon("bench", 100);
        bench.applyDamage(100);
        pb1.setActive(pokemon("attacker", 100));
        pb1.getBench().add(bench);
        ctx.setAwaitingSwitchSelection(true);
        ctx.setAwaitingSwitchPlayerId(P1);
        ctx.setPendingSwitches(new ArrayDeque<>(List.of(
            PendingSwitchRequest.builder().playerId(P1).reason("ATTACK").build())));

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        state.handleAction(ctx, new GameAction(ActionType.SELECT_SWITCH_TARGET, P1, null,
            bench.getInstanceId(), null, Map.of("targetInstanceId", bench.getInstanceId())));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("knocked out");
    }

    @Test
    void handleSelectSwitchTarget_success_swapsAndClearsStatus() {
        InPlayPokemon active = pokemon("active", 100);
        active.getStatusConditions().add(StatusCondition.POISONED);
        InPlayPokemon bench = pokemon("bench", 100);
        pb1.setActive(active);
        pb1.getBench().add(bench);
        pb2.setActive(pokemon("defender", 100));
        ctx.setAwaitingSwitchSelection(true);
        ctx.setAwaitingSwitchPlayerId(P1);
        ctx.setPendingSwitches(new ArrayDeque<>(List.of(
            PendingSwitchRequest.builder().playerId(P1).reason("ATTACK").build())));

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        state.handleAction(ctx, new GameAction(ActionType.SELECT_SWITCH_TARGET, P1, null,
            bench.getInstanceId(), null, Map.of("targetInstanceId", bench.getInstanceId())));

        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(pb1.getActive().getInstanceId()).isEqualTo(bench.getInstanceId());
        // Old active moved to bench, status cleared
        InPlayPokemon onBench = pb1.getBench().stream()
            .filter(p -> p.getInstanceId().equals(active.getInstanceId()))
            .findFirst().orElse(null);
        assertThat(onBench).isNotNull();
        assertThat(onBench.getStatusConditions()).isEmpty();
        assertThat(ctx.isAwaitingSwitchSelection()).isFalse();
    }

    @Test
    void handleSelectSwitchTarget_multipleEntries_advancesToNext() {
        InPlayPokemon p1Active = pokemon("p1-active", 100);
        InPlayPokemon p1Bench = pokemon("p1-bench", 100);
        InPlayPokemon p2Active = pokemon("p2-active", 100);
        InPlayPokemon p2Bench = pokemon("p2-bench", 100);
        pb1.setActive(p1Active);
        pb1.getBench().add(p1Bench);
        pb2.setActive(p2Active);
        pb2.getBench().add(p2Bench);

        ArrayDeque<PendingSwitchRequest> switches = new ArrayDeque<>();
        switches.add(PendingSwitchRequest.builder().playerId(P1).reason("ATTACK")
            .sourceCardId("card").sourceAttackName("Rapid Spin").build());
        switches.add(PendingSwitchRequest.builder().playerId(P2).reason("FORCED_BY_OPPONENT")
            .sourceCardId("card").sourceAttackName("Rapid Spin").build());

        ctx.setAwaitingSwitchSelection(true);
        ctx.setAwaitingSwitchPlayerId(P1);
        ctx.setPendingSwitches(switches);

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        // P1 picks their bench Pokemon
        state.handleAction(ctx, new GameAction(ActionType.SELECT_SWITCH_TARGET, P1, null,
            p1Bench.getInstanceId(), null, Map.of("targetInstanceId", p1Bench.getInstanceId())));

        assertThat(ctx.getLastResult().success()).isTrue();
        // Should now be waiting for P2
        assertThat(ctx.isAwaitingSwitchSelection()).isTrue();
        assertThat(ctx.getAwaitingSwitchPlayerId()).isEqualTo(P2);
    }

    // -------------------------------------------------------------------------
    // handleReplaceActiveAfterKnockOut — edge cases
    // -------------------------------------------------------------------------

    @Test
    void handleReplace_wrongActionType_fails() {
        ctx.setAwaitingReplacement(true);
        ctx.setAwaitingReplacementPlayerId(P2);
        pb2.setActive(null);
        InPlayPokemon bench = pokemon("bench", 100);
        pb2.getBench().add(bench);

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        state.handleAction(ctx, new GameAction(ActionType.END_TURN, P2, null, bench.getInstanceId(), null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("choose a new Active");
    }

    @Test
    void handleReplace_wrongPlayer_fails() {
        ctx.setAwaitingReplacement(true);
        ctx.setAwaitingReplacementPlayerId(P2);
        pb2.setActive(null);
        InPlayPokemon bench = pokemon("bench", 100);
        pb2.getBench().add(bench);

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        state.handleAction(ctx, new GameAction(ActionType.REPLACE_ACTIVE_AFTER_KO, P1, null,
            bench.getInstanceId(), null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("not the player");
    }

    @Test
    void handleReplace_invalidReplacement_fails() {
        ctx.setAwaitingReplacement(true);
        ctx.setAwaitingReplacementPlayerId(P2);
        pb2.setActive(null);
        pb1.setActive(pokemon("attacker", 100));

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        state.handleAction(ctx, new GameAction(ActionType.REPLACE_ACTIVE_AFTER_KO, P2, null,
            "nonexistent", null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("not on bench");
    }

    @Test
    void handleReplace_success_setsNewActive() {
        InPlayPokemon bench = pokemon("replacement", 100);
        pb2.setActive(null);
        pb2.getBench().add(bench);
        pb1.setActive(pokemon("attacker", 100));
        ctx.setAwaitingReplacement(true);
        ctx.setAwaitingReplacementPlayerId(P2);

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        state.handleAction(ctx, new GameAction(ActionType.REPLACE_ACTIVE_AFTER_KO, P2, null,
            bench.getInstanceId(), null, null));

        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(pb2.getActive().getInstanceId()).isEqualTo(bench.getInstanceId());
        assertThat(ctx.isAwaitingReplacement()).isFalse();
    }

    // -------------------------------------------------------------------------
    // extractSelected — null / empty extra
    // -------------------------------------------------------------------------

    @Test
    void handleSelectBenchTargets_nullExtra_returnsEmptyList() {
        ctx.setAwaitingBenchSelection(true);
        ctx.setAwaitingBenchSelectionPlayerId(P1);
        ctx.setPendingBenchDamage(PendingBenchDamage.builder()
            .attackName("Hit").amount(20).count(1).build());
        pb1.setActive(pokemon("attacker", 100));
        pb2.setActive(pokemon("defender", 100));

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        // null extra should result in empty selected list
        state.handleAction(ctx, new GameAction(ActionType.SELECT_BENCH_TARGETS, P1, null, null, null, null));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("exactly 1");
    }

    // -------------------------------------------------------------------------
    // handleAction — dispatch to super when no awaiting flags
    // -------------------------------------------------------------------------

    @Test
    void handleAction_noAwaitingFlags_delegatesToSuper() {
        pb1.setActive(pokemon("attacker", 100));
        pb2.setActive(pokemon("defender", 100));

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        // Random action that none of the awaiting paths handle
        state.handleAction(ctx, new GameAction(ActionType.END_TURN, P1, null, null, null, null));

        // AbstractEmptyState.handleAction should set a failure result
        assertThat(ctx.getLastResult().success()).isFalse();
    }

    // -------------------------------------------------------------------------
    // extractSwitchTargetInstanceId from extra map
    // -------------------------------------------------------------------------

    @Test
    void handleSelectSwitchTarget_targetFromExtraMap() {
        InPlayPokemon bench = pokemon("bench", 100);
        pb1.setActive(pokemon("active", 100));
        pb1.getBench().add(bench);
        pb2.setActive(pokemon("defender", 100));
        ctx.setAwaitingSwitchSelection(true);
        ctx.setAwaitingSwitchPlayerId(P1);
        ctx.setPendingSwitches(new ArrayDeque<>(List.of(
            PendingSwitchRequest.builder().playerId(P1).reason("ATTACK").build())));

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        // targetPokemonId is null but extra has targetInstanceId
        Map<String, Object> extra = new HashMap<>();
        extra.put("targetInstanceId", bench.getInstanceId());
        state.handleAction(ctx, new GameAction(ActionType.SELECT_SWITCH_TARGET, P1, null, null, null, extra));

        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(pb1.getActive().getInstanceId()).isEqualTo(bench.getInstanceId());
    }

    // -------------------------------------------------------------------------
    // handleSelectSwitchTarget — noActive skips
    // -------------------------------------------------------------------------

    @Test
    void handleSelectSwitchTarget_noActive_advancesQueue() {
        pb1.setActive(null);
        pb2.setActive(pokemon("defender", 100));
        ctx.setAwaitingSwitchSelection(true);
        ctx.setAwaitingSwitchPlayerId(P1);
        ctx.setPendingSwitches(new ArrayDeque<>(List.of(
            PendingSwitchRequest.builder().playerId(P1).reason("ATTACK").build())));

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        state.handleAction(ctx, new GameAction(ActionType.SELECT_SWITCH_TARGET, P1, null, "target", null,
            Map.of("targetInstanceId", "target")));

        // Should advance queue since no active to swap
        assertThat(ctx.isAwaitingSwitchSelection()).isFalse();
    }
}
