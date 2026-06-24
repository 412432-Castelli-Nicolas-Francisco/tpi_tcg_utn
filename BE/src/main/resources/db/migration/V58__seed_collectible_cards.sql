-- Seed the catalog of non-playable collectible cards.
-- Images live in FE public assets under /collectible-cards and are served from root.
-- Idempotent: re-running won't duplicate rows (matched by name among active cards).
INSERT INTO collectible_cards (name, image_url)
SELECT v.name, v.image_url
FROM (VALUES
    ('Juanse',      '/collectible-cards/juanse.png'),
    ('Prof. Fabio', '/collectible-cards/prof-fabio.png'),
    ('Prof. Joaco', '/collectible-cards/prof-joaco.png'),
    ('Prof. Tincho','/collectible-cards/prof-tincho.png'),
    ('Rami Dev',    '/collectible-cards/rami-dev.png'),
    ('Sr. Hernán',  '/collectible-cards/sr-hernan.png'),
    ('ToroSan',     '/collectible-cards/torosan.jpg')
) AS v(name, image_url)
WHERE NOT EXISTS (
    SELECT 1 FROM collectible_cards c
    WHERE c.name = v.name AND c.deleted_at IS NULL
);
