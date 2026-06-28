package ar.edu.utn.frc.tup.piii.game.engine.service;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.cards.CardHandlerRegistry;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class KnockOutResolverTest {

    private KnockOutResolver resolver() {
        return new KnockOutResolver(new VictoryConditionChecker(), new CardHandlerRegistry(List.of()));
    }

    @Test
    void returns_false_when_context_is_null() {
        assertThat(resolver().resolveIfKnockedOut(null, pkmn("p", 0), null)).isFalse();
    }

    @Test
    void returns_false_when_target_is_null() {
        assertThat(resolver().resolveIfKnockedOut(ctx(pkmn("p", 60), null), null, null)).isFalse();
    }

    @Test
    void returns_false_when_target_hp_above_zero() {
        InPlayPokemon alive = pkmn("alive", 60);
        assertThat(resolver().resolveIfKnockedOut(ctx(alive, null), alive, null)).isFalse();
    }

    @Test
    void returns_false_when_target_not_on_any_board() {
        InPlayPokemon ghost = pkmn("ghost", 0);
        InPlayPokemon active = pkmn("active", 60);
        assertThat(resolver().resolveIfKnockedOut(ctx(active, null), ghost, null)).isFalse();
    }

    @Test
    void knocks_out_active_with_bench_schedules_prize_and_defers_replacement() {
        InPlayPokemon ko = pkmn("ko", 0);
        InPlayPokemon bench = pkmn("bench", 60);
        GameContext ctx = ctx(ko, bench);

        boolean result = resolver().resolveIfKnockedOut(ctx, ko, null);

        assertThat(result).isTrue();
        // KO + prize-available are emitted now; the replacement is deferred until
        // after the opponent takes the scheduled prize (two-phase flow), so it is
        // only queued here, not yet emitted as ACTIVE_REPLACEMENT_REQUIRED.
        assertThat(ctx.drainEvents())
            .anyMatch(e -> "POKEMON_KO".equals(e.getEventType()))
            .anyMatch(e -> "PRIZE_AVAILABLE".equals(e.getEventType()))
            .noneMatch(e -> "ACTIVE_REPLACEMENT_REQUIRED".equals(e.getEventType()));
        assertThat(ctx.getPendingReplacementPlayerIds()).contains(1L);
        assertThat(ctx.getBoard().getPlayer1Board().getActive()).isNull();
    }

    @Test
    void knocks_out_active_no_bench_triggers_victory_check_via_auto_prize() {
        InPlayPokemon ko = pkmn("ko", 0);
        // no bench → noBenchAfterKO = true → autoTakePrize branch used
        GameContext ctx = ctxNoBench(ko);

        boolean result = resolver().resolveIfKnockedOut(ctx, ko, null);

        assertThat(result).isTrue();
        // Prize should be taken immediately (PRIZE_TAKEN), not PRIZE_AVAILABLE
        assertThat(ctx.drainEvents())
            .anyMatch(e -> "PRIZE_TAKEN".equals(e.getEventType()));
    }

    @Test
    void ex_pokemon_awards_two_prizes() {
        InPlayPokemon ko = InPlayPokemon.builder()
            .instanceId("ex-iid").cardId("ex-card").name("Yveltal-EX")
            .maxHp(170).currentHp(0).ex(true)
            .attachedEnergies(new ArrayList<>()).build();
        InPlayPokemon bench = pkmn("bench", 60);
        GameContext ctx = ctx(ko, bench);

        resolver().resolveIfKnockedOut(ctx, ko, null);

        // PRIZE_AVAILABLE should note count=2
        assertThat(ctx.drainEvents())
            .anyMatch(e -> "PRIZE_AVAILABLE".equals(e.getEventType())
                && Integer.valueOf(2).equals(e.getPayload().get("count")));
    }

    @Test
    void bench_pokemon_ko_takes_prize_immediately_and_no_replacement_needed() {
        InPlayPokemon active = pkmn("active", 60);
        InPlayPokemon benchKo = pkmn("bench-ko", 0);
        PlayerBoard p1 = PlayerBoard.builder().userId(1L).active(active)
            .bench(new ArrayList<>(List.of(benchKo)))
            .prizesCount(0).prizes(new ArrayList<>()).discardPile(new ArrayList<>()).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(2L).active(pkmn("opp", 60))
            .prizesCount(3).prizes(new ArrayList<>(List.of("p1","p2","p3"))).discardPile(new ArrayList<>()).build();
        GameContext ctx = GameContext.builder().gameId(1L).player1Id(1L).player2Id(2L)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build()).build();

        resolver().resolveIfKnockedOut(ctx, benchKo, null);

        // bench is removed
        assertThat(p1.getBench()).doesNotContain(benchKo);
        // no replacement required (bench KO is not active)
        assertThat(ctx.drainEvents()).noneMatch(e -> "ACTIVE_REPLACEMENT_REQUIRED".equals(e.getEventType()));
    }

    @Test
    void discard_includes_attached_tool_and_energies() {
        InPlayPokemon ko = InPlayPokemon.builder()
            .instanceId("ko-iid").cardId("ko-card").name("ko")
            .maxHp(100).currentHp(0)
            .attachedEnergies(new ArrayList<>(List.of("fire-energy")))
            .attachedTool("hard-charm")
            .build();
        InPlayPokemon bench = pkmn("bench", 60);
        GameContext ctx = ctx(ko, bench);

        resolver().resolveIfKnockedOut(ctx, ko, null);

        PlayerBoard p1 = ctx.getBoard().getPlayer1Board();
        assertThat(p1.getDiscardPile()).contains("fire-energy", "hard-charm", "ko-card");
    }

    @Test
    void resolveIfKnockedOutImmediate_auto_takes_prize_without_bench() {
        InPlayPokemon ko = pkmn("ko", 0);
        PlayerBoard p1 = PlayerBoard.builder().userId(1L).active(ko)
            .bench(new ArrayList<>()).prizesCount(0).prizes(new ArrayList<>()).discardPile(new ArrayList<>()).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(2L).active(pkmn("opp", 60))
            .prizesCount(2).prizes(new ArrayList<>(List.of("p1","p2"))).discardPile(new ArrayList<>()).build();
        GameContext ctx = GameContext.builder().gameId(1L).player1Id(1L).player2Id(2L)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build()).build();

        resolver().resolveIfKnockedOutImmediate(ctx, ko, null);

        // prize taken immediately
        assertThat(ctx.drainEvents()).anyMatch(e -> "PRIZE_TAKEN".equals(e.getEventType()));
    }

    @Test
    void second_replacement_queued_when_replacement_already_pending() {
        InPlayPokemon ko1 = pkmn("ko1", 0);
        InPlayPokemon ko2 = pkmn("ko2", 0);
        InPlayPokemon bench1 = pkmn("b1", 60);
        InPlayPokemon bench2 = pkmn("b2", 60);

        PlayerBoard p1 = PlayerBoard.builder().userId(1L).active(ko1)
            .bench(new ArrayList<>(List.of(bench1))).prizesCount(0)
            .prizes(new ArrayList<>()).discardPile(new ArrayList<>()).build();
        // simulate second board also needing replacement (both KO at same time)
        PlayerBoard p2 = PlayerBoard.builder().userId(2L).active(ko2)
            .bench(new ArrayList<>(List.of(bench2))).prizesCount(2)
            .prizes(new ArrayList<>(List.of("p1","p2"))).discardPile(new ArrayList<>()).build();
        GameContext ctx = GameContext.builder().gameId(1L).player1Id(1L).player2Id(2L)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build()).build();

        KnockOutResolver resolver = resolver();
        resolver.resolveIfKnockedOut(ctx, ko1, null);
        // first replacement is active; now resolve second
        resolver.resolveIfKnockedOut(ctx, ko2, null);

        // both players need replacement; second is queued
        assertThat(ctx.getPendingReplacementPlayerIds()).isNotEmpty();
    }

    @Test
    void returns_false_when_board_is_null() {
        GameContext ctx = GameContext.builder().gameId(1L).player1Id(1L).player2Id(2L)
            .board(null).build();
        assertThat(resolver().resolveIfKnockedOut(ctx, pkmn("p", 0), null)).isFalse();
    }

    @Test
    void immediate_resolve_with_active_and_bench_triggers_replacement() {
        InPlayPokemon ko = pkmn("ko", 0);
        InPlayPokemon bench = pkmn("bench", 60);
        PlayerBoard p1 = PlayerBoard.builder().userId(1L).active(ko)
            .bench(new ArrayList<>(List.of(bench)))
            .prizesCount(0).prizes(new ArrayList<>()).discardPile(new ArrayList<>()).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(2L).active(pkmn("opp", 60))
            .prizesCount(2).prizes(new ArrayList<>(List.of("p1","p2"))).discardPile(new ArrayList<>()).build();
        GameContext ctx = GameContext.builder().gameId(1L).player1Id(1L).player2Id(2L)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build()).build();

        resolver().resolveIfKnockedOutImmediate(ctx, ko, null);

        assertThat(ctx.drainEvents())
            .anyMatch(e -> "ACTIVE_REPLACEMENT_REQUIRED".equals(e.getEventType()));
    }

    @Test
    void immediate_resolve_sets_finished_when_last_prize_taken() {
        InPlayPokemon ko = pkmn("ko", 0);
        PlayerBoard p1 = PlayerBoard.builder().userId(1L).active(ko)
            .bench(new ArrayList<>())
            .prizesCount(0).prizes(new ArrayList<>()).discardPile(new ArrayList<>()).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(2L).active(pkmn("opp", 60))
            .prizesCount(1).prizes(new ArrayList<>(List.of("p1"))).discardPile(new ArrayList<>()).build();
        GameContext ctx = GameContext.builder().gameId(1L).player1Id(1L).player2Id(2L)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build()).build();

        boolean result = resolver().resolveIfKnockedOutImmediate(ctx, ko, null);

        assertThat(result).isTrue();
        assertThat(ctx.isFinished()).isTrue();
    }

    @Test
    void immediate_resolve_taken_zero_when_no_prizes_left() {
        InPlayPokemon ko = pkmn("ko", 0);
        PlayerBoard p1 = PlayerBoard.builder().userId(1L).active(ko)
            .bench(new ArrayList<>())
            .prizesCount(0).prizes(new ArrayList<>()).discardPile(new ArrayList<>()).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(2L).active(pkmn("opp", 60))
            .prizesCount(0).prizes(new ArrayList<>()).discardPile(new ArrayList<>()).build();
        GameContext ctx = GameContext.builder().gameId(1L).player1Id(1L).player2Id(2L)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build()).build();

        resolver().resolveIfKnockedOutImmediate(ctx, ko, null);

        // no PRIZE_TAKEN event because taken=0
        assertThat(ctx.drainEvents()).noneMatch(e -> "PRIZE_TAKEN".equals(e.getEventType()));
    }

    @Test
    void second_replacement_request_queued_when_first_already_active() {
        InPlayPokemon ko1 = pkmn("ko1", 0);
        InPlayPokemon bench1 = pkmn("b1", 60);
        InPlayPokemon ko2 = pkmn("ko2", 0);
        InPlayPokemon bench2 = pkmn("b2", 60);

        // P1 needs 2 prizes so taking 1 doesn't immediately trigger victory
        PlayerBoard p1 = PlayerBoard.builder().userId(1L).active(ko1)
            .bench(new ArrayList<>(List.of(bench1)))
            .prizesCount(2).prizes(new ArrayList<>(List.of("pp1","pp2"))).discardPile(new ArrayList<>()).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(2L).active(ko2)
            .bench(new ArrayList<>(List.of(bench2)))
            .prizesCount(5).prizes(new ArrayList<>(List.of("p1","p2","p3","p4","p5"))).discardPile(new ArrayList<>()).build();
        GameContext ctx = GameContext.builder().gameId(1L).player1Id(1L).player2Id(2L)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build()).build();

        KnockOutResolver resolver = resolver();
        // First immediate resolve: P2 takes prize for ko1, requestReplacement(ctx, 1L) called
        resolver.resolveIfKnockedOutImmediate(ctx, ko1, null);
        // Second immediate resolve: P1 takes prize for ko2 (doesn't win), requestReplacement(ctx, 2L) queued
        resolver.resolveIfKnockedOutImmediate(ctx, ko2, null);

        assertThat(ctx.getPendingReplacementPlayerIds()).contains(2L);
    }

    // ── helpers ──────────────────────────────────────────────────────────

    private InPlayPokemon pkmn(String id, int hp) {
        return InPlayPokemon.builder()
            .instanceId(id + "-iid").cardId(id + "-card").name(id)
            .maxHp(100).currentHp(hp).attachedEnergies(new ArrayList<>()).build();
    }

    private GameContext ctx(InPlayPokemon p1Active, InPlayPokemon p1Bench) {
        PlayerBoard p1 = PlayerBoard.builder().userId(1L).active(p1Active)
            .bench(p1Bench != null ? new ArrayList<>(List.of(p1Bench)) : new ArrayList<>())
            .prizesCount(0).prizes(new ArrayList<>()).discardPile(new ArrayList<>()).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(2L).active(pkmn("opp", 60))
            .prizesCount(3).prizes(new ArrayList<>(List.of("p1","p2","p3"))).discardPile(new ArrayList<>()).build();
        return GameContext.builder().gameId(1L).player1Id(1L).player2Id(2L)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build()).build();
    }

    private GameContext ctxNoBench(InPlayPokemon p1Active) {
        PlayerBoard p1 = PlayerBoard.builder().userId(1L).active(p1Active)
            .bench(new ArrayList<>())
            .prizesCount(0).prizes(new ArrayList<>()).discardPile(new ArrayList<>()).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(2L).active(pkmn("opp", 60))
            .prizesCount(2).prizes(new ArrayList<>(List.of("p1","p2"))).discardPile(new ArrayList<>()).build();
        return GameContext.builder().gameId(1L).player1Id(1L).player2Id(2L)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build()).build();
    }
}
