-- Forces re-seeding of attack_effects so the corrected AttackEffectParser logic
-- (see plan-latencia/06-bug-circle-circuit-bench-damage.md) applies to existing
-- environments.
--
-- The seed runner (AttackEffectSeedRunner) skips when count > 0; without this
-- TRUNCATE, the old (buggy) BENCH_DAMAGE row for Raichu's Circle Circuit — and
-- potentially other misclassified multiplier attacks — would persist on every
-- upgrade.
--
-- Safe to TRUNCATE: attack_effects has no incoming foreign keys; its FK to
-- cards_catalog only exists in the other direction (effect → card).

TRUNCATE TABLE attack_effects RESTART IDENTITY CASCADE;
