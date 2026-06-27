CREATE TABLE password_resets (
    id              BIGSERIAL PRIMARY KEY,
    user_id         BIGINT UNIQUE NOT NULL,
    code_hash       VARCHAR(255) NOT NULL,
    code_expires_at TIMESTAMP NOT NULL,
    attempts_count  INT DEFAULT 0 NOT NULL,
    blocked_until   TIMESTAMP,
    last_resend_at  TIMESTAMP,
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT fk_passwordreset_user FOREIGN KEY (user_id)
        REFERENCES users(id) ON DELETE CASCADE
);
