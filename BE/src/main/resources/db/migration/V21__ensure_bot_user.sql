-- Ensure the bot user exists regardless of whether V19 skipped it.
-- Uses conditional insert: no-op if 'codemon_bot' already exists (e.g. in fresh DBs where V19 succeeded).
INSERT INTO users (username, email, password_hash, email_verified,
                   virtual_currency_balance, skill_rating, wins, losses, draws,
                   ranking_points, league, role, last_seen_at,
                   created_at, updated_at)
SELECT 'codemon_bot', 'bot@codemon.local', '__BOT_NO_LOGIN__', TRUE,
       0, 1000, 0, 0, 0,
       0, 'BRONZE', 'USER', NULL,
       CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM users WHERE username = 'codemon_bot');
