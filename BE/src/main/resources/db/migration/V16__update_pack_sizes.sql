-- Reduce pack size to 5 cards with adjusted rarity distributions.
-- booster_pack_cards is cleared so BoosterPackSeedRunner repopulates on next boot.

UPDATE booster_packs SET
    cards_per_pack = 5,
    rarity_distribution = '{"Common": 3, "Uncommon": 1, "Rare": 1}'::jsonb
WHERE name = 'XY1 Basic Pack';

UPDATE booster_packs SET
    cards_per_pack = 5,
    rarity_distribution = '{"Common": 2, "Uncommon": 1, "Rare": 1, "Rare Holo": 1}'::jsonb
WHERE name = 'XY1 Holo Pack';

UPDATE booster_packs SET
    cards_per_pack = 5,
    rarity_distribution = '{"Common": 1, "Uncommon": 1, "Rare": 1, "Rare Holo EX": 1, "Rare Ultra": 1}'::jsonb
WHERE name = 'XY1 EX Pack';

DELETE FROM booster_pack_cards;
