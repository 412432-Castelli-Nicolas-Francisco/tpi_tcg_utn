-- Heal-all-damage attacks (e.g. Starmie's "Recover": "Discard an Energy attached
-- to this Pokémon and heal all damage from it") were previously parsed only as
-- DISCARD_ENERGY_SELF — the heal regex required a numeric amount and didn't match
-- "heal all damage". AttackEffectParser now emits HEAL_SELF with params.all=true
-- for these attacks. Force a re-seed so existing rows pick up the new effect.
--
-- TRUNCATE is safe: attack_effects has no incoming foreign keys (see V35).

TRUNCATE TABLE attack_effects RESTART IDENTITY CASCADE;
