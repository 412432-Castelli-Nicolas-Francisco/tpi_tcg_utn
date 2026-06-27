-- Language the PVE bot should speak in, sourced from the player's in-game
-- Settings (Spanish / English). Defaults to Spanish for backwards compatibility.
ALTER TABLE games ADD COLUMN bot_language VARCHAR(2) NOT NULL DEFAULT 'es';

ALTER TABLE games ADD CONSTRAINT chk_g_lang
    CHECK (bot_language IN ('es', 'en'));
