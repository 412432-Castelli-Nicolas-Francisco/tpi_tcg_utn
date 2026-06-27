-- Staryu (xy1-33): "Reckless Charge" — This Pokémon does 10 damage to itself.
INSERT INTO attack_effects (card_id, attack_name, effect_type, params)
VALUES ('xy1-33', 'Reckless Charge', 'RECOIL_DAMAGE', '{"amount":10}'::jsonb)
ON CONFLICT (card_id, attack_name, effect_type) DO NOTHING;

-- Lapras (xy1-35): "Seafaring" — Flip 3 coins. For each heads, attach a Water Energy
-- from your discard pile to your Benched Pokémon in any way you like.
INSERT INTO attack_effects (card_id, attack_name, effect_type, params)
VALUES ('xy1-35', 'Seafaring', 'ATTACH_DISCARD_ENERGY_ON_FLIP', '{"coins":3,"energyType":"Water"}'::jsonb)
ON CONFLICT (card_id, attack_name, effect_type) DO NOTHING;

-- Volbeat (xy1-8): "Luring Glow" — Switch 1 of your opponent's Benched Pokémon with
-- your opponent's Active Pokémon. (Attacker does NOT switch; only the opponent does.)
INSERT INTO attack_effects (card_id, attack_name, effect_type, params)
VALUES ('xy1-8', 'Luring Glow', 'SWITCH_SELF_WITH_BENCH', '{"skipSelf":true,"forceOpponentSwitch":true}'::jsonb)
ON CONFLICT (card_id, attack_name, effect_type) DO NOTHING;

-- Illumise (xy1-9): "Pheromotion" — Search your deck for a Grass Pokémon, reveal
-- it, and put it into your hand. Shuffle your deck afterward.
INSERT INTO attack_effects (card_id, attack_name, effect_type, params)
VALUES ('xy1-9', 'Pheromotion', 'SEARCH_DECK_POKEMON', '{"supertype":"Pokémon","type":"Grass","shuffleAfter":true}'::jsonb)
ON CONFLICT (card_id, attack_name, effect_type) DO NOTHING;
