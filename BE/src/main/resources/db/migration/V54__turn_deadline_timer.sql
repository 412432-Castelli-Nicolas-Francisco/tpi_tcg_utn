ALTER TABLE games
    ADD COLUMN IF NOT EXISTS turn_deadline_at TIMESTAMP;

CREATE INDEX IF NOT EXISTS idx_g_turn_deadline
    ON games(turn_deadline_at)
    WHERE status = 'ACTIVE' AND turn_deadline_at IS NOT NULL;
