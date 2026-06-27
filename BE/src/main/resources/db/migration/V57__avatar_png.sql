-- The SVG avatars were replaced by PNG icons in FE/public/avatars.
-- Remap any user still pointing at an old .svg path (defaults from V56 or
-- manual picks) and fill any remaining NULL with a random new PNG avatar.
UPDATE users
SET avatar_url = (ARRAY[
        '/avatars/icon0001_f00_s0.png',
        '/avatars/icon0004_f00_s0.png',
        '/avatars/icon0007_f00_s0.png',
        '/avatars/icon0025_f00_s0.png',
        '/avatars/icon0039_f00_s0.png',
        '/avatars/icon0054_f00_s0.png',
        '/avatars/icon0094_f00_s0.png',
        '/avatars/icon0492_f00_s0.png'
    ])[floor(random() * 8) + 1]
WHERE avatar_url IS NULL OR avatar_url LIKE '/avatars/%.svg';
