CREATE TABLE attack_effects (
    id          BIGSERIAL PRIMARY KEY,
    card_id     VARCHAR(20) NOT NULL,
    attack_name VARCHAR(100) NOT NULL,
    effect_type VARCHAR(50) NOT NULL,
    params      JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT fk_attack_effect_card FOREIGN KEY (card_id)
        REFERENCES cards_catalog(id) ON DELETE CASCADE,
    CONSTRAINT uq_attack_effect UNIQUE (card_id, attack_name, effect_type)
);

CREATE INDEX idx_attack_effects_lookup
    ON attack_effects (card_id, attack_name, effect_type);
