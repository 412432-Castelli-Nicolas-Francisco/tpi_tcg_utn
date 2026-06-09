CREATE TABLE trusted_ips (
    id           BIGSERIAL PRIMARY KEY,
    user_id      BIGINT    NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    ip_address   VARCHAR(45) NOT NULL,
    created_at   TIMESTAMP NOT NULL DEFAULT NOW(),
    last_used_at TIMESTAMP NOT NULL DEFAULT NOW(),
    expires_at   TIMESTAMP NOT NULL
);

CREATE UNIQUE INDEX idx_trusted_ips_user_ip  ON trusted_ips(user_id, ip_address);
CREATE INDEX        idx_trusted_ips_user_id  ON trusted_ips(user_id);
CREATE INDEX        idx_trusted_ips_expires  ON trusted_ips(expires_at);
