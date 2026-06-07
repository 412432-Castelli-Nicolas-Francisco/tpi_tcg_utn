ALTER TABLE games DROP CONSTRAINT chk_g_pers;

ALTER TABLE games
    ADD CONSTRAINT chk_g_pers
    CHECK (
        bot_personality IS NULL
        OR bot_personality IN (
            'HERNAN',
            'SANTORO',
            'RAMIRO',
            'JOAQUIN',
            'FABIO',
            'JUANSE',
            'MARTIN'
        )
    );
