ALTER TABLE game_room_players
    ADD COLUMN ready BOOLEAN DEFAULT FALSE NOT NULL;

ALTER TABLE game_rooms
    ADD COLUMN game_id BIGINT;

ALTER TABLE game_rooms
    ADD CONSTRAINT fk_gr_game FOREIGN KEY (game_id)
        REFERENCES games(id) ON DELETE SET NULL;

ALTER TABLE queue_entries
    ADD COLUMN game_id BIGINT;

ALTER TABLE queue_entries
    ADD CONSTRAINT fk_qe_game FOREIGN KEY (game_id)
        REFERENCES games(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX uq_games_room_code ON games(room_code);
CREATE INDEX idx_qe_user_status_join ON queue_entries(user_id, status, join_time DESC);
