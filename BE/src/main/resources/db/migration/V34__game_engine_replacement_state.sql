-- Engine rebuild — Phase A
-- Adds replacement-state columns required by the engine when a Pokemon is
-- knocked out and the affected player must place a new Active from the Bench.
--
-- Pre-existing columns kept as-is (engine maps to them by name):
--   next_timeout_at        -> turn deadline (briefing: turn_deadline_at)
--   current_turn_player_id -> active player (briefing: current_player_id)

ALTER TABLE games
    ADD COLUMN awaiting_replacement     BOOLEAN   NOT NULL DEFAULT FALSE,
    ADD COLUMN replacement_deadline_at  TIMESTAMP NULL;

CREATE INDEX idx_g_awaiting_replacement
    ON games(replacement_deadline_at)
    WHERE awaiting_replacement = TRUE;
