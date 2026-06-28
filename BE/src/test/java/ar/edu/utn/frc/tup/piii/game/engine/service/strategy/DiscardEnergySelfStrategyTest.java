package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.DamageType;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.MissingNode;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class DiscardEnergySelfStrategyTest {

    private static final Long P1 = 1L;
    private static final Long P2 = 2L;
    private static final ObjectMapper MAPPER = new ObjectMapper();

    private final DiscardEnergySelfStrategy strategy = new DiscardEnergySelfStrategy();

    @Test
    void apply_does_nothing_when_attacker_is_null() throws Exception {
        AttackRequest req = AttackRequest.builder()
            .context(ctx()).attackerPlayerId(P1)
            .attacker(null).defender(pkmn("d"))
            .attack(attack()).build();
        EffectContext ctx = effectCtx(req, "{\"count\":1}");

        strategy.apply(ctx);
        // no exception, nothing discarded
    }

    @Test
    void apply_does_nothing_when_context_is_null_making_board_null() throws Exception {
        InPlayPokemon attacker = pkmnWithEnergies("a", List.of("fire1"));
        AttackRequest req = AttackRequest.builder()
            .context(null).attackerPlayerId(P1)
            .attacker(attacker).defender(pkmn("d"))
            .attack(attack()).build();
        EffectContext ctx = effectCtx(req, "{\"count\":1}");

        strategy.apply(ctx);
        // board is null → early return, energy not discarded
        assertThat(attacker.getAttachedEnergies()).containsExactly("fire1");
    }

    @Test
    void apply_does_nothing_when_attached_energies_is_null() throws Exception {
        InPlayPokemon attacker = InPlayPokemon.builder()
            .instanceId("a-iid").cardId("a").name("a")
            .maxHp(100).currentHp(100).attachedEnergies(null).build();
        AttackRequest req = AttackRequest.builder()
            .context(ctx()).attackerPlayerId(P1)
            .attacker(attacker).defender(pkmn("d"))
            .attack(attack()).build();

        strategy.apply(effectCtx(req, "{\"count\":1}"));
        // no exception
    }

    @Test
    void apply_does_nothing_when_attached_energies_is_empty() throws Exception {
        InPlayPokemon attacker = pkmnWithEnergies("a", List.of());
        AttackRequest req = AttackRequest.builder()
            .context(ctx()).attackerPlayerId(P1)
            .attacker(attacker).defender(pkmn("d"))
            .attack(attack()).build();

        strategy.apply(effectCtx(req, "{\"count\":1}"));
        assertThat(attacker.getAttachedEnergies()).isEmpty();
    }

    @Test
    void apply_does_nothing_when_count_is_zero() throws Exception {
        InPlayPokemon attacker = pkmnWithEnergies("a", List.of("fire1"));
        AttackRequest req = AttackRequest.builder()
            .context(ctx()).attackerPlayerId(P1)
            .attacker(attacker).defender(pkmn("d"))
            .attack(attack()).build();

        strategy.apply(effectCtx(req, "{\"count\":0}"));
        assertThat(attacker.getAttachedEnergies()).containsExactly("fire1");
    }

    @Test
    void apply_does_nothing_when_textual_count_is_not_all() throws Exception {
        InPlayPokemon attacker = pkmnWithEnergies("a", List.of("fire1"));
        AttackRequest req = AttackRequest.builder()
            .context(ctx()).attackerPlayerId(P1)
            .attacker(attacker).defender(pkmn("d"))
            .attack(attack()).build();

        strategy.apply(effectCtx(req, "{\"count\":\"some\"}"));
        // "some" is textual but not "all" → discardAll=false, toDiscard=0 → returns early
        assertThat(attacker.getAttachedEnergies()).containsExactly("fire1");
    }

    @Test
    void apply_does_nothing_when_no_energy_matches_type() throws Exception {
        InPlayPokemon attacker = pkmnWithEnergies("a", List.of("water1"));
        AttackRequest req = AttackRequest.builder()
            .context(ctx()).attackerPlayerId(P1)
            .attacker(attacker).defender(pkmn("d"))
            .attack(attack()).build();

        // energyType=Fire but only Water is attached; no profileLookup → matchesType returns false → discarded empty
        strategy.apply(effectCtx(req, "{\"count\":1,\"energyType\":\"Fire\"}"));
        assertThat(attacker.getAttachedEnergies()).containsExactly("water1");
    }

    @Test
    void apply_discards_energy_and_publishes_event_when_game_is_set() throws Exception {
        InPlayPokemon attacker = pkmnWithEnergies("a", List.of("fire1", "fire2"));
        GameContext gameCtx = ctx();
        AttackRequest req = AttackRequest.builder()
            .context(gameCtx).attackerPlayerId(P1)
            .attacker(attacker).defender(pkmn("d"))
            .attack(attack()).build();

        strategy.apply(effectCtx(req, "{\"count\":1}"));

        assertThat(attacker.getAttachedEnergies()).hasSize(1);
        assertThat(gameCtx.drainEvents())
            .anyMatch(e -> "ENERGY_DISCARDED".equals(e.getEventType()));
    }

    @Test
    void apply_discards_all_when_count_is_all() throws Exception {
        InPlayPokemon attacker = pkmnWithEnergies("a", List.of("fire1", "fire2", "fire3"));
        GameContext gameCtx = ctx();
        AttackRequest req = AttackRequest.builder()
            .context(gameCtx).attackerPlayerId(P1)
            .attacker(attacker).defender(pkmn("d"))
            .attack(attack()).build();

        strategy.apply(effectCtx(req, "{\"count\":\"all\"}"));

        assertThat(attacker.getAttachedEnergies()).isEmpty();
    }

    // ── helpers ──────────────────────────────────────────────────────────

    private InPlayPokemon pkmn(String id) {
        return InPlayPokemon.builder()
            .instanceId(id + "-iid").cardId(id).name(id)
            .maxHp(100).currentHp(100).attachedEnergies(new ArrayList<>()).build();
    }

    private InPlayPokemon pkmnWithEnergies(String id, List<String> energies) {
        return InPlayPokemon.builder()
            .instanceId(id + "-iid").cardId(id).name(id)
            .maxHp(100).currentHp(100).attachedEnergies(new ArrayList<>(energies)).build();
    }

    private AttackDefinition attack() {
        return AttackDefinition.builder().name("TestAttack").baseDamage(10).damageType(DamageType.FIXED).build();
    }

    private GameContext ctx() {
        PlayerBoard p1 = PlayerBoard.builder().userId(P1)
            .active(pkmn("active")).bench(new ArrayList<>())
            .discardPile(new ArrayList<>()).build();
        PlayerBoard p2 = PlayerBoard.builder().userId(P2)
            .active(pkmn("opp")).build();
        return GameContext.builder().gameId(1L).player1Id(P1).player2Id(P2)
            .board(GameBoard.builder().player1Board(p1).player2Board(p2).build())
            .currentTurnPlayerId(P1).build();
    }

    private EffectContext effectCtx(AttackRequest req, String paramsJson) throws Exception {
        return new EffectContext(req, MAPPER.readTree(paramsJson), null, null);
    }
}
