package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.GameBoard;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;

import static org.assertj.core.api.Assertions.assertThat;

class BonusIfDefenderIsExStrategyTest {

    private static final Long P1 = 1L;
    private static final Long P2 = 2L;
    private final ObjectMapper mapper = new ObjectMapper();
    private final BonusIfDefenderIsExStrategy strategy = new BonusIfDefenderIsExStrategy();

    @Test
    void type_returns_bonus_if_defender_is_ex() {
        assertThat(strategy.type()).isEqualTo(EffectType.BONUS_IF_DEFENDER_IS_EX);
    }

    @Test
    void apply_does_nothing_when_defender_is_null() {
        AttackRequest req = AttackRequest.builder()
            .context(null).attackerPlayerId(P1)
            .attacker(pkmn("a")).defender(null)
            .build();
        EffectContext ec = new EffectContext(req, mapper.createObjectNode().put("bonus", 30), null, null);
        strategy.apply(ec); // should not throw, no bonus applied
    }

    @Test
    void apply_does_nothing_when_defender_is_not_ex() {
        InPlayPokemon defender = pkmn("notex");
        defender.setEx(false);
        AttackRequest req = AttackRequest.builder()
            .context(null).attackerPlayerId(P1)
            .attacker(pkmn("a")).defender(defender)
            .baseDamage(100).currentDamage(100).build();
        EffectContext ec = new EffectContext(req, mapper.createObjectNode().put("bonus", 30), null, null);
        strategy.apply(ec);
        assertThat(req.getBonusDamage()).isEqualTo(0);
    }

    @Test
    void apply_adds_bonus_when_defender_is_ex() {
        InPlayPokemon defender = pkmn("yveltal-ex");
        defender.setEx(true);
        AttackRequest req = AttackRequest.builder()
            .context(null).attackerPlayerId(P1)
            .attacker(pkmn("a")).defender(defender)
            .baseDamage(100).currentDamage(100).build();
        EffectContext ec = new EffectContext(req, mapper.createObjectNode().put("bonus", 50), null, null);
        strategy.apply(ec);
        assertThat(req.getBonusDamage()).isEqualTo(50);
    }

    private InPlayPokemon pkmn(String id) {
        return InPlayPokemon.builder()
            .instanceId(id + "-iid").cardId(id).name(id)
            .maxHp(100).currentHp(100).attachedEnergies(new ArrayList<>()).build();
    }
}
