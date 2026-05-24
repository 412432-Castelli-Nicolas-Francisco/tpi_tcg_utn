-- The 146 cards from the XY1 set are NOT loaded via Flyway.
-- They are inserted at application startup by CardSeedRunner,
-- which reads classpath:seed/cards.json.
-- See: PASO_S02_02 (CardSeedRunner)
SELECT 1;
