package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackDefinition;
import ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.port.RandomizerPort;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class FlipTailsFailStrategyTest {

    private static final Long P1 = 1L;
    private static final Long GAME_ID = 99L;

    @Mock
    private RandomizerPort randomizer;

    private FlipTailsFailStrategy strategy;

    @BeforeEach
    void setUp() {
        strategy = new FlipTailsFailStrategy();
    }

    @Test
    void type_returnsFlipTailsFail() {
        assertThat(strategy.type()).isEqualTo(EffectType.FLIP_TAILS_FAIL);
    }

    @Test
    void apply_heads_doesNotZeroDamage() {
        when(randomizer.flipCoin()).thenReturn(CoinResult.HEADS);

        AttackRequest request = buildRequest(50);
        EffectContext ctx = new EffectContext(request, null, null, randomizer);

        strategy.apply(ctx);

        assertThat(request.getBaseDamage()).isEqualTo(50);
        assertThat(request.getBonusDamage()).isEqualTo(0);
        assertThat(request.getCurrentDamage()).isEqualTo(0);
    }

    @Test
    void apply_tails_zeroesDamage() {
        when(randomizer.flipCoin()).thenReturn(CoinResult.TAILS);

        AttackRequest request = buildRequest(50);
        EffectContext ctx = new EffectContext(request, null, null, randomizer);

        strategy.apply(ctx);

        assertThat(request.getBaseDamage()).isZero();
        assertThat(request.getBonusDamage()).isZero();
        assertThat(request.getCurrentDamage()).isZero();
    }

    @Test
    void apply_heads_withGameContext_enqueuesCoinFlipEvent() {
        when(randomizer.flipCoin()).thenReturn(CoinResult.HEADS);

        GameContext gameCtx = GameContext.builder()
                .gameId(GAME_ID)
                .build();
        AttackDefinition attackDef = AttackDefinition.builder().name("Thunder Shock").build();
        AttackRequest request = AttackRequest.builder()
                .context(gameCtx)
                .attackerPlayerId(P1)
                .attacker(pkmn("Pikachu"))
                .defender(pkmn("Squirtle"))
                .attack(attackDef)
                .baseDamage(30)
                .build();

        EffectContext ctx = new EffectContext(request, null, null, randomizer);

        strategy.apply(ctx);

        assertThat(gameCtx.getPendingEvents()).isNotEmpty();
        assertThat(gameCtx.getPendingEvents().get(0).getEventType()).isEqualTo("COIN_FLIP");
        assertThat(request.getBaseDamage()).isEqualTo(30); // heads = no change
    }

    @Test
    void apply_tails_withGameContext_enqueuesCoinFlipEventAndZeroesDamage() {
        when(randomizer.flipCoin()).thenReturn(CoinResult.TAILS);

        GameContext gameCtx = GameContext.builder()
                .gameId(GAME_ID)
                .build();
        AttackDefinition attackDef = AttackDefinition.builder().name("Thunderbolt").build();
        AttackRequest request = AttackRequest.builder()
                .context(gameCtx)
                .attackerPlayerId(P1)
                .attacker(pkmn("Pikachu"))
                .defender(pkmn("Squirtle"))
                .attack(attackDef)
                .baseDamage(50)
                .bonusDamage(10)
                .currentDamage(60)
                .build();

        EffectContext ctx = new EffectContext(request, null, null, randomizer);

        strategy.apply(ctx);

        assertThat(gameCtx.getPendingEvents()).isNotEmpty();
        assertThat(request.getBaseDamage()).isZero();
        assertThat(request.getBonusDamage()).isZero();
        assertThat(request.getCurrentDamage()).isZero();
    }

    @Test
    void apply_withNullGameContext_doesNotThrow() {
        when(randomizer.flipCoin()).thenReturn(CoinResult.TAILS);

        AttackRequest request = AttackRequest.builder()
                .context(null)
                .attackerPlayerId(P1)
                .attacker(pkmn("Pikachu"))
                .defender(pkmn("Squirtle"))
                .baseDamage(40)
                .build();

        EffectContext ctx = new EffectContext(request, null, null, randomizer);

        strategy.apply(ctx);

        assertThat(request.getBaseDamage()).isZero();
    }

    @Test
    void apply_heads_withNullAttack_handlesGracefully() {
        when(randomizer.flipCoin()).thenReturn(CoinResult.HEADS);

        GameContext gameCtx = GameContext.builder()
                .gameId(GAME_ID)
                .build();
        AttackRequest request = AttackRequest.builder()
                .context(gameCtx)
                .attackerPlayerId(P1)
                .attacker(pkmn("Pikachu"))
                .defender(pkmn("Squirtle"))
                .attack(null)
                .baseDamage(30)
                .build();

        EffectContext ctx = new EffectContext(request, null, null, randomizer);

        // Should not throw - attack name will be null in the payload
        strategy.apply(ctx);

        assertThat(gameCtx.getPendingEvents()).isNotEmpty();
    }

    private AttackRequest buildRequest(int baseDamage) {
        return AttackRequest.builder()
                .context(null)
                .attackerPlayerId(P1)
                .attacker(pkmn("Pikachu"))
                .defender(pkmn("Squirtle"))
                .baseDamage(baseDamage)
                .build();
    }

    private InPlayPokemon pkmn(String name) {
        return InPlayPokemon.builder()
                .instanceId(name + "-iid")
                .cardId(name + "-card")
                .name(name)
                .maxHp(100).currentHp(100)
                .build();
    }
}
