package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

/**
 * Catalog of all effect_type values stored in the attack_effects table.
 *
 * Phase determines WHEN in the AttackPipeline the strategy runs:
 *   - PRE_DAMAGE: inside ApplyAttackerEffectsHandler, before Weakness/Resistance.
 *                 These mutate AttackRequest flags (bonusDamage, ignoreWeakness, etc.).
 *   - POST_DAMAGE: inside ExecuteAttackEffectHandler, after damage is dealt.
 *                  These apply status, heal, discard energy, draw, switch, etc.
 *
 * Adding a new effect type: add a row here AND register a strategy in
 * EffectStrategyRegistry. The registry validates completeness on construction.
 */
public enum EffectType {

    // --- PRE-DAMAGE ---
    IGNORE_WEAKNESS(Phase.PRE_DAMAGE),
    IGNORE_RESISTANCE(Phase.PRE_DAMAGE),
    IGNORE_DEFENDER_EFFECTS(Phase.PRE_DAMAGE),
    FLIP_HEADS_BONUS_DAMAGE(Phase.PRE_DAMAGE),
    FLIP_TAILS_FAIL(Phase.PRE_DAMAGE),
    FLIP_COINS_TIMES_DAMAGE(Phase.PRE_DAMAGE),
    DAMAGE_PER_OWN_ENERGY(Phase.PRE_DAMAGE),
    DAMAGE_PER_OWN_BENCH(Phase.PRE_DAMAGE),
    BONUS_IF_DEFENDER_IS_EX(Phase.PRE_DAMAGE),

    // --- POST-DAMAGE ---
    APPLY_POISONED(Phase.POST_DAMAGE),
    APPLY_BURNED(Phase.POST_DAMAGE),
    APPLY_ASLEEP(Phase.POST_DAMAGE),
    APPLY_PARALYZED(Phase.POST_DAMAGE),
    APPLY_CONFUSED(Phase.POST_DAMAGE),
    DIRECT_DAMAGE_COUNTERS(Phase.POST_DAMAGE),
    BENCH_DAMAGE(Phase.POST_DAMAGE),
    RECOIL_DAMAGE(Phase.POST_DAMAGE),
    FLIP_TAILS_SELF_DAMAGE(Phase.POST_DAMAGE),
    HEAL_SELF(Phase.POST_DAMAGE),
    HEAL_OWN_POKEMON(Phase.POST_DAMAGE),
    DISCARD_ENERGY_SELF(Phase.POST_DAMAGE),
    DISCARD_ENERGY_DEFENDER(Phase.POST_DAMAGE),
    DRAW_CARDS(Phase.POST_DAMAGE),
    SWITCH_SELF_WITH_BENCH(Phase.POST_DAMAGE),
    ATTACH_DISCARD_ENERGY(Phase.POST_DAMAGE),
    ATTACH_DISCARD_ENERGY_ON_FLIP(Phase.POST_DAMAGE),
    SEARCH_DECK_POKEMON(Phase.POST_DAMAGE);

    public enum Phase { PRE_DAMAGE, POST_DAMAGE }

    private final Phase phase;

    EffectType(Phase phase) {
        this.phase = phase;
    }

    public Phase phase() {
        return phase;
    }
}
