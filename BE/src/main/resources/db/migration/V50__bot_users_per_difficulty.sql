-- Splits the single 'codemon_bot' user into three difficulty-specific bot users so
-- each one can own its own pool of decks (EASY/MEDIUM share starter-style decks,
-- HARD has a curated competitive deck). The decks themselves are created by the
-- StarterDeckSeedRunner and BotHardDeckSeedRunner on application startup.

-- 1. Rename the legacy user so historical games/snapshots referencing it keep working.
UPDATE users SET username = 'codemon_bot_easy',
                 email    = 'bot_easy@codemon.local',
                 updated_at = CURRENT_TIMESTAMP
WHERE username = 'codemon_bot';

-- 2. Insert the two new bot users (idempotent).
INSERT INTO users (username, email, password_hash, email_verified,
                   virtual_currency_balance, skill_rating, wins, losses, draws,
                   ranking_points, league, role, last_seen_at,
                   created_at, updated_at)
SELECT 'codemon_bot_medium', 'bot_medium@codemon.local', '__BOT_NO_LOGIN__', TRUE,
       0, 1000, 0, 0, 0,
       0, 'BRONZE', 'USER', NULL,
       CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM users WHERE username = 'codemon_bot_medium');

INSERT INTO users (username, email, password_hash, email_verified,
                   virtual_currency_balance, skill_rating, wins, losses, draws,
                   ranking_points, league, role, last_seen_at,
                   created_at, updated_at)
SELECT 'codemon_bot_hard', 'bot_hard@codemon.local', '__BOT_NO_LOGIN__', TRUE,
       0, 1000, 0, 0, 0,
       0, 'BRONZE', 'USER', NULL,
       CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM users WHERE username = 'codemon_bot_hard');
