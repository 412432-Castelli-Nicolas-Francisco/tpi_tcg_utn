CREATE TABLE weekly_active_pokemon_usage (
    week_start   DATE NOT NULL,
    week_end     DATE NOT NULL,
    card_id      VARCHAR(20) NOT NULL,
    uses         BIGINT NOT NULL DEFAULT 0,
    calculated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,

    PRIMARY KEY (week_start, card_id),

    CONSTRAINT fk_weekly_active_pokemon_usage_card
        FOREIGN KEY (card_id)
        REFERENCES cards_catalog(id)
        ON DELETE RESTRICT
);

CREATE INDEX idx_weekly_active_pokemon_usage_top
    ON weekly_active_pokemon_usage (week_start, uses DESC, card_id);
