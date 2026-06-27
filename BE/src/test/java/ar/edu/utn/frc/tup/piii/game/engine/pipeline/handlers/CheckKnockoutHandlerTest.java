package ar.edu.utn.frc.tup.piii.game.engine.pipeline.handlers;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.service.KnockOutResolver;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;

@ExtendWith(MockitoExtension.class)
class CheckKnockoutHandlerTest {

    @Mock
    private KnockOutResolver knockOutResolver;

    private CheckKnockoutHandler handler() {
        return new CheckKnockoutHandler(knockOutResolver);
    }

    private InPlayPokemon pkmn(String id) {
        return InPlayPokemon.builder()
            .instanceId(id + "-iid").cardId(id + "-card").maxHp(100).currentHp(0)
            .attachedEnergies(new ArrayList<>()).build();
    }

    private GameContext ctx() {
        return GameContext.builder().gameId(1L).player1Id(1L).player2Id(2L).build();
    }

    // ── no damaged targets ────────────────────────────────────────────────────

    @Test
    void proceeds_when_no_damaged_targets() {
        GameContext context = ctx();
        AttackRequest req = AttackRequest.builder()
            .attacker(pkmn("atk")).defender(pkmn("def"))
            .context(context).build();

        handler().handle(req);

        verify(knockOutResolver, never()).resolveIfKnockedOut(any(), any(), any());
    }

    // ── single target ─────────────────────────────────────────────────────────

    @Test
    void calls_resolver_for_each_damaged_target() {
        GameContext context = ctx();
        InPlayPokemon attacker = pkmn("atk");
        InPlayPokemon target1 = pkmn("t1");
        InPlayPokemon target2 = pkmn("t2");

        AttackRequest req = AttackRequest.builder()
            .attacker(attacker).defender(target1)
            .context(context)
            .damagedTargets(new ArrayList<>(List.of(target1, target2)))
            .build();

        handler().handle(req);

        verify(knockOutResolver, times(1)).resolveIfKnockedOut(context, target1, attacker);
        verify(knockOutResolver, times(1)).resolveIfKnockedOut(context, target2, attacker);
    }

    // ── deduplication ─────────────────────────────────────────────────────────

    @Test
    void deduplicates_same_instance_by_id_calls_resolver_once() {
        GameContext context = ctx();
        InPlayPokemon attacker = pkmn("atk");
        InPlayPokemon target = pkmn("t1");

        AttackRequest req = AttackRequest.builder()
            .attacker(attacker).defender(target)
            .context(context)
            .damagedTargets(new ArrayList<>(List.of(target, target)))
            .build();

        handler().handle(req);

        verify(knockOutResolver, times(1)).resolveIfKnockedOut(context, target, attacker);
    }

    // ── early exit on game over ───────────────────────────────────────────────

    @Test
    void stops_processing_when_game_finishes_after_first_target() {
        GameContext context = ctx();
        InPlayPokemon attacker = pkmn("atk");
        InPlayPokemon target1 = pkmn("t1");
        InPlayPokemon target2 = pkmn("t2");

        doAnswer(inv -> {
            context.setFinished(true);
            return null;
        }).when(knockOutResolver).resolveIfKnockedOut(eq(context), eq(target1), eq(attacker));

        AttackRequest req = AttackRequest.builder()
            .attacker(attacker).defender(target1)
            .context(context)
            .damagedTargets(new ArrayList<>(List.of(target1, target2)))
            .build();

        handler().handle(req);

        verify(knockOutResolver, times(1)).resolveIfKnockedOut(context, target1, attacker);
        verify(knockOutResolver, never()).resolveIfKnockedOut(context, target2, attacker);
    }

    @Test
    void returns_result_when_game_finishes_early() {
        GameContext context = ctx();
        InPlayPokemon attacker = pkmn("atk");
        InPlayPokemon target = pkmn("t1");

        doAnswer(inv -> {
            context.setFinished(true);
            return null;
        }).when(knockOutResolver).resolveIfKnockedOut(any(), eq(target), any());

        AttackRequest req = AttackRequest.builder()
            .attacker(attacker).defender(target)
            .context(context)
            .damagedTargets(new ArrayList<>(List.of(target)))
            .build();

        var result = handler().handle(req);

        assertThat(result).isSameAs(req.getResult());
    }

    // ── chain ─────────────────────────────────────────────────────────────────

    @Test
    void proceeds_and_returns_result_when_no_game_over() {
        GameContext context = ctx();
        AttackRequest req = AttackRequest.builder()
            .attacker(pkmn("atk")).defender(pkmn("def"))
            .context(context).build();

        var result = handler().handle(req);

        assertThat(result).isSameAs(req.getResult());
    }
}
