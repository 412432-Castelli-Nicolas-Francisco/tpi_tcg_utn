-- Yveltal (xy1-78): Oblivion Wing — attach a Basic Darkness Energy from the
-- discard pile to one of the attacker's Benched Pokemon after dealing damage.
INSERT INTO attack_effects (card_id, attack_name, effect_type, params)
VALUES ('xy1-78', 'Oblivion Wing', 'ATTACH_DISCARD_ENERGY',
        '{"count":1,"energyType":"Darkness"}'::jsonb)
ON CONFLICT (card_id, attack_name, effect_type) DO NOTHING;
