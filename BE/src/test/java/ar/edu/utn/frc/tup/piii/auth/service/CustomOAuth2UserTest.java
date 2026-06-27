package ar.edu.utn.frc.tup.piii.auth.service;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import org.junit.jupiter.api.Test;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class CustomOAuth2UserTest {

    private static User user(Long id) {
        return User.builder()
            .id(id)
            .username("trainer")
            .email("trainer@pokemon.com")
            .emailVerified(true)
            .build();
    }

    // ── getName ───────────────────────────────────────────────────────────────

    @Test
    void getName_returns_user_id_as_string() {
        CustomOAuth2User oAuth2User = new CustomOAuth2User(user(42L), Map.of(), "google");

        assertThat(oAuth2User.getName()).isEqualTo("42");
    }

    // ── getAttributes ─────────────────────────────────────────────────────────

    @Test
    void getAttributes_returns_the_provided_map() {
        Map<String, Object> attrs = Map.of("email", "trainer@pokemon.com", "sub", "google-uid-123");
        CustomOAuth2User oAuth2User = new CustomOAuth2User(user(1L), attrs, "google");

        assertThat(oAuth2User.getAttributes()).isSameAs(attrs);
    }

    @Test
    void getAttributes_returns_empty_map_when_empty_map_passed() {
        CustomOAuth2User oAuth2User = new CustomOAuth2User(user(1L), Map.of(), "google");

        assertThat(oAuth2User.getAttributes()).isEmpty();
    }

    // ── getAuthorities ────────────────────────────────────────────────────────

    @Test
    void getAuthorities_delegates_to_user_and_contains_role_user() {
        CustomOAuth2User oAuth2User = new CustomOAuth2User(user(1L), Map.of(), "google");

        assertThat(oAuth2User.getAuthorities())
            .extracting(a -> a.getAuthority())
            .containsExactly("ROLE_USER");
    }

    // ── getUser ───────────────────────────────────────────────────────────────

    @Test
    void getUser_returns_the_wrapped_user() {
        User u = user(7L);
        CustomOAuth2User oAuth2User = new CustomOAuth2User(u, Map.of(), "github");

        assertThat(oAuth2User.getUser()).isSameAs(u);
    }

    // ── getProvider ───────────────────────────────────────────────────────────

    @Test
    void getProvider_returns_google() {
        CustomOAuth2User oAuth2User = new CustomOAuth2User(user(1L), Map.of(), "google");

        assertThat(oAuth2User.getProvider()).isEqualTo("google");
    }

    @Test
    void getProvider_returns_github() {
        CustomOAuth2User oAuth2User = new CustomOAuth2User(user(1L), Map.of(), "github");

        assertThat(oAuth2User.getProvider()).isEqualTo("github");
    }
}
