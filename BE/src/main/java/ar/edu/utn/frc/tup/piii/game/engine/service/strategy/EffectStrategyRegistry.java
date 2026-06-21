package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.port.RandomizerPort;
import ar.edu.utn.frc.tup.piii.game.engine.service.StatusEffectManager;
import ar.edu.utn.frc.tup.piii.game.persistence.entity.AttackEffect;
import ar.edu.utn.frc.tup.piii.shared.util.SecureRandomizer;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.util.EnumMap;
import java.util.List;
import java.util.Map;

/**
 * Maps EffectType → AttackEffectStrategy. Throws IllegalStateException both
 * when an unregistered type is requested and when a registry is constructed
 * with missing types (enforces exhaustiveness at boot).
 *
 * Single instance per AttackPipeline / GameEngine — strategies are stateless.
 */
public class EffectStrategyRegistry {

    private final Map<EffectType, AttackEffectStrategy> strategies;
    private final StatusEffectManager statusManager;
    private final RandomizerPort randomizer;
    private final ObjectMapper objectMapper;

    public EffectStrategyRegistry(List<AttackEffectStrategy> all,
                                  StatusEffectManager statusManager,
                                  RandomizerPort randomizer) {
        this(all, statusManager, randomizer, new ObjectMapper());
    }

    public EffectStrategyRegistry(List<AttackEffectStrategy> all,
                                  StatusEffectManager statusManager,
                                  RandomizerPort randomizer,
                                  ObjectMapper objectMapper) {
        this.statusManager = statusManager;
        this.randomizer = randomizer == null ? new SecureRandomizer() : randomizer;
        this.objectMapper = objectMapper == null ? new ObjectMapper() : objectMapper;
        EnumMap<EffectType, AttackEffectStrategy> map = new EnumMap<>(EffectType.class);
        for (AttackEffectStrategy s : all) {
            EffectType t = s.type();
            if (t == null) {
                throw new IllegalStateException("Strategy " + s.getClass().getSimpleName() + " has null type()");
            }
            if (map.put(t, s) != null) {
                throw new IllegalStateException("Duplicate strategy registered for " + t);
            }
        }
        for (EffectType t : EffectType.values()) {
            if (!map.containsKey(t)) {
                throw new IllegalStateException("No strategy registered for EffectType." + t);
            }
        }
        this.strategies = Map.copyOf(map);
    }

    /** Builds the registry with all default POJO strategies. */
    public static EffectStrategyRegistry defaultRegistry(StatusEffectManager statusManager,
                                                         RandomizerPort randomizer) {
        return new EffectStrategyRegistry(List.of(
            // status (POST_DAMAGE)
            new PoisonEffectStrategy(),
            new BurnEffectStrategy(),
            new SleepEffectStrategy(),
            new ParalyzeEffectStrategy(),
            new ConfuseEffectStrategy(),
            // damage (POST_DAMAGE)
            new DirectDamageCountersStrategy(),
            new BenchDamageStrategy(),
            new RecoilDamageStrategy(),
            new FlipTailsSelfDamageStrategy(),
            // healing
            new HealSelfStrategy(),
            new HealOwnPokemonStrategy(),
            // energy
            new DiscardEnergySelfStrategy(),
            new DiscardEnergyDefenderStrategy(),
            // utility
            new DrawCardsStrategy(),
            new SwitchSelfWithBenchStrategy(),
            new AttachDiscardEnergyOnFlipStrategy(),
            new SearchDeckPokemonStrategy(),
            // pre-damage flags
            new IgnoreWeaknessStrategy(),
            new IgnoreResistanceStrategy(),
            new IgnoreDefenderEffectsStrategy(),
            // pre-damage damage modifiers
            new FlipHeadsBonusDamageStrategy(),
            new FlipTailsFailStrategy(),
            new FlipCoinsTimesDamageStrategy(),
            new DamagePerOwnEnergyStrategy(),
            new DamagePerOwnBenchStrategy(),
            new BonusIfDefenderIsExStrategy()
        ), statusManager, randomizer);
    }

    public AttackEffectStrategy resolve(EffectType type) {
        AttackEffectStrategy s = strategies.get(type);
        if (s == null) {
            throw new IllegalStateException("No strategy registered for EffectType." + type);
        }
        return s;
    }

    /**
     * Looks up a strategy by string name from the attack_effects table. Unknown
     * names raise IllegalStateException to surface schema/code drift early.
     */
    public AttackEffectStrategy resolve(String typeName) {
        try {
            return resolve(EffectType.valueOf(typeName));
        } catch (IllegalArgumentException e) {
            throw new IllegalStateException("Unknown effect_type in attack_effects: " + typeName, e);
        }
    }

    /** Builds an EffectContext for the given AttackEffect and request. */
    public EffectContext buildContext(ar.edu.utn.frc.tup.piii.game.engine.model.AttackRequest request,
                                      AttackEffect effect) {
        JsonNode params = effect == null ? null : effect.getParams();
        return new EffectContext(request, params, statusManager, randomizer);
    }

    public StatusEffectManager statusManager() { return statusManager; }
    public RandomizerPort randomizer() { return randomizer; }
}
