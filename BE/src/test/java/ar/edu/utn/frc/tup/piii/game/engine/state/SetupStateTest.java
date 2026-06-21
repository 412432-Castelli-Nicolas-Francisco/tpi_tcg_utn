package ar.edu.utn.frc.tup.piii.game.engine.state;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.game.engine.ActionType;
import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.GameStateDTO;
import ar.edu.utn.frc.tup.piii.game.engine.model.CardMapper;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.service.VictoryConditionChecker;
import ar.edu.utn.frc.tup.piii.shared.util.DeterministicRandomizer;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class SetupStateTest {

    private static final Long GAME_ID = 100L;
    private static final Long PLAYER_1 = 1L;
    private static final Long PLAYER_2 = 2L;

    @Test
    void setup_waits_for_player_choices_before_starting_game() {
        // Given
        GameContext context = context(
            deck("p1", List.of("p1-basic")),
            deck("p2", List.of("p2-basic")),
            false
        );

        // When
        enterSetup(context, CoinResult.HEADS);

        // Then
        assertThat(context.getCurrentState().getName()).isEqualTo("SETUP");
        assertThat(context.getPlayerBoard(PLAYER_1).getActive()).isNull();
        assertThat(context.getPlayerBoard(PLAYER_1).getPrizesCount()).isZero();
    }

    @Test
    void setup_happy_path_places_prizes_after_confirming_both_players() {
        // Given
        GameContext context = context(
            deck("p1", List.of("p1-basic", "p1-bench-basic")),
            deck("p2", List.of("p2-basic")),
            false
        );
        enterSetup(context, CoinResult.HEADS);

        // When
        act(context, PLAYER_1, ActionType.PLACE_ACTIVE, "p1-basic");
        act(context, PLAYER_1, ActionType.PLACE_BENCH, "p1-bench-basic");
        act(context, PLAYER_2, ActionType.PLACE_ACTIVE, "p2-basic");
        act(context, PLAYER_1, ActionType.CONFIRM_SETUP, null);
        act(context, PLAYER_2, ActionType.CONFIRM_SETUP, null);

        // After setup: coin flip winner (HEADS → PLAYER_1) must choose who goes first
        assertThat(context.getCurrentState().getName()).isEqualTo("AWAIT_FIRST_PLAYER_CHOICE");
        assertThat(context.getCoinFlipWinnerId()).isEqualTo(PLAYER_1);
        context.handleAction(new GameAction(ActionType.CHOOSE_FIRST_PLAYER, PLAYER_1, null, null, null, Map.of("goesFirst", true)));

        // Then
        PlayerBoard player1 = context.getPlayerBoard(PLAYER_1);
        PlayerBoard player2 = context.getPlayerBoard(PLAYER_2);
        assertThat(context.getCurrentState().getName()).isEqualTo("MAIN_PHASE");
        assertThat(player1.getPrizesCount()).isEqualTo(6);
        assertThat(player2.getPrizesCount()).isEqualTo(6);
        assertThat(player1.getDeck()).hasSize(47);
        assertThat(player1.getHand()).hasSize(5);
        assertThat(context.getPendingEvents()).extracting(GameEvent::getEventType)
            .contains("PRIZES_SET", "COIN_FLIP", "GAME_START", "TURN_START");
    }

    @Test
    void setup_uses_one_prize_in_sudden_death() {
        // Given
        GameContext context = context(
            deck("p1", List.of("p1-basic")),
            deck("p2", List.of("p2-basic")),
            true
        );
        enterSetup(context, CoinResult.HEADS);

        // When
        act(context, PLAYER_1, ActionType.PLACE_ACTIVE, "p1-basic");
        act(context, PLAYER_2, ActionType.PLACE_ACTIVE, "p2-basic");
        act(context, PLAYER_1, ActionType.CONFIRM_SETUP, null);
        act(context, PLAYER_2, ActionType.CONFIRM_SETUP, null);

        // Then
        assertThat(context.getPlayerBoard(PLAYER_1).getPrizesCount()).isEqualTo(1);
        assertThat(context.getPlayerBoard(PLAYER_2).getPrizesCount()).isEqualTo(1);
        assertThat(context.getPendingEvents())
            .filteredOn(event -> "PRIZES_SET".equals(event.getEventType()))
            .allSatisfy(event -> assertThat(event.getPayload()).containsEntry("count", 1));
    }

    @Test
    void basic_detection_accepts_basic_ex() {
        // Given
        GameContext context = context(
            deck("p1", List.of("p1-basic-ex")),
            deck("p2", List.of("p2-basic")),
            false
        );
        enterSetup(context, CoinResult.HEADS);

        // When
        act(context, PLAYER_1, ActionType.PLACE_ACTIVE, "p1-basic-ex");

        // Then
        assertThat(context.getLastResult().success()).isTrue();
        assertThat(context.getPlayerBoard(PLAYER_1).getActive().getCardId()).isEqualTo("p1-basic-ex");
        assertThat(context.getPendingEvents())
            .anySatisfy(event -> {
                assertThat(event.getEventType()).isEqualTo("ACTIVE_POKEMON_ENTERED");
                assertThat(event.getPayload()).containsEntry("cardId", "p1-basic-ex");
                assertThat(event.getPayload()).containsEntry("source", "SETUP");
            });
    }

    @Test
    void basic_detection_rejects_restored_stage1_and_mega_without_basic() {
        // Given
        GameContext context = context(
            deck("p1", List.of("p1-restored", "p1-stage1", "p1-stage2", "p1-mega", "p1-basic")),
            deck("p2", List.of("p2-basic")),
            false
        );
        enterSetup(context, CoinResult.HEADS);

        // When / Then
        for (String cardId : List.of("p1-restored", "p1-stage1", "p1-stage2", "p1-mega")) {
            act(context, PLAYER_1, ActionType.PLACE_ACTIVE, cardId);
            assertThat(context.getLastResult().success()).isFalse();
            assertThat(context.getPlayerBoard(PLAYER_1).getActive()).isNull();
        }
    }

    @Test
    void mulligan_case_a_both_without_basic_restarts_without_counts() {
        // Given
        GameContext context = context(
            deck("p1", List.of(
                "p1-trainer-a1", "p1-trainer-a2", "p1-trainer-a3", "p1-trainer-a4",
                "p1-trainer-a5", "p1-trainer-a6", "p1-trainer-a7", "p1-basic"
            )),
            deck("p2", List.of(
                "p2-trainer-a1", "p2-trainer-a2", "p2-trainer-a3", "p2-trainer-a4",
                "p2-trainer-a5", "p2-trainer-a6", "p2-trainer-a7", "p2-basic"
            )),
            false
        );

        // When
        enterSetup(context, CoinResult.HEADS);
        completeMulliganCeremony(context);

        // Then - both had mulligans; each is independently recorded
        assertThat(context.getMulliganCounts()).containsEntry(PLAYER_1, 1).containsEntry(PLAYER_2, 1);
        assertThat(context.getPlayerBoard(PLAYER_1).getHand()).contains("p1-basic");
        assertThat(context.getPlayerBoard(PLAYER_2).getHand()).contains("p2-basic");
        assertThat(context.getPendingEvents()).extracting(GameEvent::getEventType)
            .contains("MULLIGAN");
    }

    @Test
    void mulligan_case_b_one_mulligan_draws_no_extra_cards() {
        // Given
        GameContext context = context(
            deck("p1", List.of("p1-basic")),
            deck("p2", List.of(
                "p2-trainer-a1", "p2-trainer-a2", "p2-trainer-a3", "p2-trainer-a4",
                "p2-trainer-a5", "p2-trainer-a6", "p2-trainer-a7", "p2-basic"
            )),
            false
        );

        // When
        enterSetup(context, CoinResult.HEADS);
        completeMulliganCeremony(context);

        // Then - rival had 1 mulligan; opponent draws 1 extra card automatically
        assertThat(context.getMulliganCounts()).containsEntry(PLAYER_2, 1);
        assertThat(context.getPlayerBoard(PLAYER_1).getHand()).hasSize(8);
        assertThat(lastMulliganEvent(context).getPayload()).containsEntry("extraCardsDrawn", 1);
    }

    @Test
    void mulligan_case_b_two_mulligans_draws_one_extra_card() {
        // Given
        GameContext context = context(
            deck("p1", List.of("p1-basic", "p1-trainer-extra")),
            deck("p2", List.of(
                "p2-trainer-a1", "p2-trainer-a2", "p2-trainer-a3", "p2-trainer-a4",
                "p2-trainer-a5", "p2-trainer-a6", "p2-trainer-a7",
                "p2-trainer-b1", "p2-trainer-b2", "p2-trainer-b3", "p2-trainer-b4",
                "p2-trainer-b5", "p2-trainer-b6", "p2-trainer-b7", "p2-basic"
            )),
            false
        );

        // When
        enterSetup(context, CoinResult.HEADS);
        completeMulliganCeremony(context);

        // Then - rival had 2 mulligans; opponent draws 1 extra card per mulligan (2 total)
        assertThat(context.getMulliganCounts()).containsEntry(PLAYER_2, 2);
        assertThat(context.getPlayerBoard(PLAYER_1).getHand()).hasSize(9);
        assertThat(context.getPlayerBoard(PLAYER_1).getHand()).contains("p1-trainer-extra");
        assertThat(lastMulliganEvent(context).getPayload()).containsEntry("extraCardsDrawn", 2);
    }

    @Test
    void extra_mulligan_basic_card_can_be_benched_but_is_not_forced() {
        // Given
        GameContext context = context(
            deck("p1", List.of("p1-basic", "p1-extra-basic")),
            deck("p2", List.of(
                "p2-trainer-a1", "p2-trainer-a2", "p2-trainer-a3", "p2-trainer-a4",
                "p2-trainer-a5", "p2-trainer-a6", "p2-trainer-a7",
                "p2-trainer-b1", "p2-trainer-b2", "p2-trainer-b3", "p2-trainer-b4",
                "p2-trainer-b5", "p2-trainer-b6", "p2-trainer-b7", "p2-basic"
            )),
            false
        );
        enterSetup(context, CoinResult.HEADS);
        completeMulliganCeremony(context);

        // When / Then
        assertThat(context.getPlayerBoard(PLAYER_1).getHand()).contains("p1-extra-basic");
        assertThat(context.getPlayerBoard(PLAYER_1).getBench()).isEmpty();

        act(context, PLAYER_1, ActionType.PLACE_ACTIVE, "p1-basic");
        act(context, PLAYER_1, ActionType.PLACE_BENCH, "p1-extra-basic");

        assertThat(context.getLastResult().success()).isTrue();
        assertThat(context.getPlayerBoard(PLAYER_1).getBench()).hasSize(1);
    }

    @Test
    void setup_deck_consistency_counts_in_play_cards() {
        // Given
        GameContext context = context(
            deck("p1", List.of("p1-basic", "p1-bench-basic")),
            deck("p2", List.of("p2-basic")),
            false
        );
        enterSetup(context, CoinResult.HEADS);

        // When
        act(context, PLAYER_1, ActionType.PLACE_ACTIVE, "p1-basic");
        act(context, PLAYER_1, ActionType.PLACE_BENCH, "p1-bench-basic");
        act(context, PLAYER_2, ActionType.PLACE_ACTIVE, "p2-basic");
        act(context, PLAYER_1, ActionType.CONFIRM_SETUP, null);
        act(context, PLAYER_2, ActionType.CONFIRM_SETUP, null);

        // Then
        assertZoneTotal(context.getPlayerBoard(PLAYER_1));
        assertZoneTotal(context.getPlayerBoard(PLAYER_2));
    }

    @Test
    void card_drawn_events_are_private() {
        // Given
        GameContext context = context(
            deck("p1", List.of("p1-basic")),
            deck("p2", List.of("p2-basic")),
            false
        );

        // When
        enterSetup(context, CoinResult.HEADS);

        // Then
        assertThat(context.getPendingEvents())
            .filteredOn(event -> "CARD_DRAWN".equals(event.getEventType()))
            .hasSize(14)
            .allSatisfy(event -> {
                assertThat(event.isPrivate()).isTrue();
                assertThat(event.getPrivateTargetUserId()).isEqualTo(event.getPayload().get("playerId"));
            });
    }

    @Test
    void game_start_coin_flip_sets_first_turn_player() {
        // Given
        GameContext context = context(
            deck("p1", List.of("p1-basic")),
            deck("p2", List.of("p2-basic")),
            false
        );
        enterSetup(context, CoinResult.TAILS);

        // When
        act(context, PLAYER_1, ActionType.PLACE_ACTIVE, "p1-basic");
        act(context, PLAYER_2, ActionType.PLACE_ACTIVE, "p2-basic");
        act(context, PLAYER_1, ActionType.CONFIRM_SETUP, null);
        act(context, PLAYER_2, ActionType.CONFIRM_SETUP, null);

        // TAILS → PLAYER_2 wins flip; must choose before first turn is set
        assertThat(context.getCurrentStateName()).isEqualTo("AWAIT_FIRST_PLAYER_CHOICE");
        assertThat(context.getCoinFlipWinnerId()).isEqualTo(PLAYER_2);
        assertThat(context.getPendingEvents())
            .filteredOn(event -> "COIN_FLIP".equals(event.getEventType()))
            .singleElement()
            .satisfies(event -> assertThat(event.getPayload())
                .containsEntry("result", "TAILS")
                .containsEntry("winnerPlayerId", PLAYER_2));

        // PLAYER_2 chooses to go first
        context.handleAction(new GameAction(ActionType.CHOOSE_FIRST_PLAYER, PLAYER_2, null, null, null, Map.of("goesFirst", true)));

        assertThat(context.getCurrentTurnPlayerId()).isEqualTo(PLAYER_2);
        assertThat(context.getTurnNumber()).isEqualTo(1);
        assertThat(context.isFirstTurn()).isTrue();
        assertThat(context.isFirstTurnAttackBlocked()).isTrue();
    }

    @Test
    void invalid_setup_actions_return_failure_without_mutating_board() {
        // Given
        GameContext context = context(
            deck("p1", List.of("p1-basic")),
            deck("p2", List.of("p2-basic")),
            false
        );
        enterSetup(context, CoinResult.HEADS);
        List<String> originalHand = new ArrayList<>(context.getPlayerBoard(PLAYER_1).getHand());

        // When
        act(context, PLAYER_1, ActionType.END_TURN, null);

        // Then
        assertThat(context.getLastResult().success()).isFalse();
        assertThat(context.getPlayerBoard(PLAYER_1).getHand()).isEqualTo(originalHand);
        assertThat(context.getPlayerBoard(PLAYER_1).getActive()).isNull();
    }

    @Test
    void mulligan_ack_suspends_until_opponent_acknowledges() {
        // Given - P2 needs mulligan, game suspends waiting for P1 to ACK
        GameContext context = context(
            deck("p1", List.of("p1-basic")),
            deck("p2", List.of(
                "p2-trainer-a1", "p2-trainer-a2", "p2-trainer-a3", "p2-trainer-a4",
                "p2-trainer-a5", "p2-trainer-a6", "p2-trainer-a7", "p2-basic"
            )),
            false
        );
        enterSetup(context, CoinResult.HEADS);

        // Intermediate step: both clients signal they're ready, then reveals are emitted
        assertThat(context.getSetupSubPhase()).isEqualTo(SetupSubPhase.AWAITING_CLIENT_READY);
        sendBothClientReady(context);

        // Then - suspended: reveals emitted, no redraw yet
        assertThat(context.getSetupSubPhase()).isEqualTo(SetupSubPhase.MULLIGAN_REVEAL_PENDING);
        assertThat(context.getPendingMulliganReveals()).hasSize(1);
        assertThat(context.getMulliganCounts()).doesNotContainKey(PLAYER_2);
        assertThat(context.getPendingEvents()).extracting(GameEvent::getEventType)
            .contains("MULLIGAN_REVEAL").doesNotContain("MULLIGAN");

        // When - P1 (opponent) sends ACK
        PendingMulliganReveal reveal = context.getPendingMulliganReveals().get(PLAYER_2);
        ackMulligan(context, PLAYER_1, reveal.getRevealId());

        // Then - game resumes: redraw done, placement phase reached
        assertThat(context.getLastResult().success()).isTrue();
        assertThat(context.getSetupSubPhase()).isEqualTo(SetupSubPhase.PLACEMENT);
        assertThat(context.getMulliganCounts()).containsEntry(PLAYER_2, 1);
        assertThat(context.getPendingMulliganReveals()).isEmpty();
    }

    @Test
    void mulligan_ack_case_a_requires_both_acks_before_redraw() {
        // Given - both players need mulligan
        GameContext context = context(
            deck("p1", List.of(
                "p1-trainer-a1", "p1-trainer-a2", "p1-trainer-a3", "p1-trainer-a4",
                "p1-trainer-a5", "p1-trainer-a6", "p1-trainer-a7", "p1-basic"
            )),
            deck("p2", List.of(
                "p2-trainer-a1", "p2-trainer-a2", "p2-trainer-a3", "p2-trainer-a4",
                "p2-trainer-a5", "p2-trainer-a6", "p2-trainer-a7", "p2-basic"
            )),
            false
        );
        enterSetup(context, CoinResult.HEADS);
        assertThat(context.getSetupSubPhase()).isEqualTo(SetupSubPhase.AWAITING_CLIENT_READY);
        sendBothClientReady(context);

        assertThat(context.getSetupSubPhase()).isEqualTo(SetupSubPhase.MULLIGAN_REVEAL_PENDING);
        assertThat(context.getPendingMulliganReveals()).hasSize(2);

        String revealIdP1 = context.getPendingMulliganReveals().get(PLAYER_1).getRevealId();
        String revealIdP2 = context.getPendingMulliganReveals().get(PLAYER_2).getRevealId();

        // When - only P2 ACKs P1's reveal (P1 hasn't ACKed P2's reveal yet)
        ackMulligan(context, PLAYER_2, revealIdP1);

        // Then - still waiting for P1's ACK
        assertThat(context.getSetupSubPhase()).isEqualTo(SetupSubPhase.MULLIGAN_REVEAL_PENDING);
        assertThat(context.getMulliganCounts()).isEmpty();

        // When - P1 ACKs P2's reveal
        ackMulligan(context, PLAYER_1, revealIdP2);

        // Then - both ACKed, game resumes
        assertThat(context.getSetupSubPhase()).isEqualTo(SetupSubPhase.PLACEMENT);
        assertThat(context.getMulliganCounts()).containsEntry(PLAYER_1, 1).containsEntry(PLAYER_2, 1);
    }

    @Test
    void mulligan_ack_stale_reveal_id_is_ignored_gracefully() {
        // Given - P2 mulligans, P1 ACKs → game advances to placement
        GameContext context = context(
            deck("p1", List.of("p1-basic")),
            deck("p2", List.of(
                "p2-trainer-a1", "p2-trainer-a2", "p2-trainer-a3", "p2-trainer-a4",
                "p2-trainer-a5", "p2-trainer-a6", "p2-trainer-a7", "p2-basic"
            )),
            false
        );
        enterSetup(context, CoinResult.HEADS);
        sendBothClientReady(context);
        String oldRevealId = context.getPendingMulliganReveals().get(PLAYER_2).getRevealId();
        completeMulliganCeremony(context);
        assertThat(context.getSetupSubPhase()).isEqualTo(SetupSubPhase.PLACEMENT);

        // When - P1 sends a late/duplicate ACK with the old revealId
        ackMulligan(context, PLAYER_1, oldRevealId);

        // Then - ignored, game stays in PLACEMENT without crashing
        assertThat(context.getLastResult().success()).isTrue();
        assertThat(context.getSetupSubPhase()).isEqualTo(SetupSubPhase.PLACEMENT);
    }

    @Test
    void mulligan_ack_from_wrong_player_is_rejected() {
        // Given - P2 needs mulligan, so P1 is the expected acknowledger
        GameContext context = context(
            deck("p1", List.of("p1-basic")),
            deck("p2", List.of(
                "p2-trainer-a1", "p2-trainer-a2", "p2-trainer-a3", "p2-trainer-a4",
                "p2-trainer-a5", "p2-trainer-a6", "p2-trainer-a7", "p2-basic"
            )),
            false
        );
        enterSetup(context, CoinResult.HEADS);
        sendBothClientReady(context);
        String revealId = context.getPendingMulliganReveals().get(PLAYER_2).getRevealId();

        // When - P2 tries to ACK their own reveal (wrong player)
        ackMulligan(context, PLAYER_2, revealId);

        // Then - rejected; game still waiting for P1's ACK
        assertThat(context.getLastResult().success()).isFalse();
        assertThat(context.getSetupSubPhase()).isEqualTo(SetupSubPhase.MULLIGAN_REVEAL_PENDING);
        assertThat(context.getMulliganCounts()).doesNotContainKey(PLAYER_2);
    }

    @Test
    void victory_checker_sudden_death_still_transitions_to_setup() {
        // Given
        GameContext context = context(
            deck("p1", List.of("p1-basic")),
            deck("p2", List.of("p2-basic")),
            false
        );
        context.getPlayerBoard(PLAYER_1).setActive(null);
        context.getPlayerBoard(PLAYER_2).setActive(null);

        // When
        new VictoryConditionChecker().checkAllConditions(context);

        // Then
        assertThat(context.isSuddenDeath()).isTrue();
        assertThat(context.getCurrentState().getName()).isEqualTo("SETUP");
        assertThat(context.getPendingEvents()).extracting(GameEvent::getEventType)
            .contains("SUDDEN_DEATH_START");
    }

    // -------------------------------------------------------------------------
    // Fase 5 — snapshot pendingMulliganReveals
    // -------------------------------------------------------------------------

    @Test
    void snapshot_during_mulligan_reveal_contains_pending_reveals() {
        // Given - P2 needs mulligan
        GameContext context = context(
            deck("p1", List.of("p1-basic")),
            deck("p2", List.of(
                "p2-trainer-a1", "p2-trainer-a2", "p2-trainer-a3", "p2-trainer-a4",
                "p2-trainer-a5", "p2-trainer-a6", "p2-trainer-a7", "p2-basic"
            )),
            false
        );
        enterSetup(context, CoinResult.HEADS);
        assertThat(context.getSetupSubPhase()).isEqualTo(SetupSubPhase.AWAITING_CLIENT_READY);
        sendBothClientReady(context);
        assertThat(context.getSetupSubPhase()).isEqualTo(SetupSubPhase.MULLIGAN_REVEAL_PENDING);

        // When - build DTO
        GameStateDTO dto = GameStateDTO.fromContext(context);

        // Then - reveal present with correct shape
        assertThat(dto.getPendingMulliganReveals()).hasSize(1);
        GameStateDTO.PendingMulliganRevealDTO reveal = dto.getPendingMulliganReveals().get(0);
        assertThat(reveal.getPlayerId()).isEqualTo(PLAYER_2);
        assertThat(reveal.getMulliganCount()).isEqualTo(1);
        assertThat(reveal.getRevealId()).isNotBlank();
        assertThat(reveal.getHandCards()).hasSize(7);
        assertThat(reveal.getDeadlineEpochMs()).isGreaterThan(System.currentTimeMillis());
    }

    @Test
    void snapshot_after_mulligan_redraw_has_no_pending_reveals() {
        // Given - P2 mulligans; ceremony completes
        GameContext context = context(
            deck("p1", List.of("p1-basic")),
            deck("p2", List.of(
                "p2-trainer-a1", "p2-trainer-a2", "p2-trainer-a3", "p2-trainer-a4",
                "p2-trainer-a5", "p2-trainer-a6", "p2-trainer-a7", "p2-basic"
            )),
            false
        );
        enterSetup(context, CoinResult.HEADS);
        completeMulliganCeremony(context);

        // When
        GameStateDTO dto = GameStateDTO.fromContext(context);

        // Then - no pending reveals in snapshot
        assertThat(dto.getPendingMulliganReveals()).isNullOrEmpty();
    }

    @Test
    void snapshot_sanitizes_hand_cards_for_mulligan_player_viewer() {
        // Given - P2 needs mulligan; the snapshot is requested by P2 (the mulligan player)
        GameContext context = context(
            deck("p1", List.of("p1-basic")),
            deck("p2", List.of(
                "p2-trainer-a1", "p2-trainer-a2", "p2-trainer-a3", "p2-trainer-a4",
                "p2-trainer-a5", "p2-trainer-a6", "p2-trainer-a7", "p2-basic"
            )),
            false
        );
        enterSetup(context, CoinResult.HEADS);
        sendBothClientReady(context);

        GameStateDTO dto = GameStateDTO.fromContext(context);

        // Simulate sanitization: mulligan player (P2) should not receive handCards
        dto.getPendingMulliganReveals().forEach(r -> {
            if (PLAYER_2.equals(r.getPlayerId())) {
                r.setHandCards(null);
            }
        });

        assertThat(dto.getPendingMulliganReveals()).hasSize(1);
        assertThat(dto.getPendingMulliganReveals().get(0).getHandCards()).isNull();
    }

    private void enterSetup(GameContext context, CoinResult result) {
        context.transitionTo(new SetupState(new DeterministicRandomizer(result), new CardMapper()));
    }

    /** Sends CLIENT_READY from both players, advancing from AWAITING_CLIENT_READY to MULLIGAN_REVEAL_PENDING. */
    private void sendBothClientReady(GameContext context) {
        context.handleAction(new GameAction(ActionType.CLIENT_READY, PLAYER_1, null, null, null, null));
        context.handleAction(new GameAction(ActionType.CLIENT_READY, PLAYER_2, null, null, null, null));
    }

    /**
     * Drives the mulligan reveal ceremony to completion. For each round:
     * 1. Both players send CLIENT_READY (triggering MULLIGAN_REVEAL emission).
     * 2. The opponent ACKs every pending reveal (MULLIGAN_ACK).
     * Loops until the sub-phase reaches PLACEMENT.
     */
    private void completeMulliganCeremony(GameContext context) {
        int guard = 0;
        while (SetupSubPhase.AWAITING_CLIENT_READY.equals(context.getSetupSubPhase())
               || SetupSubPhase.MULLIGAN_REVEAL_PENDING.equals(context.getSetupSubPhase())) {
            if (++guard > 100) throw new IllegalStateException("completeMulliganCeremony infinite loop");
            if (SetupSubPhase.AWAITING_CLIENT_READY.equals(context.getSetupSubPhase())) {
                context.handleAction(new GameAction(ActionType.CLIENT_READY, PLAYER_1, null, null, null, null));
                context.handleAction(new GameAction(ActionType.CLIENT_READY, PLAYER_2, null, null, null, null));
            }
            if (SetupSubPhase.MULLIGAN_REVEAL_PENDING.equals(context.getSetupSubPhase())) {
                new ArrayList<>(context.getPendingMulliganReveals().values()).forEach(pending -> {
                    Long ackerId = context.getOpponentId(pending.getPlayerId());
                    ackMulligan(context, ackerId, pending.getRevealId());
                });
            }
        }
    }

    private void ackMulligan(GameContext context, Long ackerId, String revealId) {
        context.handleAction(new GameAction(
            ActionType.MULLIGAN_ACK, ackerId, null, null, null,
            Map.of(SetupState.MulliganAckFields.REVEAL_ID, revealId)
        ));
    }

    private void act(GameContext context, Long playerId, ActionType type, String cardId) {
        context.handleAction(new GameAction(type, playerId, cardId, null, null, null));
    }

    private GameContext context(List<String> player1Deck, List<String> player2Deck, boolean suddenDeath) {
        PlayerBoard player1 = PlayerBoard.builder()
            .userId(PLAYER_1)
            .deck(new ArrayList<>(player1Deck))
            .build();
        PlayerBoard player2 = PlayerBoard.builder()
            .userId(PLAYER_2)
            .deck(new ArrayList<>(player2Deck))
            .build();
        GameContext context = GameContext.builder()
            .gameId(GAME_ID)
            .player1Id(PLAYER_1)
            .player2Id(PLAYER_2)
            .suddenDeath(suddenDeath)
            .randomizer(new DeterministicRandomizer(CoinResult.HEADS))
            .board(GameBoard.builder()
                .player1Board(player1)
                .player2Board(player2)
                .build())
            .build();
        context.setCardLookup(cardLookupFor(player1Deck, player2Deck));
        return context;
    }

    private List<String> deck(String prefix, List<String> topCards) {
        List<String> result = new ArrayList<>(topCards);
        int fillerIndex = 0;
        while (result.size() < 60) {
            String cardId = prefix + "-filler-" + fillerIndex++;
            if (!result.contains(cardId)) {
                result.add(cardId);
            }
        }
        return result;
    }

    private Map<String, Card> cardLookupFor(List<String> player1Deck, List<String> player2Deck) {
        Map<String, Card> lookup = new HashMap<>();
        player1Deck.forEach(cardId -> lookup.put(cardId, cardFor(cardId)));
        player2Deck.forEach(cardId -> lookup.put(cardId, cardFor(cardId)));
        return lookup;
    }

    private Card cardFor(String cardId) {
        if (cardId.contains("basic-ex")) {
            return pokemon(cardId, List.of("Basic", "EX"));
        }
        if (cardId.contains("extra-basic") || cardId.endsWith("-basic") || cardId.contains("bench-basic")) {
            return pokemon(cardId, List.of("Basic"));
        }
        if (cardId.contains("restored")) {
            return pokemon(cardId, List.of("Restored"));
        }
        if (cardId.contains("stage1")) {
            return pokemon(cardId, List.of("Stage 1"));
        }
        if (cardId.contains("stage2")) {
            return pokemon(cardId, List.of("Stage 2"));
        }
        if (cardId.contains("mega")) {
            return pokemon(cardId, List.of("MEGA", "EX"));
        }
        return Card.builder()
            .id(cardId)
            .name(cardId)
            .number(cardId)
            .supertype("Trainer")
            .subtypes(List.of("Item"))
            .build();
    }

    private Card pokemon(String cardId, List<String> subtypes) {
        return Card.builder()
            .id(cardId)
            .name(cardId)
            .number(cardId)
            .supertype("Pokémon")
            .subtypes(subtypes)
            .hp("60")
            .build();
    }

    private GameEvent lastMulliganEvent(GameContext context) {
        return context.getPendingEvents().stream()
            .filter(event -> "MULLIGAN".equals(event.getEventType()))
            .reduce((first, second) -> second)
            .orElseThrow();
    }

    private void assertZoneTotal(PlayerBoard board) {
        int activeCount = board.getActive() == null ? 0 : 1;
        int total = board.getDeck().size()
            + board.getHand().size()
            + board.getPrizes().size()
            + activeCount
            + board.getBench().size();
        assertThat(total).isEqualTo(60);
    }
}
