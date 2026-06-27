package ar.edu.utn.frc.tup.piii.game.engine.state;

import ar.edu.utn.frc.tup.piii.game.engine.ActionType;
import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.cards.xy1.YveltalEvilBallHandler;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.DamageType;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PendingEnergyMove;
import ar.edu.utn.frc.tup.piii.game.engine.model.PendingSwitchRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.StatusCondition;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyKind;
import ar.edu.utn.frc.tup.piii.game.engine.model.energy.EnergyProfile;
import ar.edu.utn.frc.tup.piii.game.engine.pipeline.AttackPipeline;
import ar.edu.utn.frc.tup.piii.shared.util.DeterministicRandomizer;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class AttackPhaseStateTest {

    private static final Long PLAYER_1 = 1L;
    private static final Long PLAYER_2 = 2L;

    @Test
    void evil_ball_from_bot_action_without_extra_deals_damage_and_finishes_attack() {
        AttackDefinition evilBall = AttackDefinition.builder()
            .name("Evil Ball")
            .cost(List.of("Darkness", "Colorless"))
            .baseDamage(20)
            .damageType(DamageType.PLUS)
            .build();
        InPlayPokemon attacker = pokemonWithEnergies("yveltal", "dark-1", "dark-2");
        attacker.setCardId("xy1-79");
        attacker.setAttacks(List.of(evilBall));
        InPlayPokemon defender = pokemon("defender");
        PlayerBoard player1 = PlayerBoard.builder()
            .userId(PLAYER_1)
            .active(attacker)
            .deck(new ArrayList<>(List.of("p1-card")))
            .prizesCount(1)
            .build();
        PlayerBoard player2 = PlayerBoard.builder()
            .userId(PLAYER_2)
            .active(defender)
            .deck(new ArrayList<>(List.of("p2-card")))
            .prizesCount(1)
            .build();
        GameContext ctx = GameContext.builder()
            .gameId(1L)
            .player1Id(PLAYER_1)
            .player2Id(PLAYER_2)
            .currentTurnPlayerId(PLAYER_1)
            .randomizer(new DeterministicRandomizer(CoinResult.HEADS))
            .board(GameBoard.builder().player1Board(player1).player2Board(player2).build())
            .build();
        ctx.getEnergyProfileLookup().put("dark-1",
            new EnergyProfile(EnergyKind.BASIC, List.of("Darkness"), 1, false, false, 0));
        ctx.getEnergyProfileLookup().put("dark-2",
            new EnergyProfile(EnergyKind.BASIC, List.of("Darkness"), 1, false, false, 0));
        CardHandlerRegistry registry = new CardHandlerRegistry(
            List.of(new YveltalEvilBallHandler("xy1-79")));
        GameAction botAction = new GameAction(
            ActionType.DECLARE_ATTACK, PLAYER_1, null, null, "Evil Ball", null);

        new AttackPhaseState(
            botAction,
            new AttackPipeline(registry, null, new DeterministicRandomizer()),
            registry,
            null
        ).onEnter(ctx);

        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(defender.getDamage()).isEqualTo(60);
        assertThat(ctx.getPendingEvents())
            .anyMatch(event -> "DAMAGE_DEALT".equals(event.getEventType()));
    }

    @Test
    void replace_active_after_ko_correct_player_moves_pokemon_and_clears_flag() {
        InPlayPokemon bench = pokemon("pikachu");
        GameContext ctx = contextAwaitingReplacement(PLAYER_1, bench);

        new AttackPhaseState().handleAction(ctx,
            action(ActionType.REPLACE_ACTIVE_AFTER_KO, PLAYER_1, bench.getInstanceId()));

        assertThat(ctx.isAwaitingReplacement()).isFalse();
        assertThat(ctx.getAwaitingReplacementPlayerId()).isNull();
        assertThat(ctx.getPlayerBoard(PLAYER_1).getActive()).isEqualTo(bench);
        assertThat(ctx.getPlayerBoard(PLAYER_1).getBench()).doesNotContain(bench);
        assertThat(ctx.getLastResult().success()).isTrue();
        assertThat(ctx.getPendingEvents())
            .anyMatch(e -> "ACTIVE_REPLACED".equals(e.getEventType()));
        assertThat(ctx.getPendingEvents())
            .anySatisfy(e -> {
                assertThat(e.getEventType()).isEqualTo("ACTIVE_POKEMON_ENTERED");
                assertThat(e.getPayload()).containsEntry("cardId", "pikachu-card");
                assertThat(e.getPayload()).containsEntry("source", "REPLACEMENT");
            });
    }

    @Test
    void replace_active_after_ko_wrong_player_is_rejected() {
        InPlayPokemon bench = pokemon("bulbasaur");
        GameContext ctx = contextAwaitingReplacement(PLAYER_1, bench);

        new AttackPhaseState().handleAction(ctx,
            action(ActionType.REPLACE_ACTIVE_AFTER_KO, PLAYER_2, bench.getInstanceId()));

        assertThat(ctx.isAwaitingReplacement()).isTrue();
        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("not the player");
    }

    @Test
    void replace_active_after_ko_target_not_on_bench_is_rejected() {
        InPlayPokemon bench = pokemon("charmander");
        GameContext ctx = contextAwaitingReplacement(PLAYER_1, bench);

        new AttackPhaseState().handleAction(ctx,
            action(ActionType.REPLACE_ACTIVE_AFTER_KO, PLAYER_1, "unknown-instance-id"));

        assertThat(ctx.isAwaitingReplacement()).isTrue();
        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("not on bench");
    }

    @Test
    void wrong_action_type_while_awaiting_replacement_is_rejected() {
        InPlayPokemon bench = pokemon("squirtle");
        GameContext ctx = contextAwaitingReplacement(PLAYER_1, bench);

        new AttackPhaseState().handleAction(ctx,
            action(ActionType.END_TURN, PLAYER_1, null));

        assertThat(ctx.isAwaitingReplacement()).isTrue();
        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("choose a new Active");
    }

    // ---------- SELECT_SWITCH_TARGET (Rapid Spin et al.) ----------

    @Test
    void select_switch_target_swaps_active_with_bench_and_preserves_energies() {
        InPlayPokemon active = pokemonWithEnergies("blastoise", "energy-A", "energy-B");
        active.applyDamage(20); // damage counters must be preserved
        active.getStatusConditions().add(StatusCondition.POISONED); // must be cleared on leaving Active
        InPlayPokemon benched = pokemonWithEnergies("squirtle", "energy-C");

        GameContext ctx = contextAwaitingSwitch(PLAYER_1, active, benched, "ATTACK");

        new AttackPhaseState().handleAction(ctx,
            actionWithTarget(ActionType.SELECT_SWITCH_TARGET, PLAYER_1, benched.getInstanceId()));

        PlayerBoard board = ctx.getPlayerBoard(PLAYER_1);
        assertThat(board.getActive()).isEqualTo(benched);
        assertThat(board.getBench()).contains(active);
        // Energies preserved on both
        assertThat(active.getAttachedEnergies()).containsExactly("energy-A", "energy-B");
        assertThat(benched.getAttachedEnergies()).containsExactly("energy-C");
        // Damage preserved on the one going to bench
        assertThat(active.getDamage()).isEqualTo(20);
        // Status conditions cleared on the one going to bench
        assertThat(active.getStatusConditions()).isEmpty();
        // Queue drained, flag cleared, finished moves on to END_PHASE
        assertThat(ctx.isAwaitingSwitchSelection()).isFalse();
        assertThat(ctx.getAwaitingSwitchPlayerId()).isNull();
        assertThat(ctx.getPendingSwitches()).isEmpty();
        assertThat(ctx.getPendingEvents())
            .anyMatch(e -> "POKEMON_SWITCHED".equals(e.getEventType()));
        assertThat(ctx.getPendingEvents())
            .anySatisfy(e -> {
                assertThat(e.getEventType()).isEqualTo("ACTIVE_POKEMON_ENTERED");
                assertThat(e.getPayload()).containsEntry("cardId", "squirtle-card");
                assertThat(e.getPayload()).containsEntry("source", "SWITCH");
            });
    }

    @Test
    void select_switch_target_wrong_player_is_rejected_and_queue_intact() {
        InPlayPokemon active = pokemon("attacker");
        InPlayPokemon benched = pokemon("bench-1");
        GameContext ctx = contextAwaitingSwitch(PLAYER_1, active, benched, "ATTACK");

        new AttackPhaseState().handleAction(ctx,
            actionWithTarget(ActionType.SELECT_SWITCH_TARGET, PLAYER_2, benched.getInstanceId()));

        assertThat(ctx.isAwaitingSwitchSelection()).isTrue();
        assertThat(ctx.getPendingSwitches()).hasSize(1);
        assertThat(ctx.getPlayerBoard(PLAYER_1).getActive()).isEqualTo(active);
        assertThat(ctx.getLastResult().success()).isFalse();
    }

    @Test
    void select_switch_target_invalid_instance_is_rejected_queue_intact() {
        InPlayPokemon active = pokemon("attacker");
        InPlayPokemon benched = pokemon("bench-1");
        GameContext ctx = contextAwaitingSwitch(PLAYER_1, active, benched, "ATTACK");

        new AttackPhaseState().handleAction(ctx,
            actionWithTarget(ActionType.SELECT_SWITCH_TARGET, PLAYER_1, "not-on-bench-id"));

        assertThat(ctx.isAwaitingSwitchSelection()).isTrue();
        assertThat(ctx.getPendingSwitches()).hasSize(1);
        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.getLastResult().error()).contains("not on your bench");
    }

    @Test
    void declare_attack_or_end_turn_while_awaiting_switch_is_rejected() {
        InPlayPokemon active = pokemon("attacker");
        InPlayPokemon benched = pokemon("bench-1");
        GameContext ctx = contextAwaitingSwitch(PLAYER_1, active, benched, "ATTACK");

        new AttackPhaseState().handleAction(ctx,
            action(ActionType.END_TURN, PLAYER_1, null));

        assertThat(ctx.isAwaitingSwitchSelection()).isTrue();
        assertThat(ctx.getLastResult().success()).isFalse();
    }

    @Test
    void select_switch_with_followup_emits_prompt_for_next_player_without_advancing_turn() {
        InPlayPokemon p1Active = pokemon("blastoise");
        InPlayPokemon p1Bench = pokemon("p1-bench");
        InPlayPokemon p2Active = pokemon("defender");
        InPlayPokemon p2Bench = pokemon("p2-bench");

        GameContext ctx = contextTwoSwitches(p1Active, p1Bench, p2Active, p2Bench);

        // Attacker resolves their switch first
        new AttackPhaseState().handleAction(ctx,
            actionWithTarget(ActionType.SELECT_SWITCH_TARGET, PLAYER_1, p1Bench.getInstanceId()));

        assertThat(ctx.getPlayerBoard(PLAYER_1).getActive()).isEqualTo(p1Bench);
        // Queue still has the defender's pending switch — turn NOT advanced.
        assertThat(ctx.isAwaitingSwitchSelection()).isTrue();
        assertThat(ctx.getAwaitingSwitchPlayerId()).isEqualTo(PLAYER_2);
        assertThat(ctx.getPendingSwitches()).hasSize(1);
        // A fresh SWITCH_REQUESTED was emitted for the defender.
        assertThat(ctx.getPendingEvents())
            .filteredOn(e -> "SWITCH_REQUESTED".equals(e.getEventType()))
            .hasSize(1);

        // Defender resolves their switch second
        new AttackPhaseState().handleAction(ctx,
            actionWithTarget(ActionType.SELECT_SWITCH_TARGET, PLAYER_2, p2Bench.getInstanceId()));

        assertThat(ctx.getPlayerBoard(PLAYER_2).getActive()).isEqualTo(p2Bench);
        // Queue empty, flag cleared.
        assertThat(ctx.isAwaitingSwitchSelection()).isFalse();
        assertThat(ctx.getPendingSwitches()).isEmpty();
    }

    @Test
    void select_energy_move_moves_exact_card_and_resumes_at_knockout() {
        InPlayPokemon attacker = pokemonWithEnergies("xy1-79", "dark", "dce");
        InPlayPokemon bench = pokemon("bench");
        InPlayPokemon defender = pokemon("defender");
        defender.setMaxHp(90);
        defender.setCurrentHp(0);
        defender.setDamage(90);
        GameContext ctx = contextAwaitingEnergyMove(attacker, bench, defender);
        ctx.queuePrizeTaking(PLAYER_2, 1);

        new AttackPhaseState().handleAction(ctx, new GameAction(
            ActionType.SELECT_ENERGY_MOVE,
            PLAYER_1,
            null,
            bench.getInstanceId(),
            null,
            Map.of(
                "energyIndex", 1,
                "energyCardId", "dce",
                "targetPokemonId", bench.getInstanceId()
            )
        ));

        assertThat(attacker.getAttachedEnergies()).containsExactly("dark");
        assertThat(bench.getAttachedEnergies()).containsExactly("dce");
        assertThat(ctx.isAwaitingEnergyMoveSelection()).isFalse();
        assertThat(ctx.getPendingEnergyMove()).isNull();
        assertThat(ctx.isAwaitingPrize()).isTrue();
        assertThat(ctx.getPendingEvents()).anyMatch(event -> "ENERGY_MOVED".equals(event.getEventType()));
    }

    @Test
    void select_energy_move_rejects_stale_energy_identity_without_mutating_state() {
        InPlayPokemon attacker = pokemonWithEnergies("xy1-79", "dark", "dce");
        InPlayPokemon bench = pokemon("bench");
        GameContext ctx = contextAwaitingEnergyMove(attacker, bench, pokemon("defender"));

        new AttackPhaseState().handleAction(ctx, new GameAction(
            ActionType.SELECT_ENERGY_MOVE,
            PLAYER_1,
            null,
            bench.getInstanceId(),
            null,
            Map.of(
                "energyIndex", 1,
                "energyCardId", "wrong-card",
                "targetPokemonId", bench.getInstanceId()
            )
        ));

        assertThat(ctx.getLastResult().success()).isFalse();
        assertThat(ctx.isAwaitingEnergyMoveSelection()).isTrue();
        assertThat(attacker.getAttachedEnergies()).containsExactly("dark", "dce");
        assertThat(bench.getAttachedEnergies()).isEmpty();
    }

    private GameContext contextAwaitingEnergyMove(
        InPlayPokemon attacker,
        InPlayPokemon bench,
        InPlayPokemon defender
    ) {
        PlayerBoard player1 = PlayerBoard.builder()
            .userId(PLAYER_1)
            .active(attacker)
            .deck(new ArrayList<>(List.of("p1-card")))
            .prizesCount(1)
            .build();
        player1.getBench().add(bench);
        PlayerBoard player2 = PlayerBoard.builder()
            .userId(PLAYER_2)
            .active(defender)
            .deck(new ArrayList<>(List.of("p2-card")))
            .prizesCount(2)
            .build();
        player2.getBench().add(pokemon("defender-bench"));
        GameContext ctx = GameContext.builder()
            .gameId(1L)
            .player1Id(PLAYER_1)
            .player2Id(PLAYER_2)
            .currentTurnPlayerId(PLAYER_1)
            .board(GameBoard.builder().player1Board(player1).player2Board(player2).build())
            .build();
        ctx.setAwaitingEnergyMoveSelection(true);
        ctx.setAwaitingEnergyMovePlayerId(PLAYER_1);
        ctx.setPendingEnergyMove(PendingEnergyMove.builder()
            .attackerInstanceId(attacker.getInstanceId())
            .attackerCardId(attacker.getCardId())
            .defenderInstanceId(defender.getInstanceId())
            .attackName("Y Cyclone")
            .availableEnergyIndices(List.of(0, 1))
            .availableTargetInstanceIds(List.of(bench.getInstanceId()))
            .build());
        return ctx;
    }

    private GameContext contextAwaitingSwitch(Long awaitingPlayerId,
                                              InPlayPokemon active,
                                              InPlayPokemon benched,
                                              String reason) {
        PlayerBoard player1 = PlayerBoard.builder()
            .userId(PLAYER_1)
            .active(active)
            .deck(new ArrayList<>(List.of("p1-card")))
            .prizesCount(1)
            .build();
        player1.getBench().add(benched);

        PlayerBoard player2 = PlayerBoard.builder()
            .userId(PLAYER_2)
            .active(pokemon("opponent-active"))
            .deck(new ArrayList<>(List.of("p2-card")))
            .prizesCount(1)
            .build();

        GameContext ctx = GameContext.builder()
            .gameId(1L)
            .player1Id(PLAYER_1)
            .player2Id(PLAYER_2)
            .currentTurnPlayerId(PLAYER_1)
            .randomizer(new DeterministicRandomizer(CoinResult.HEADS))
            .board(GameBoard.builder()
                .player1Board(player1)
                .player2Board(player2)
                .build())
            .build();

        ctx.getPendingSwitches().add(PendingSwitchRequest.builder()
            .playerId(awaitingPlayerId)
            .reason(reason)
            .sourceAttackName("Rapid Spin")
            .build());
        ctx.setAwaitingSwitchSelection(true);
        ctx.setAwaitingSwitchPlayerId(awaitingPlayerId);
        ctx.setCurrentState(new AttackPhaseState());
        return ctx;
    }

    // ── handleSelectDeckSearchTarget ──────────────────────────────────────────

    @Test
    void deck_search_wrong_action_type_is_rejected() {
        GameContext ctx = contextAwaitingDeckSearch(List.of("xy1-1"));
        new AttackPhaseState().handleAction(ctx,
            new GameAction(ActionType.END_TURN, PLAYER_1, null, null, null, null));
        assertThat(ctx.getLastResult().success()).isFalse();
    }

    @Test
    void deck_search_wrong_player_is_rejected() {
        GameContext ctx = contextAwaitingDeckSearch(List.of("xy1-1"));
        new AttackPhaseState().handleAction(ctx,
            new GameAction(ActionType.SELECT_DECK_SEARCH_TARGET, PLAYER_2, "xy1-1", null, null, null));
        assertThat(ctx.getLastResult().success()).isFalse();
    }

    @Test
    void deck_search_card_not_eligible_is_rejected() {
        GameContext ctx = contextAwaitingDeckSearch(List.of("xy1-1"));
        new AttackPhaseState().handleAction(ctx,
            new GameAction(ActionType.SELECT_DECK_SEARCH_TARGET, PLAYER_1, "xy1-99", null, null, null));
        assertThat(ctx.getLastResult().success()).isFalse();
    }

    @Test
    void deck_search_skip_with_empty_card_resolves_and_shuffles() {
        GameContext ctx = contextAwaitingDeckSearch(List.of("xy1-1"));
        new AttackPhaseState().handleAction(ctx,
            new GameAction(ActionType.SELECT_DECK_SEARCH_TARGET, PLAYER_1, "", null, null, null));
        assertThat(ctx.isAwaitingDeckSearchSelection()).isFalse();
        assertThat(ctx.getLastResult().success()).isTrue();
    }

    @Test
    void deck_search_valid_pick_takes_card_and_resolves() {
        GameContext ctx = contextAwaitingDeckSearch(List.of("xy1-1"));
        // "xy1-1" is in eligible list AND in deck
        new AttackPhaseState().handleAction(ctx,
            new GameAction(ActionType.SELECT_DECK_SEARCH_TARGET, PLAYER_1, "xy1-1", null, null, null));
        assertThat(ctx.isAwaitingDeckSearchSelection()).isFalse();
        assertThat(ctx.getPlayerBoard(PLAYER_1).getHand()).contains("xy1-1");
    }

    private GameContext contextAwaitingDeckSearch(List<String> eligibleCardIds) {
        PlayerBoard p1 = PlayerBoard.builder()
            .userId(PLAYER_1).active(pokemon("attacker"))
            .deck(new ArrayList<>(eligibleCardIds))
            .prizesCount(1).build();
        PlayerBoard p2 = PlayerBoard.builder()
            .userId(PLAYER_2).active(pokemon("defender"))
            .deck(new ArrayList<>(List.of("p2-card"))).prizesCount(1).build();
        GameContext ctx = GameContext.builder()
            .gameId(1L).player1Id(PLAYER_1).player2Id(PLAYER_2)
            .currentTurnPlayerId(PLAYER_1)
            .randomizer(new DeterministicRandomizer(CoinResult.HEADS))
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .build();
        ctx.setAwaitingDeckSearchSelection(true);
        ctx.setAwaitingDeckSearchPlayerId(PLAYER_1);
        ctx.setPendingDeckSearch(ar.edu.utn.frc.tup.piii.game.engine.model.PendingDeckSearch.builder()
            .eligibleCardIds(new ArrayList<>(eligibleCardIds))
            .attackName("Great Ball")
            .shuffleAfter(true)
            .build());
        ctx.setCurrentState(new AttackPhaseState());
        return ctx;
    }

    // ── handleSelectBenchTargets: extra validation paths ─────────────────────

    @Test
    void select_bench_targets_wrong_action_type_is_rejected() {
        PlayerBoard p1 = PlayerBoard.builder()
            .userId(PLAYER_1).active(pokemon("attacker"))
            .deck(new ArrayList<>(List.of())).prizesCount(1).build();
        p1.getBench().add(pokemon("bench1"));
        PlayerBoard p2 = PlayerBoard.builder()
            .userId(PLAYER_2).active(pokemon("defender"))
            .deck(new ArrayList<>(List.of())).prizesCount(1).build();
        GameContext ctx = GameContext.builder()
            .gameId(1L).player1Id(PLAYER_1).player2Id(PLAYER_2)
            .currentTurnPlayerId(PLAYER_1)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build()).build();
        ctx.setAwaitingBenchSelection(true);
        ctx.setAwaitingBenchSelectionPlayerId(PLAYER_1);
        ctx.setPendingBenchDamage(
            ar.edu.utn.frc.tup.piii.game.engine.model.PendingBenchDamage.builder().count(1).build());
        ctx.setCurrentState(new AttackPhaseState());

        new AttackPhaseState().handleAction(ctx,
            new GameAction(ActionType.END_TURN, PLAYER_1, null, null, null, null));
        assertThat(ctx.getLastResult().success()).isFalse();
    }

    private GameContext contextTwoSwitches(InPlayPokemon p1Active, InPlayPokemon p1Bench,
                                           InPlayPokemon p2Active, InPlayPokemon p2Bench) {
        PlayerBoard player1 = PlayerBoard.builder()
            .userId(PLAYER_1).active(p1Active)
            .deck(new ArrayList<>(List.of("p1-card"))).prizesCount(1).build();
        player1.getBench().add(p1Bench);

        PlayerBoard player2 = PlayerBoard.builder()
            .userId(PLAYER_2).active(p2Active)
            .deck(new ArrayList<>(List.of("p2-card"))).prizesCount(1).build();
        player2.getBench().add(p2Bench);

        GameContext ctx = GameContext.builder()
            .gameId(1L).player1Id(PLAYER_1).player2Id(PLAYER_2)
            .currentTurnPlayerId(PLAYER_1)
            .randomizer(new DeterministicRandomizer(CoinResult.HEADS))
            .board(GameBoard.builder().player1Board(player1).player2Board(player2).build())
            .build();

        ctx.getPendingSwitches().add(PendingSwitchRequest.builder()
            .playerId(PLAYER_1).reason("ATTACK").sourceAttackName("Rapid Spin").build());
        ctx.getPendingSwitches().add(PendingSwitchRequest.builder()
            .playerId(PLAYER_2).reason("FORCED_BY_OPPONENT").sourceAttackName("Rapid Spin").build());
        ctx.setAwaitingSwitchSelection(true);
        ctx.setAwaitingSwitchPlayerId(PLAYER_1);
        ctx.setCurrentState(new AttackPhaseState());
        return ctx;
    }

    private GameAction actionWithTarget(ActionType type, Long playerId, String targetInstanceId) {
        return new GameAction(type, playerId, null, targetInstanceId, null,
            java.util.Map.of("targetInstanceId", targetInstanceId));
    }

    private InPlayPokemon pokemonWithEnergies(String name, String... energies) {
        InPlayPokemon p = pokemon(name);
        p.setAttachedEnergies(new ArrayList<>(List.of(energies)));
        return p;
    }

    private GameContext contextAwaitingReplacement(Long awaitingPlayerId, InPlayPokemon benchPokemon) {
        PlayerBoard player1 = PlayerBoard.builder()
            .userId(PLAYER_1)
            .deck(new ArrayList<>(List.of("p1-card")))
            .prizesCount(1)
            .build();
        player1.getBench().add(benchPokemon);

        PlayerBoard player2 = PlayerBoard.builder()
            .userId(PLAYER_2)
            .active(pokemon("opponent-active"))
            .deck(new ArrayList<>(List.of("p2-card")))
            .prizesCount(1)
            .build();

        GameContext ctx = GameContext.builder()
            .gameId(1L)
            .player1Id(PLAYER_1)
            .player2Id(PLAYER_2)
            .currentTurnPlayerId(PLAYER_2)
            .randomizer(new DeterministicRandomizer(CoinResult.HEADS))
            .board(GameBoard.builder()
                .player1Board(player1)
                .player2Board(player2)
                .build())
            .build();

        ctx.setAwaitingReplacement(true);
        ctx.setAwaitingReplacementPlayerId(awaitingPlayerId);
        ctx.setCurrentState(new AttackPhaseState());
        return ctx;
    }

    private GameAction action(ActionType type, Long playerId, String targetPokemonId) {
        return new GameAction(type, playerId, null, targetPokemonId, null, null);
    }

    private InPlayPokemon pokemon(String name) {
        return InPlayPokemon.builder()
            .instanceId(name + "-instance")
            .cardId(name + "-card")
            .name(name)
            .maxHp(100)
            .currentHp(100)
            .build();
    }
}
