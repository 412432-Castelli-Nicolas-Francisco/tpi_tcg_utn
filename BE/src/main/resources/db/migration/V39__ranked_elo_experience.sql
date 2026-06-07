ALTER TABLE users
    ADD COLUMN IF NOT EXISTS experience_total BIGINT NOT NULL DEFAULT 0;

ALTER TABLE users
    DROP CONSTRAINT IF EXISTS chk_users_experience_total;

ALTER TABLE users
    ADD CONSTRAINT chk_users_experience_total CHECK (experience_total >= 0);

CREATE TABLE experience_transactions (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id),
    game_id BIGINT NOT NULL REFERENCES games(id),
    match_type VARCHAR(10) NOT NULL,
    result VARCHAR(10) NOT NULL,
    base_xp INTEGER NOT NULL,
    ko_xp INTEGER NOT NULL,
    requested_xp INTEGER NOT NULL,
    applied_xp INTEGER NOT NULL,
    experience_before BIGINT NOT NULL,
    experience_after BIGINT NOT NULL,
    level_before INTEGER NOT NULL,
    level_after INTEGER NOT NULL,
    daily_earned_after INTEGER NOT NULL,
    rating_before INTEGER NOT NULL,
    rating_after INTEGER NOT NULL,
    league_before VARCHAR(10) NOT NULL,
    league_after VARCHAR(10) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC'),
    CONSTRAINT uq_experience_transaction_user_game UNIQUE (user_id, game_id),
    CONSTRAINT chk_experience_transaction_values CHECK (
        base_xp >= 0
        AND ko_xp >= 0
        AND requested_xp >= 0
        AND applied_xp >= 0
        AND applied_xp <= requested_xp
        AND experience_before >= 0
        AND experience_after >= experience_before
        AND level_before >= 1
        AND level_after >= level_before
        AND daily_earned_after BETWEEN 0 AND 1000
        AND rating_before >= 0
        AND rating_after >= 0
    )
);

CREATE INDEX idx_experience_transactions_user_created
    ON experience_transactions(user_id, created_at);

-- Preserve existing ranked players while making skill_ratings the canonical ELO source.
UPDATE skill_ratings sr
SET current_rating = GREATEST(0, u.skill_rating),
    peak_rating = GREATEST(sr.peak_rating, u.skill_rating),
    updated_at = CURRENT_TIMESTAMP
FROM users u
WHERE u.id = sr.user_id;

DROP MATERIALIZED VIEW IF EXISTS leaderboard;

CREATE MATERIALIZED VIEW leaderboard AS
SELECT
    u.id AS user_id,
    u.username,
    COALESCE(sr.current_rating, 1000) AS skill_rating,
    COALESCE(sr.peak_rating, 1000) AS peak_rating,
    COALESCE(sr.wins, 0) AS wins,
    COALESCE(sr.losses, 0) AS losses,
    0 AS draws,
    COALESCE(sr.total_games, 0) AS total_games,
    CASE
        WHEN COALESCE(sr.total_games, 0) > 0
        THEN ROUND((sr.wins::numeric / sr.total_games) * 100, 2)
        ELSE 0
    END AS win_percentage
FROM users u
LEFT JOIN skill_ratings sr ON u.id = sr.user_id
WHERE u.email_verified = TRUE
ORDER BY skill_rating DESC, win_percentage DESC;

CREATE UNIQUE INDEX idx_lb_user ON leaderboard(user_id);
