CREATE TABLE login_events (
    id           BIGSERIAL    PRIMARY KEY,
    user_id      BIGINT       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    ip_address   VARCHAR(45)  NOT NULL,
    login_method VARCHAR(20)  NOT NULL,
    user_agent   VARCHAR(500),
    logged_in_at TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_login_events_user_id      ON login_events(user_id);
CREATE INDEX idx_login_events_logged_in_at ON login_events(logged_in_at DESC);
