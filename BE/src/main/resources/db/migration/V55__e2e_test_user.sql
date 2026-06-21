-- Dedicated E2E test user. 2FA disabled, email verified, starter deck assigned.
-- Login: POST /api/auth/login { "usernameOrEmail": "e2e@codemon.local", "password": "e2eTest1234" }

INSERT INTO users (
    username, email, password_hash, email_verified, two_factor_enabled,
    virtual_currency_balance, skill_rating, wins, losses, draws,
    ranking_points, league, role, last_seen_at,
    created_at, updated_at
)
SELECT
    'e2e_tester',
    'e2e@codemon.local',
    '$2y$10$hsxbkPHufi7kX0C.nVr1le2OflOzNWPjM5fYpnMWQ..Ogpbm3NLqe',
    TRUE,
    FALSE,
    9999999, 1000, 0, 0, 0,
    0, 'BRONZE', 'USER', NULL,
    CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM users WHERE username = 'e2e_tester');

INSERT INTO user_collection (user_id, card_id, quantity, obtained_date)
SELECT
    (SELECT id FROM users WHERE username = 'e2e_tester'),
    id,
    4,
    CURRENT_TIMESTAMP
FROM cards_catalog
ON CONFLICT (user_id, card_id) DO NOTHING;
