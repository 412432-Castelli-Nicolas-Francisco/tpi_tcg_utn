-- Starter deck shell rows (user_id = NULL means system-owned).
-- deck_cards rows are populated by CardSeedRunner after the card catalog
-- is loaded, since deck_cards.card_id has a FK to cards_catalog.
INSERT INTO decks (user_id, name, description, is_favorite, is_starter)
VALUES
    (NULL, 'Grass Starter Deck',
     'A beginner deck featuring Grass-type Pokemon from the XY1 set.',
     FALSE, TRUE),
    (NULL, 'Fire Starter Deck',
     'A beginner deck featuring Fire-type Pokemon from the XY1 set.',
     FALSE, TRUE),
    (NULL, 'Water Starter Deck',
     'A beginner deck featuring Water-type Pokemon from the XY1 set.',
     FALSE, TRUE);
