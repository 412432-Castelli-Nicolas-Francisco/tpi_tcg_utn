-- ── Mercado Pago: paquetes de monedas y registro de pagos ─────────────────

CREATE TABLE coin_packages (
    id        VARCHAR(50)    PRIMARY KEY,
    name      VARCHAR(100)   NOT NULL,
    coins     BIGINT         NOT NULL,
    price_ars NUMERIC(10, 2) NOT NULL,
    active    BOOLEAN        NOT NULL DEFAULT true
);

INSERT INTO coin_packages (id, name, coins, price_ars) VALUES
    ('starter',  'Starter Pack',  150,  1000.00),
    ('standard', 'Standard Pack', 400,  2500.00),
    ('premium',  'Premium Pack',  900,  5000.00);

CREATE TABLE mp_payments (
    id               BIGSERIAL      PRIMARY KEY,
    user_id          BIGINT         NOT NULL,
    mp_preference_id VARCHAR(255),
    mp_payment_id    BIGINT,
    coin_package_id  VARCHAR(50)    NOT NULL REFERENCES coin_packages(id),
    status           VARCHAR(20)    NOT NULL DEFAULT 'PENDING',
    coins_amount     BIGINT         NOT NULL,
    price_ars        NUMERIC(10, 2) NOT NULL,
    created_at       TIMESTAMPTZ    NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ    NOT NULL DEFAULT now()
);

CREATE INDEX idx_mp_payments_user_id        ON mp_payments (user_id);
CREATE INDEX idx_mp_payments_preference_id  ON mp_payments (mp_preference_id);
CREATE INDEX idx_mp_payments_mp_payment_id  ON mp_payments (mp_payment_id);
