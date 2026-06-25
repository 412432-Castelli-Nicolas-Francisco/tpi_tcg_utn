package ar.edu.utn.frc.tup.piii.world.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class WorldLobbyServiceTest {

    private WorldLobbyService service;

    @BeforeEach
    void setUp() {
        service = new WorldLobbyService();
    }

    @Test
    void active_count_returns_zero_when_no_players() {
        assertThat(service.activeCount("base")).isEqualTo(0);
        assertThat(service.activeCount("unknown-lobby")).isEqualTo(0);
    }

    @Test
    void heartbeat_registers_player_as_active() {
        service.heartbeat("base", "ash");
        assertThat(service.activeCount("base")).isEqualTo(1);
    }

    @Test
    void heartbeat_multiple_players_counts_correctly() {
        service.heartbeat("base", "ash");
        service.heartbeat("base", "misty");
        service.heartbeat("base", "brock");
        assertThat(service.activeCount("base")).isEqualTo(3);
    }

    @Test
    void heartbeat_same_player_twice_counts_once() {
        service.heartbeat("base", "ash");
        service.heartbeat("base", "ash");
        assertThat(service.activeCount("base")).isEqualTo(1);
    }

    @Test
    void heartbeat_different_lobbies_are_independent() {
        service.heartbeat("base", "ash");
        service.heartbeat("other-lobby", "misty");
        assertThat(service.activeCount("base")).isEqualTo(1);
        assertThat(service.activeCount("other-lobby")).isEqualTo(1);
    }

    @Test
    void max_capacity_returns_10_for_base_lobby() {
        assertThat(service.maxCapacity("base")).isEqualTo(10);
    }

    @Test
    void max_capacity_returns_max_int_for_unknown_lobby() {
        assertThat(service.maxCapacity("unknown")).isEqualTo(Integer.MAX_VALUE);
    }

    @Test
    void is_full_returns_false_when_capacity_is_unlimited() {
        service.heartbeat("unlimited-lobby", "ash");
        assertThat(service.isFull("unlimited-lobby", "misty")).isFalse();
    }

    @Test
    void is_full_returns_false_when_no_players_in_capped_lobby() {
        assertThat(service.isFull("base", "ash")).isFalse();
    }

    @Test
    void is_full_returns_false_when_requesting_user_already_inside() {
        // Fill base lobby with 10 players
        for (int i = 0; i < 10; i++) {
            service.heartbeat("base", "player" + i);
        }
        // player0 is already in, so not "full" for them
        assertThat(service.isFull("base", "player0")).isFalse();
    }

    @Test
    void is_full_returns_true_when_lobby_at_capacity_and_new_user() {
        // Fill base lobby (capacity=10)
        for (int i = 0; i < 10; i++) {
            service.heartbeat("base", "player" + i);
        }
        assertThat(service.isFull("base", "newcomer")).isTrue();
    }

    @Test
    void active_players_returns_empty_set_when_no_players() {
        assertThat(service.activePlayers("base")).isEmpty();
        assertThat(service.activePlayers("unknown")).isEmpty();
    }

    @Test
    void active_players_returns_usernames_of_active_players() {
        service.heartbeat("base", "ash");
        service.heartbeat("base", "misty");
        assertThat(service.activePlayers("base")).containsExactlyInAnyOrder("ash", "misty");
    }

    @Test
    void is_full_returns_false_when_players_map_is_null_for_lobby() {
        // Lobby never had heartbeat (players map is null)
        assertThat(service.isFull("base", "newuser")).isFalse();
    }
}
