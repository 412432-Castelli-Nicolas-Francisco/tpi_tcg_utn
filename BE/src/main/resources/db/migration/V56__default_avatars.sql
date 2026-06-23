-- Backfill a random built-in avatar for existing users that never picked one.
-- Keeps parity with new accounts, which now get a random avatar at registration.
UPDATE users
SET avatar_url = (ARRAY[
        '/avatars/ace-trainer.svg',
        '/avatars/bug-catcher.svg',
        '/avatars/channeler.svg',
        '/avatars/cooltrainer.svg',
        '/avatars/hex-maniac.svg',
        '/avatars/lass.svg',
        '/avatars/pokekid.svg',
        '/avatars/youngster.svg'
    ])[floor(random() * 8) + 1]
WHERE avatar_url IS NULL;
