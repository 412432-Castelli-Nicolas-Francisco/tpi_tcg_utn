ALTER TABLE users
    ADD COLUMN two_factor_enabled BOOLEAN DEFAULT FALSE NOT NULL;

CREATE TABLE two_factor_challenges (
    id             BIGSERIAL PRIMARY KEY,
    user_id        BIGINT NOT NULL,
    token_hash     VARCHAR(255) NOT NULL,
    code_hash      VARCHAR(255) NOT NULL,
    expires_at     TIMESTAMP NOT NULL,
    attempts_count INT DEFAULT 0 NOT NULL,
    blocked_until  TIMESTAMP,
    created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT fk_2fa_user FOREIGN KEY (user_id)
        REFERENCES users(id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX idx_2fa_user_id    ON two_factor_challenges(user_id);
CREATE INDEX        idx_2fa_token_hash ON two_factor_challenges(token_hash);
