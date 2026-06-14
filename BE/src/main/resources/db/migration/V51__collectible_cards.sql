-- Catalog of special non-playable collectible cards
CREATE TABLE collectible_cards (
    id         BIGSERIAL    PRIMARY KEY,
    name       TEXT         NOT NULL,
    image_url  TEXT,
    deleted_at TIMESTAMPTZ
);

-- Ownership: which users own which collectible cards
CREATE TABLE user_collectible_cards (
    id                   BIGSERIAL    PRIMARY KEY,
    user_id              BIGINT       NOT NULL REFERENCES users(id),
    collectible_card_id  BIGINT       NOT NULL REFERENCES collectible_cards(id),
    obtained_at          TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX idx_user_collectible_cards_user_id ON user_collectible_cards(user_id);
CREATE INDEX idx_user_collectible_cards_card_id ON user_collectible_cards(collectible_card_id);
