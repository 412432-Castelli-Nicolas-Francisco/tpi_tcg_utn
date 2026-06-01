-- V30: Add energy_profile JSONB column and backfill types + profiles for XY1 energy cards.
-- Also fixes the pre-existing bug where basic energy cards had types = null,
-- which caused EnergyRequirementValidator.resolvePrimaryType() to fall back to card ID strings
-- instead of type names, breaking typed attack cost validation.

ALTER TABLE cards_catalog
    ADD COLUMN IF NOT EXISTS energy_profile JSONB;

-- Backfill types for basic energy cards (fixes the types = null bug)
UPDATE cards_catalog SET types = ARRAY['Grass']     WHERE id = 'xy1-132';
UPDATE cards_catalog SET types = ARRAY['Fire']      WHERE id = 'xy1-133';
UPDATE cards_catalog SET types = ARRAY['Water']     WHERE id = 'xy1-134';
UPDATE cards_catalog SET types = ARRAY['Lightning'] WHERE id = 'xy1-135';
UPDATE cards_catalog SET types = ARRAY['Psychic']   WHERE id = 'xy1-136';
UPDATE cards_catalog SET types = ARRAY['Fighting']  WHERE id = 'xy1-137';
UPDATE cards_catalog SET types = ARRAY['Darkness']  WHERE id = 'xy1-138';
UPDATE cards_catalog SET types = ARRAY['Metal']     WHERE id = 'xy1-139';
UPDATE cards_catalog SET types = ARRAY['Fairy']     WHERE id = 'xy1-140';

-- Populate energy_profile for basic energy cards
UPDATE cards_catalog SET energy_profile = '{"kind":"BASIC","provides":["Grass"],"units":1,"attachToAny":false,"providesAny":false,"onAttachDamage":0}'
    WHERE id = 'xy1-132';
UPDATE cards_catalog SET energy_profile = '{"kind":"BASIC","provides":["Fire"],"units":1,"attachToAny":false,"providesAny":false,"onAttachDamage":0}'
    WHERE id = 'xy1-133';
UPDATE cards_catalog SET energy_profile = '{"kind":"BASIC","provides":["Water"],"units":1,"attachToAny":false,"providesAny":false,"onAttachDamage":0}'
    WHERE id = 'xy1-134';
UPDATE cards_catalog SET energy_profile = '{"kind":"BASIC","provides":["Lightning"],"units":1,"attachToAny":false,"providesAny":false,"onAttachDamage":0}'
    WHERE id = 'xy1-135';
UPDATE cards_catalog SET energy_profile = '{"kind":"BASIC","provides":["Psychic"],"units":1,"attachToAny":false,"providesAny":false,"onAttachDamage":0}'
    WHERE id = 'xy1-136';
UPDATE cards_catalog SET energy_profile = '{"kind":"BASIC","provides":["Fighting"],"units":1,"attachToAny":false,"providesAny":false,"onAttachDamage":0}'
    WHERE id = 'xy1-137';
UPDATE cards_catalog SET energy_profile = '{"kind":"BASIC","provides":["Darkness"],"units":1,"attachToAny":false,"providesAny":false,"onAttachDamage":0}'
    WHERE id = 'xy1-138';
UPDATE cards_catalog SET energy_profile = '{"kind":"BASIC","provides":["Metal"],"units":1,"attachToAny":false,"providesAny":false,"onAttachDamage":0}'
    WHERE id = 'xy1-139';
UPDATE cards_catalog SET energy_profile = '{"kind":"BASIC","provides":["Fairy"],"units":1,"attachToAny":false,"providesAny":false,"onAttachDamage":0}'
    WHERE id = 'xy1-140';

-- Double Colorless Energy: 2 Colorless units, attaches to any Pokemon
UPDATE cards_catalog SET energy_profile = '{"kind":"SPECIAL","provides":["Colorless"],"units":2,"attachToAny":true,"providesAny":false,"onAttachDamage":0}'
    WHERE id = 'xy1-130';

-- Rainbow Energy: wildcard type, attaches to any Pokemon, deals 10 damage on attach
UPDATE cards_catalog SET energy_profile = '{"kind":"SPECIAL","provides":[],"units":1,"attachToAny":true,"providesAny":true,"onAttachDamage":10}'
    WHERE id = 'xy1-131';
