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
        assertThat(ctx.getLastResult().error()).contains("energy");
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
        assertThat(ctx.getLastResult().error()).contains("energyIndex");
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

    // -------------------------------------------------------------------------
    // Additional Coverage Gaps
    // -------------------------------------------------------------------------

    @Test
    void resolveDeclaredAttack_withExtraMap_and_nullRandomizer() {
        // Line 177: action.extra() is not null
        // Line 195: randomizer on context is null
        pb1.setActive(pokemon("attacker", 100));
        pb2.setActive(pokemon("defender", 100));
        
        // Add a Confused status condition to attacker to trigger resolveConfusion -> flipCoin
        pb1.getActive().getStatusConditions().add(StatusCondition.CONFUSED);

        ctx.setRandomizer(null); // Line 195: null randomizer (uses SecureRandomizer)

        // Make sure the attacker has an attack and energy
        AttackDefinition attack = AttackDefinition.builder().name("Hit").cost(List.of()).build();
        pb1.getActive().setAttacks(List.of(attack));

        AttackPhaseState state = new AttackPhaseState(
            new GameAction(ActionType.DECLARE_ATTACK, P1, null, null, "Hit", Map.of("key", "val")),
            pipeline, registry, statusEffectManager
        );
        ctx.setCurrentState(state);
        state.onEnter(ctx);

        // It should complete ResolveConfusion using SecureRandomizer.
        assertThat(ctx.getLastResult().success()).isTrue();
    }

    @Test
    void finishAttack_allBranches() throws Exception {
        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        java.lang.reflect.Method method = AttackPhaseState.class.getDeclaredMethod("finishAttack", GameContext.class);
        method.setAccessible(true);

        // 1. ctx.isFinished()
        ctx.setFinished(true);
        method.invoke(state, ctx);
        ctx.setFinished(false);

        // 2. ctx.isAwaitingBenchSelection()
        ctx.setAwaitingBenchSelection(true);
        method.invoke(state, ctx);
        ctx.setAwaitingBenchSelection(false);

        // 3. ctx.isAwaitingAttachSelection()
        ctx.setAwaitingAttachSelection(true);
        method.invoke(state, ctx);
        ctx.setAwaitingAttachSelection(false);

        // 4. ctx.isAwaitingEnergyMoveSelection()
        ctx.setAwaitingEnergyMoveSelection(true);
        method.invoke(state, ctx);
        ctx.setAwaitingEnergyMoveSelection(false);

        // 5. ctx.isAwaitingSwitchSelection()
        ctx.setAwaitingSwitchSelection(true);
        method.invoke(state, ctx);
        ctx.setAwaitingSwitchSelection(false);

        // 6. ctx.isAwaitingDeckSearchSelection()
        ctx.setAwaitingDeckSearchSelection(true);
        method.invoke(state, ctx);
        ctx.setAwaitingDeckSearchSelection(false);

        // 7. ctx.isAwaitingReplacement()
        ctx.setAwaitingReplacement(true);
        method.invoke(state, ctx);
        ctx.setAwaitingReplacement(false);
    }

    @Test
    void handleSelectEnergyMove_targetInstanceId_branches() {
        ctx.setAwaitingEnergyMoveSelection(true);
        ctx.setAwaitingEnergyMovePlayerId(P1);
        ctx.setPendingEnergyMove(PendingEnergyMove.builder()
            .attackName("Cyclone").availableTargetInstanceIds(List.of("bench-instance")).build());

        pb1.setActive(pokemon("attacker", 100));
        pb1.getActive().getAttachedEnergies().add("energy-1");

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        // Case 1: action.targetPokemonId() is null, action.extra() has energyIndex=0 but targetPokemonId key is missing -> Missing target Pokemon
        state.handleAction(ctx, new GameAction(ActionType.SELECT_ENERGY_MOVE, P1, null, null, null, Map.of("energyIndex", 0)));
        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("Missing target bench Pokemon");

        // Case 1b: action.targetPokemonId() is empty string "", extra missing key -> Missing target Pokemon
        state.handleAction(ctx, new GameAction(ActionType.SELECT_ENERGY_MOVE, P1, null, "", null, Map.of("energyIndex", 0)));
        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("Missing target bench Pokemon");

        // Case 1c: action.targetPokemonId() is null, extra has blank targetPokemonId -> Missing target Pokemon
        state.handleAction(ctx, new GameAction(ActionType.SELECT_ENERGY_MOVE, P1, null, null, null, Map.of("energyIndex", 0, "targetPokemonId", "   ")));
        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("Missing target bench Pokemon");

        // Case 2: action.targetPokemonId() is null, but action.extra() has targetPokemonId
        // This will pass the target checks and fail on target validation (since no bench pokemon matches it)
        state.handleAction(ctx, new GameAction(ActionType.SELECT_ENERGY_MOVE, P1, null, null, null, 
            Map.of("energyIndex", 0, "targetPokemonId", "non-existent-bench")));
        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("Target is not a valid energy move destination");

        // Case 3: invalid energy index (energyIndex >= size)
        state.handleAction(ctx, new GameAction(ActionType.SELECT_ENERGY_MOVE, P1, null, "bench-instance", null, Map.of("energyIndex", 5)));
        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("Invalid energy index");

        // Case 4: energy index < 0
        state.handleAction(ctx, new GameAction(ActionType.SELECT_ENERGY_MOVE, P1, null, "bench-instance", null, Map.of("energyIndex", -1)));
        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("Invalid energy index");

        // Case 5: identity mismatch
        state.handleAction(ctx, new GameAction(ActionType.SELECT_ENERGY_MOVE, P1, null, "bench-instance", null, 
            Map.of("energyIndex", 0, "energyCardId", "wrong-id")));
        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("identity mismatch");
    }

    @Test
    void handleSelectAttachTargets_distinctTargets_and_deckSource() {
        ctx.setAwaitingAttachSelection(true);
        ctx.setAwaitingAttachSelectionPlayerId(P1);
        ctx.setPendingDiscardEnergyAttach(PendingDiscardEnergyAttach.builder()
            .attackName("Attach").count(2).distinctTargets(true).sourceZone("DECK").energyCardIds(List.of("e1", "e2")).build());

        pb1.setActive(pokemon("attacker", 100));
        InPlayPokemon bench1 = pokemon("bench1", 100);
        pb1.getBench().add(bench1);

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        // Case 1: distinctTargets is true, but duplicate targets selected (bench1, bench1)
        Map<String, Object> extra = Map.of("selectedInstanceIds", List.of(bench1.getInstanceId(), bench1.getInstanceId()));
        state.handleAction(ctx, new GameAction(ActionType.SELECT_ATTACH_TARGETS, P1, null, null, null, extra));
        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("pick different bench Pokemon");
        
        // Case 2: rollback with DECK source zone (targets an invalid instance ID)
        ctx.setAwaitingAttachSelection(true);
        ctx.setPendingDiscardEnergyAttach(PendingDiscardEnergyAttach.builder()
            .attackName("Attach").count(2).distinctTargets(false).sourceZone("DECK").energyCardIds(List.of("e1", "e2")).build());
        Map<String, Object> extraRollback = Map.of("selectedInstanceIds", List.of(bench1.getInstanceId(), "invalid-instance"));
        state.handleAction(ctx, new GameAction(ActionType.SELECT_ATTACH_TARGETS, P1, null, null, null, extraRollback));
        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("not on your bench");

        // Case 3: distinctTargets is true, distinct valid targets selected (bench1, bench2) -> success
        ctx.setAwaitingAttachSelection(true);
        ctx.setPendingDiscardEnergyAttach(PendingDiscardEnergyAttach.builder()
            .attackName("Attach").count(2).distinctTargets(true).sourceZone("DISCARD").energyCardIds(List.of("e1", "e2")).build());
        InPlayPokemon bench2 = pokemon("bench2", 100);
        pb1.getBench().add(bench2);
        pb2.setActive(pokemon("defender", 100));
        ctx.setFinished(true); // avoid EndPhaseState transition checking issues
        
        Map<String, Object> extraSuccess = Map.of("selectedInstanceIds", List.of(bench1.getInstanceId(), bench2.getInstanceId()));
        state.handleAction(ctx, new GameAction(ActionType.SELECT_ATTACH_TARGETS, P1, null, null, null, extraSuccess));
        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(bench1.getAttachedEnergies()).contains("e1");
        assertThat(bench2.getAttachedEnergies()).contains("e2");
    }

    @Test
    void handleSelectDeckSearchTarget_various() {
        ctx.setAwaitingDeckSearchSelection(true);
        ctx.setAwaitingDeckSearchPlayerId(P1);
        ctx.setPendingDeckSearch(ar.edu.utn.frc.tup.piii.game.engine.model.PendingDeckSearch.builder()
            .attackName("Search").eligibleCardIds(List.of("card-1")).shuffleAfter(true).build());

        pb1.setActive(pokemon("attacker", 100));
        pb1.getDeck().add("card-1");

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        // Case 1: pending is null in handleAction
        ctx.setPendingDeckSearch(null);
        state.handleAction(ctx, new GameAction(ActionType.SELECT_DECK_SEARCH_TARGET, P1, "card-1", null, null, null));
        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("No pending deck search");

        // Case 2: card is not in deck (simulate removal)
        ctx.setPendingDeckSearch(ar.edu.utn.frc.tup.piii.game.engine.model.PendingDeckSearch.builder()
            .attackName("Search").eligibleCardIds(List.of("card-not-in-deck")).shuffleAfter(false).build());
        ctx.setAwaitingDeckSearchSelection(true);
        state.handleAction(ctx, new GameAction(ActionType.SELECT_DECK_SEARCH_TARGET, P1, "card-not-in-deck", null, null, null));
        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("no longer in the deck");

        // Case 3: chosen is empty/blank (no pick / skip)
        ctx.setPendingDeckSearch(ar.edu.utn.frc.tup.piii.game.engine.model.PendingDeckSearch.builder()
            .attackName("Search").eligibleCardIds(List.of("card-1")).shuffleAfter(true).build());
        ctx.setAwaitingDeckSearchSelection(true);
        state.handleAction(ctx, new GameAction(ActionType.SELECT_DECK_SEARCH_TARGET, P1, "", null, null, null));
        assertThat(ctx.getLastResult().success()).isTrue();
    }

    @Test
    void rollbackAttaches_energyCardNotFound() throws Exception {
        // Line 526: idx < 0 branch
        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        java.lang.reflect.Method method = AttackPhaseState.class.getDeclaredMethod(
            "rollbackAttaches", PlayerBoard.class, List.class, List.class, String.class
        );
        method.setAccessible(true);

        PlayerBoard board = PlayerBoard.builder()
            .userId(P1)
            .deck(new ArrayList<>())
            .discardPile(new ArrayList<>())
            .bench(new ArrayList<>(List.of(pokemon("bench", 100))))
            .build();

        // attachLog has an entry for "bench-instance" and energy card "e1"
        List<Map<String, Object>> attachLog = List.of(Map.of(
            "pokemonInstanceId", "bench-instance",
            "energyCardId", "e1"
        ));

        // bench-instance does NOT have "e1" attached (so lastIndexOf will be -1)
        method.invoke(state, board, List.of("e1"), attachLog, "DISCARD");

        // Should return early and place e1 in discard pile
        assertThat(board.getDiscardPile()).containsExactly("e1");
    }

    @Test
    void handleSelectSwitchTarget_errors() {
        ctx.setAwaitingSwitchSelection(true);
        ctx.setAwaitingSwitchPlayerId(P1);
        ctx.setPendingSwitches(new java.util.ArrayDeque<>(List.of(
            PendingSwitchRequest.builder().playerId(P1).reason("ATTACK").build()
        )));

        pb1.setActive(pokemon("attacker", 100));

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        // Case 1: blank targetPokemonId and no extra map -> Missing targetInstanceId
        state.handleAction(ctx, new GameAction(ActionType.SELECT_SWITCH_TARGET, P1, null, null, null, null));
        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("Missing targetInstanceId");

        // Case 1b: targetPokemonId is empty string
        state.handleAction(ctx, new GameAction(ActionType.SELECT_SWITCH_TARGET, P1, null, "", null, null));
        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("Missing targetInstanceId");

        // Case 1c: targetPokemonId is spaces in extra map
        state.handleAction(ctx, new GameAction(ActionType.SELECT_SWITCH_TARGET, P1, null, null, null, Map.of("targetInstanceId", "   ")));
        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("Missing targetInstanceId");

        // Case 2: oldActive.getStatusConditions() is null
        pb1.setActive(pokemon("attacker", 100));
        pb1.getActive().setStatusConditions(null); // set to null
        InPlayPokemon bench = pokemon("bench", 100);
        pb1.getBench().add(bench);
        ctx.getPendingSwitches().clear();
        ctx.getPendingSwitches().add(PendingSwitchRequest.builder().playerId(P1).reason("ATTACK").build());
        state.handleAction(ctx, new GameAction(ActionType.SELECT_SWITCH_TARGET, P1, null, bench.getInstanceId(), null, null));
        assertThat(ctx.getLastResult().success()).isTrue();
    }

    @Test
    void advanceQueueAfterSwitch_nextBoard_edge_cases() {
        // Next board has null, or KO'd pokemon
        ctx.setAwaitingSwitchSelection(true);
        ctx.setAwaitingSwitchPlayerId(P1);
        ctx.setPendingSwitches(new java.util.ArrayDeque<>(List.of(
            PendingSwitchRequest.builder().playerId(P1).reason("ATTACK").build(),
            PendingSwitchRequest.builder().playerId(P2).reason("ATTACK").build()
        )));

        pb1.setActive(pokemon("attacker", 100));
        InPlayPokemon bench1 = pokemon("bench1", 100);
        pb1.getBench().add(bench1);

        // Setup Player 2 board with a null bench item, a KO'd pokemon, and a null instanceId pokemon
        pb2.setActive(pokemon("defender", 100));
        InPlayPokemon kod = pokemon("kod", 100);
        kod.setCurrentHp(0);
        InPlayPokemon nullInstance = pokemon("null-inst", 100);
        nullInstance.setInstanceId(null);

        pb2.setBench(new ArrayList<>());
        pb2.getBench().add(null);          // null element
        pb2.getBench().add(kod);           // KO'd element
        pb2.getBench().add(nullInstance);  // null instanceId element

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        // Set finished=true so finishAttack returns early instead of transitioning to EndPhaseState (where NullPointer would occur on the P2 null bench element)
        ctx.setFinished(true);

        // Trigger switch for P1, which advances queue to P2. P2 has no valid bench, so it shoud skip and finish.
        state.handleAction(ctx, new GameAction(ActionType.SELECT_SWITCH_TARGET, P1, null, bench1.getInstanceId(), null, null));

        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(ctx.isAwaitingSwitchSelection()).isFalse();
    }

    @Test
    void extractSwitchTargetInstanceId_null_extra() {
        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        GameAction action = new GameAction(ActionType.SELECT_SWITCH_TARGET, P1, null, null, null, null);
        
        // targetPokemonId is null, extra is null
        try {
            java.lang.reflect.Method method = AttackPhaseState.class.getDeclaredMethod("extractSwitchTargetInstanceId", GameAction.class);
            method.setAccessible(true);
            String res = (String) method.invoke(state, action);
            assertThat(res).isNull();
        } catch (Exception e) {
            org.assertj.core.api.Assertions.fail(e.getMessage());
        }
    }

    @Test
    void handleReplaceActiveAfterKnockOut_noNextReplacement() {
        // Clear replacements queue first, to prevent it from clearing awaitingReplacement flags
        ctx.clearPendingReplacements();
        
        ctx.setAwaitingReplacement(true);
        ctx.setAwaitingReplacementPlayerId(P1);

        pb1.setActive(null);
        InPlayPokemon bench = pokemon("bench", 100);
        pb1.getBench().add(bench);
        pb2.setActive(pokemon("defender", 100));

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        // Replace active, should successfully finish attack
        state.handleAction(ctx, new GameAction(ActionType.REPLACE_ACTIVE_AFTER_KO, P1, null, bench.getInstanceId(), null, null));
        
        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(ctx.isAwaitingReplacement()).isFalse();
        assertThat(pb1.getActive().getInstanceId()).isEqualTo(bench.getInstanceId());
    }

    @Test
    void resolveDeclaredAttack_pipeline_exceptions() {
        pb1.setActive(pokemon("attacker", 100));
        pb2.setActive(pokemon("defender", 100));
        AttackDefinition attack = AttackDefinition.builder().name("Hit").cost(List.of()).build();
        pb1.getActive().setAttacks(List.of(attack));

        // 1. Throw GameActionBlockedException
        AttackPipeline mockPipeline = org.mockito.Mockito.mock(AttackPipeline.class);
        org.mockito.Mockito.doThrow(new ar.edu.utn.frc.tup.piii.shared.exception.GameActionBlockedException("Blocked"))
            .when(mockPipeline).process(org.mockito.Mockito.any());
            
        AttackPhaseState state1 = new AttackPhaseState(
            new GameAction(ActionType.DECLARE_ATTACK, P1, null, null, "Hit", null),
            mockPipeline, registry, statusEffectManager
        );
        ctx.setCurrentState(state1);
        state1.onEnter(ctx);
        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("Blocked");

        // 2. Throw RuntimeException
        org.mockito.Mockito.doThrow(new RuntimeException("Crash"))
            .when(mockPipeline).process(org.mockito.Mockito.any());
            
        AttackPhaseState state2 = new AttackPhaseState(
            new GameAction(ActionType.DECLARE_ATTACK, P1, null, null, "Hit", null),
            mockPipeline, registry, statusEffectManager
        );
        ctx.setCurrentState(state2);
        state2.onEnter(ctx);
        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("Internal error processing attack: Crash");
    }

    @Test
    void handleSelectEnergyMove_nullPlayerBoard() {
        GameContext spyContext = org.mockito.Mockito.spy(ctx);
        org.mockito.Mockito.doReturn(null).when(spyContext).getPlayerBoard(P1);

        spyContext.setAwaitingEnergyMoveSelection(true);
        spyContext.setAwaitingEnergyMovePlayerId(P1);
        spyContext.setPendingEnergyMove(PendingEnergyMove.builder().build());

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        state.handleAction(spyContext, new GameAction(ActionType.SELECT_ENERGY_MOVE, P1, null, "bench-instance", null, Map.of("energyIndex", 0)));
        assertThat(spyContext.getLastResult().success()).isFalse();
        assertThat(spyContext.getLastResult().error()).contains("Invalid energy index");
    }

    @Test
    void handleSelectSwitchTarget_nullPlayerBoard() {
        GameContext spyContext = org.mockito.Mockito.spy(ctx);
        org.mockito.Mockito.doReturn(null).when(spyContext).getPlayerBoard(P1);

        spyContext.setAwaitingSwitchSelection(true);
        spyContext.setAwaitingSwitchPlayerId(P1);
        spyContext.setPendingSwitches(new java.util.ArrayDeque<>(List.of(
            PendingSwitchRequest.builder().playerId(P1).reason("ATTACK").build()
        )));
        spyContext.setFinished(true);

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        state.handleAction(spyContext, new GameAction(ActionType.SELECT_SWITCH_TARGET, P1, null, "bench-instance", null, null));
        assertThat(spyContext.isAwaitingSwitchSelection()).isFalse();
    }

    @Test
    void handleSelectAttachTargets_deckSource_success() {
        ctx.setAwaitingAttachSelection(true);
        ctx.setAwaitingAttachSelectionPlayerId(P1);
        ctx.setPendingDiscardEnergyAttach(PendingDiscardEnergyAttach.builder()
            .attackName("Attach").count(1).distinctTargets(false).sourceZone("DECK").energyCardIds(List.of("e1")).build());

        pb1.setActive(pokemon("attacker", 100));
        InPlayPokemon bench = pokemon("bench", 100);
        pb1.getBench().add(bench);
        pb2.setActive(pokemon("defender", 100));

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);
        
        ctx.setFinished(true);
        
        state.handleAction(ctx, new GameAction(ActionType.SELECT_ATTACH_TARGETS, P1, null, null, null, 
            Map.of("selectedInstanceIds", List.of(bench.getInstanceId()))));
        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(bench.getAttachedEnergies()).containsExactly("e1");
    }

    @Test
    void handleSelectDeckSearchTarget_nullChosen_and_noShuffle() {
        ctx.setAwaitingDeckSearchSelection(true);
        ctx.setAwaitingDeckSearchPlayerId(P1);
        ctx.setPendingDeckSearch(ar.edu.utn.frc.tup.piii.game.engine.model.PendingDeckSearch.builder()
            .attackName("Search").eligibleCardIds(List.of("card-1")).shuffleAfter(false).build());

        pb1.setActive(pokemon("attacker", 100));
        pb1.getDeck().add("card-1");
        pb2.setActive(pokemon("defender", 100));

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        ctx.setFinished(true);

        state.handleAction(ctx, new GameAction(ActionType.SELECT_DECK_SEARCH_TARGET, P1, null, null, null, null));
        assertThat(ctx.getLastResult().success()).isTrue();

        pb1.setDeck(null);
        ctx.setAwaitingDeckSearchSelection(true);
        ctx.setAwaitingDeckSearchPlayerId(P1);
        ctx.setPendingDeckSearch(ar.edu.utn.frc.tup.piii.game.engine.model.PendingDeckSearch.builder().attackName("Search").eligibleCardIds(List.of()).shuffleAfter(true).build());
        state.handleAction(ctx, new GameAction(ActionType.SELECT_DECK_SEARCH_TARGET, P1, null, null, null, null));
        assertThat(ctx.getLastResult().success()).isTrue();
    }

    @Test
    void rollbackAttaches_mismatchedBenchInstance() throws Exception {
        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        java.lang.reflect.Method method = AttackPhaseState.class.getDeclaredMethod(
            "rollbackAttaches", PlayerBoard.class, List.class, List.class, String.class
        );
        method.setAccessible(true);

        PlayerBoard board1 = PlayerBoard.builder().userId(P1).deck(new ArrayList<>()).discardPile(new ArrayList<>()).bench(new ArrayList<>()).build();
        method.invoke(state, board1, List.of("e1"), List.of(Map.of("pokemonInstanceId", "bench-instance", "energyCardId", "e1")), "DISCARD");
        assertThat(board1.getDiscardPile()).containsExactly("e1");

        PlayerBoard board2 = PlayerBoard.builder().userId(P1).deck(new ArrayList<>()).discardPile(new ArrayList<>()).bench(new ArrayList<>(List.of(pokemon("bench", 100)))).build();
        method.invoke(state, board2, List.of("e1"), List.of(Map.of("pokemonInstanceId", "wrong-instance", "energyCardId", "e1")), "DECK");
        assertThat(board2.getDeck()).containsExactly("e1");
    }

    @Test
    void extractSelected_notAList_and_nullElements() throws Exception {
        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        java.lang.reflect.Method method = AttackPhaseState.class.getDeclaredMethod("extractSelected", GameAction.class);
        method.setAccessible(true);

        GameAction action1 = new GameAction(ActionType.SELECT_ATTACH_TARGETS, P1, null, null, null, Map.of("selectedInstanceIds", 123));
        @SuppressWarnings("unchecked")
        List<String> res1 = (List<String>) method.invoke(state, action1);
        assertThat(res1).isEmpty();

        List<String> rawList = new ArrayList<>();
        rawList.add("inst-1");
        rawList.add(null);
        GameAction action2 = new GameAction(ActionType.SELECT_ATTACH_TARGETS, P1, null, null, null, Map.of("selectedInstanceIds", rawList));
        @SuppressWarnings("unchecked")
        List<String> res2 = (List<String>) method.invoke(state, action2);
        assertThat(res2).containsExactly("inst-1");
    }

    @Test
    void advanceQueueAfterSwitch_nullNextBoard_and_nullBench() throws Exception {
        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        java.lang.reflect.Method method = AttackPhaseState.class.getDeclaredMethod("advanceQueueAfterSwitch", GameContext.class);
        method.setAccessible(true);

        ctx.setAwaitingSwitchSelection(true);
        ctx.setPendingSwitches(new java.util.ArrayDeque<>(List.of(
            PendingSwitchRequest.builder().playerId(P2).reason("ATTACK").build()
        )));

        ctx.getBoard().setPlayer2Board(null);
        ctx.setFinished(true);
        method.invoke(state, ctx);
        assertThat(ctx.isAwaitingSwitchSelection()).isFalse();

        PlayerBoard pb2WithNullBench = PlayerBoard.builder().userId(P2).bench(null).build();
        ctx.getBoard().setPlayer2Board(pb2WithNullBench);
        ctx.setAwaitingSwitchSelection(true);
        ctx.getPendingSwitches().clear();
        ctx.getPendingSwitches().add(PendingSwitchRequest.builder().playerId(P2).reason("ATTACK").build());
        method.invoke(state, ctx);
        assertThat(ctx.isAwaitingSwitchSelection()).isFalse();
    }

    @Test
    void extractSwitchTargetInstanceId_nullRaw() throws Exception {
        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        java.lang.reflect.Method method = AttackPhaseState.class.getDeclaredMethod("extractSwitchTargetInstanceId", GameAction.class);
        method.setAccessible(true);

        GameAction action = new GameAction(ActionType.SELECT_SWITCH_TARGET, P1, null, null, null, Map.of("other-key", "value"));
        String res = (String) method.invoke(state, action);
        assertThat(res).isNull();
    }

    @Test
    void handleReplaceActiveAfterKnockOut_multipleReplacements() {
        ctx.clearPendingReplacements();
        ctx.setAwaitingReplacement(true);
        ctx.setAwaitingReplacementPlayerId(P1);
        
        ctx.getPendingReplacementPlayerIds().add(P2);

        pb1.setActive(null);
        InPlayPokemon bench1 = pokemon("bench1", 100);
        pb1.getBench().add(bench1);
        pb2.setActive(pokemon("defender", 100));

        AttackPhaseState state = new AttackPhaseState(null, pipeline, registry, statusEffectManager);
        ctx.setCurrentState(state);

        state.handleAction(ctx, new GameAction(ActionType.REPLACE_ACTIVE_AFTER_KO, P1, null, bench1.getInstanceId(), null, null));
        
        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(ctx.isAwaitingReplacement()).isTrue();
        assertThat(ctx.getAwaitingReplacementPlayerId()).isEqualTo(P2);
    }
}

