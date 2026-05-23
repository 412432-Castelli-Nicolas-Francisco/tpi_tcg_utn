-- ── V12: Ranking system ───────────────────────────────────────────────────────

ALTER TABLE users
    ADD COLUMN IF NOT EXISTS ranking_points INT DEFAULT 0 NOT NULL,
    ADD COLUMN IF NOT EXISTS league VARCHAR(10) DEFAULT 'BRONZE' NOT NULL,
    ADD COLUMN IF NOT EXISTS role VARCHAR(20) DEFAULT 'USER' NOT NULL,
    ADD CONSTRAINT chk_league CHECK (league IN ('BRONZE','SILVER','GOLD')),
    ADD CONSTRAINT chk_role CHECK (role IN ('USER','ADMIN'));

CREATE INDEX idx_users_league          ON users(league);
CREATE INDEX idx_users_ranking_points  ON users(ranking_points DESC);

CREATE TABLE ranking_history (
    id             BIGSERIAL PRIMARY KEY,
    user_id        BIGINT NOT NULL,
    game_id        BIGINT NOT NULL,
    points_earned  INT NOT NULL,
    league_before  VARCHAR(10) NOT NULL,
    league_after   VARCHAR(10) NOT NULL,
    created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT fk_rh_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_rh_game FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE RESTRICT
);

CREATE INDEX idx_rh_user ON ranking_history(user_id);


-- ── V13: Friendships & presence ───────────────────────────────────────────────

CREATE TABLE friendships (
    id           BIGSERIAL PRIMARY KEY,
    requester_id BIGINT NOT NULL,
    receiver_id  BIGINT NOT NULL,
    status       VARCHAR(20) DEFAULT 'PENDING' NOT NULL,
    created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT fk_fs_requester FOREIGN KEY (requester_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_fs_receiver  FOREIGN KEY (receiver_id)  REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT uq_friendship   UNIQUE (requester_id, receiver_id),
    CONSTRAINT chk_fs_status   CHECK (status IN ('PENDING','ACCEPTED','BLOCKED')),
    CONSTRAINT chk_no_self     CHECK (requester_id != receiver_id)
);

CREATE INDEX idx_fs_requester ON friendships(requester_id, status);
CREATE INDEX idx_fs_receiver  ON friendships(receiver_id, status);

-- Presence is stored in Redis (user:presence:{userId}, TTL 5 min).
-- This column is for last-seen audit only.
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMP;


-- ── V14: News posts ───────────────────────────────────────────────────────────

CREATE TABLE news_posts (
    id           BIGSERIAL PRIMARY KEY,
    title        VARCHAR(255) NOT NULL,
    content      TEXT NOT NULL,
    category     VARCHAR(20) NOT NULL,
    author_id    BIGINT NOT NULL,
    published_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
    created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT fk_news_author FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE RESTRICT,
    CONSTRAINT chk_news_cat CHECK (category IN ('UPDATE','EVENT','MAINTENANCE','ANNOUNCEMENT'))
);

CREATE INDEX idx_news_published ON news_posts(published_at DESC);
CREATE INDEX idx_news_category  ON news_posts(category);


-- ── V15: OAuth2 accounts ──────────────────────────────────────────────────────

CREATE TABLE user_oauth_accounts (
    id               BIGSERIAL PRIMARY KEY,
    user_id          BIGINT NOT NULL,
    provider         VARCHAR(20) NOT NULL,
    provider_user_id VARCHAR(255) NOT NULL,
    email            VARCHAR(100),
    created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT fk_oauth_user      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT uq_oauth_provider  UNIQUE (provider, provider_user_id),
    CONSTRAINT chk_oauth_provider CHECK (provider IN ('GOOGLE','GITHUB'))
);

CREATE INDEX idx_oauth_user   ON user_oauth_accounts(user_id);
CREATE INDEX idx_oauth_lookup ON user_oauth_accounts(provider, provider_user_id);


-- ── V16: Data retention ───────────────────────────────────────────────────────
-- Retention policy:
--   game_events:          90 days from created_at
--   game_state_snapshots: 30 days for FINISHED/ABANDONED games
--   payment_webhooks_log: 180 days after processed=TRUE (regulatory audit)
-- games are never purged — permanent history.

CREATE OR REPLACE FUNCTION purge_expired_data()
RETURNS TABLE(table_name TEXT, deleted_rows BIGINT) AS $$
DECLARE
    v_events    BIGINT;
    v_snapshots BIGINT;
    v_webhooks  BIGINT;
BEGIN
    DELETE FROM game_events
    WHERE created_at < NOW() - INTERVAL '90 days';
    GET DIAGNOSTICS v_events = ROW_COUNT;

    DELETE FROM game_state_snapshots
    WHERE created_at < NOW() - INTERVAL '30 days'
      AND game_id IN (SELECT id FROM games WHERE status IN ('FINISHED','ABANDONED'));
    GET DIAGNOSTICS v_snapshots = ROW_COUNT;

    DELETE FROM payment_webhooks_log
    WHERE created_at < NOW() - INTERVAL '180 days'
      AND processed = TRUE;
    GET DIAGNOSTICS v_webhooks = ROW_COUNT;

    RETURN QUERY VALUES
        ('game_events'::TEXT, v_events),
        ('game_state_snapshots'::TEXT, v_snapshots),
        ('payment_webhooks_log'::TEXT, v_webhooks);
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION purge_expired_data() IS
'Invoked by MaintenanceJob.java with @Scheduled(cron="0 0 4 * * *") — daily 04:00 UTC.';

COMMENT ON TABLE game_events          IS 'Retention: 90 days. Purged by purge_expired_data().';
COMMENT ON TABLE game_state_snapshots IS 'Retention: 30 days for finished games. Purged by purge_expired_data().';
COMMENT ON TABLE payment_webhooks_log IS 'Retention: 180 days after processed=TRUE (regulatory audit).';
COMMENT ON TABLE wallet_transactions  IS 'Retention: permanent (virtual currency audit).';
