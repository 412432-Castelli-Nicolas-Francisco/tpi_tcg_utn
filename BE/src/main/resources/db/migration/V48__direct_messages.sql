CREATE TABLE direct_messages (
    id            BIGSERIAL PRIMARY KEY,
    friendship_id BIGINT NOT NULL,
    sender_id     BIGINT NOT NULL,
    content       VARCHAR(200) NOT NULL,
    created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT fk_dm_friendship FOREIGN KEY (friendship_id) REFERENCES friendships(id) ON DELETE CASCADE,
    CONSTRAINT fk_dm_sender     FOREIGN KEY (sender_id)     REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX idx_dm_friendship_created ON direct_messages(friendship_id, created_at);
