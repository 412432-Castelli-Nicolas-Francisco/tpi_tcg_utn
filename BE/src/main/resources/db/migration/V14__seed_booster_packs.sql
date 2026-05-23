-- booster_pack_cards rows (which card IDs belong to each pack) are
-- populated by CardSeedRunner after the card catalog is loaded.
INSERT INTO booster_packs (name, description, price_usd, price_coins, cards_per_pack, rarity_distribution)
VALUES
    (
        'XY1 Basic Pack',
        'A standard booster pack from the XY Base Set. 10 cards per pack.',
        1.99,
        500,
        10,
        '{"Common": 6, "Uncommon": 3, "Rare": 1}'::jsonb
    ),
    (
        'XY1 Holo Pack',
        'A premium booster pack with a guaranteed holographic rare. 10 cards per pack.',
        3.99,
        1000,
        10,
        '{"Common": 5, "Uncommon": 3, "Rare": 1, "Rare Holo": 1}'::jsonb
    ),
    (
        'XY1 EX Pack',
        'An elite booster pack with a chance at EX and Ultra Rare cards. 10 cards per pack.',
        7.99,
        2000,
        10,
        '{"Common": 4, "Uncommon": 3, "Rare": 1, "Rare Holo EX": 1, "Rare Ultra": 1}'::jsonb
    );
