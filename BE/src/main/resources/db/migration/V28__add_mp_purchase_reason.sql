ALTER TABLE wallet_transactions DROP CONSTRAINT chk_wt_reason;

ALTER TABLE wallet_transactions ADD CONSTRAINT chk_wt_reason CHECK (reason IN (
    'PURCHASE','PACK_PURCHASE','MATCH_REWARD','DAILY_REWARD',
    'PROMO','REFUND','ADMIN_ADJUST','MP_PURCHASE'
));
