-- Bench target selection
-- Forces re-seeding of attack_effects so the BENCH_DAMAGE rows pick up the new
-- `count` and `random` params introduced by the updated AttackEffectParser.
-- Without these params, attacks like Hydro Bombard ("Does 30 damage to 2 of
-- your opponent's Benched Pokémon") would keep their old behaviour of hitting
-- every benched Pokémon instead of pausing for target selection.
--
-- TRUNCATE is safe: attack_effects has no incoming foreign keys (see V35).

TRUNCATE TABLE attack_effects RESTART IDENTITY CASCADE;
