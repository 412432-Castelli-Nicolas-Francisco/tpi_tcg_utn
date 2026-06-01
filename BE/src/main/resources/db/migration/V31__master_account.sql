-- Master account with all cards in collection.
-- Password: master1234  (BCrypt strength=10)
-- Login via normal auth endpoint: POST /api/auth/login
--   { "email": "master@codemon.local", "password": "master1234" }

INSERT INTO users (
    username, email, password_hash, email_verified,
    virtual_currency_balance, skill_rating, wins, losses, draws,
    ranking_points, league, role, last_seen_at,
    created_at, updated_at
)
SELECT
    'master',
    'master@codemon.local',
    '$2y$10$hsxbkPHufi7kX0C.nVr1le2OflOzNWPjM5fYpnMWQ..Ogpbm3NLqe',
    TRUE,
    9999999, 1000, 0, 0, 0,
    0, 'BRONZE', 'USER', NULL,
    CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM users WHERE username = 'master');

-- Give the master account every card in the catalog (4 copies each)
INSERT INTO user_collection (user_id, card_id, quantity, obtained_date)
SELECT
    (SELECT id FROM users WHERE username = 'master'),
    id,
    4,
    CURRENT_TIMESTAMP
FROM cards_catalog
ON CONFLICT (user_id, card_id) DO NOTHING;
