-- Codemon bot system user — required for PVE games (games.player2_id FK).
-- Login is intentionally impossible: password_hash is not a valid bcrypt value.
INSERT INTO users (id, username, email, password_hash, email_verified,
                   virtual_currency_balance, skill_rating, wins, losses, draws,
                   created_at, updated_at)
VALUES (1, 'codemon_bot', 'bot@codemon.local', '__BOT_NO_LOGIN__', TRUE,
        0, 1000, 0, 0, 0,
        CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

-- Advance the sequence so future real users do not collide with id=1.
SELECT setval('users_id_seq', GREATEST(1, (SELECT MAX(id) FROM users)));
