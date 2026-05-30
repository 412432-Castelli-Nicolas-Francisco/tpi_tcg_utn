ALTER TABLE users
    ALTER COLUMN password_hash DROP NOT NULL;

CREATE TABLE IF NOT EXISTS user_oauth_accounts (
    id          BIGSERIAL PRIMARY KEY,
    user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider    VARCHAR(20) NOT NULL,
    provider_id VARCHAR(255) NOT NULL,
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
);

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name = 'user_oauth_accounts'
          AND column_name = 'provider_user_id'
    ) AND NOT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name = 'user_oauth_accounts'
          AND column_name = 'provider_id'
    ) THEN
        ALTER TABLE user_oauth_accounts
            RENAME COLUMN provider_user_id TO provider_id;
    END IF;
END $$;

ALTER TABLE user_oauth_accounts
    ADD COLUMN IF NOT EXISTS provider_id VARCHAR(255);

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name = 'user_oauth_accounts'
          AND column_name = 'provider_user_id'
    ) THEN
        EXECUTE 'UPDATE user_oauth_accounts
                 SET provider_id = provider_user_id
                 WHERE provider_id IS NULL';
    END IF;
END $$;

ALTER TABLE user_oauth_accounts
    ALTER COLUMN provider_id SET NOT NULL;

ALTER TABLE user_oauth_accounts
    DROP CONSTRAINT IF EXISTS uq_oauth_provider,
    DROP CONSTRAINT IF EXISTS user_oauth_accounts_provider_provider_id_key,
    DROP CONSTRAINT IF EXISTS chk_oauth_provider;

ALTER TABLE user_oauth_accounts
    ADD CONSTRAINT uq_oauth_provider UNIQUE (provider, provider_id),
    ADD CONSTRAINT chk_oauth_provider CHECK (provider IN ('google', 'github', 'GOOGLE', 'GITHUB'));

CREATE INDEX IF NOT EXISTS idx_oauth_user
    ON user_oauth_accounts(user_id);

CREATE INDEX IF NOT EXISTS idx_oauth_lookup
    ON user_oauth_accounts(provider, provider_id);
