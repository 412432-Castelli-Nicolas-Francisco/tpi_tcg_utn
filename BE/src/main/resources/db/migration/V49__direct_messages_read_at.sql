ALTER TABLE direct_messages ADD COLUMN read_at TIMESTAMP NULL;

CREATE INDEX idx_dm_unread ON direct_messages(friendship_id, sender_id, read_at);
