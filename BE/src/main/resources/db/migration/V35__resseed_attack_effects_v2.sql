-- Engine rebuild — Phase A
-- Forces re-seeding of attack_effects so the extended AttackEffectParser (v2)
-- repopulates the table with the 14 new effect types added in this phase:
--
--   FLIP_HEADS_BONUS_DAMAGE, FLIP_TAILS_FAIL, FLIP_COINS_TIMES_DAMAGE,
--   RECOIL_DAMAGE, FLIP_TAILS_SELF_DAMAGE, HEAL_SELF, HEAL_OWN_POKEMON,
--   DISCARD_ENERGY_SELF, DISCARD_ENERGY_DEFENDER, DAMAGE_PER_OWN_ENERGY,
--   DAMAGE_PER_OWN_BENCH, BONUS_IF_DEFENDER_IS_EX, DRAW_CARDS,
--   SWITCH_SELF_WITH_BENCH.
--
-- Coverage target verified by AttackEffectParserTest.covers_majority_of_xy1_catalog:
--   ≥85 of 107 XY1 Pokemon with non-trivial attack text, ≥18 distinct effect types.
--
-- The seed runner (AttackEffectSeedRunner) skips when count > 0; without this
-- TRUNCATE, the smaller v1 dataset (50 effects from 8 types) would persist.
--
-- Safe to TRUNCATE: attack_effects has no incoming foreign keys; its FK to
-- cards_catalog only exists in the other direction (effect → card).

TRUNCATE TABLE attack_effects RESTART IDENTITY CASCADE;
