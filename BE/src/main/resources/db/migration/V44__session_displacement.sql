ALTER TABLE refresh_tokens
    ADD COLUMN revocation_reason VARCHAR(50),
    ADD COLUMN access_jti        VARCHAR(36);
