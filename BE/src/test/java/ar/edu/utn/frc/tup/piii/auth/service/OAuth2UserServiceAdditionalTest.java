package ar.edu.utn.frc.tup.piii.auth.service;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.entity.UserOAuthAccount;
import ar.edu.utn.frc.tup.piii.auth.repository.UserOAuthAccountRepository;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.decks.service.DeckService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserRequest;
import org.springframework.security.oauth2.core.AuthorizationGrantType;
import org.springframework.security.oauth2.core.OAuth2AccessToken;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;
import org.springframework.security.oauth2.core.user.OAuth2User;

import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.spy;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OAuth2UserServiceAdditionalTest {

    @Mock private UserRepository userRepository;
    @Mock private UserOAuthAccountRepository oAuthAccountRepository;
    @Mock private DeckService deckService;

    @InjectMocks private OAuth2UserService oAuth2UserService;

    private OAuth2UserRequest googleRequest;
    private OAuth2UserRequest githubRequest;

    @BeforeEach
    void setUp() {
        googleRequest = buildRequest("google");
        githubRequest = buildRequest("github");
    }

    @Test
    void loadUser_nonGithubProviderWithNullEmail_throwsGenericError() {
        OAuth2UserService spyService = spy(oAuth2UserService);
        Map<String, Object> attrs = new HashMap<>();
        attrs.put("sub", "google-123");
        attrs.put("email", null);
        mockSuperLoadUser(spyService, attrs, "sub");

        assertThatThrownBy(() -> spyService.loadUser(googleRequest))
                .isInstanceOf(OAuth2AuthenticationException.class)
                .hasMessageContaining("Could not retrieve email");
    }

    @Test
    void loadUser_blankEmail_throwsError() {
        OAuth2UserService spyService = spy(oAuth2UserService);
        Map<String, Object> attrs = new HashMap<>();
        attrs.put("sub", "google-123");
        attrs.put("email", "  ");
        mockSuperLoadUser(spyService, attrs, "sub");

        assertThatThrownBy(() -> spyService.loadUser(googleRequest))
                .isInstanceOf(OAuth2AuthenticationException.class);
    }

    @Test
    void loadUser_githubProvider_usesIdAsProviderId() {
        OAuth2UserService spyService = spy(oAuth2UserService);
        Map<String, Object> attrs = new HashMap<>();
        attrs.put("id", 12345);
        attrs.put("email", "gh@test.com");
        attrs.put("login", "ghuser");
        mockSuperLoadUser(spyService, attrs, "id");

        User existingUser = User.builder().id(1L).username("ghuser").email("gh@test.com")
                .emailVerified(true).build();
        UserOAuthAccount account = UserOAuthAccount.builder()
                .user(existingUser).provider("github").providerId("12345").build();

        when(oAuthAccountRepository.findByProviderAndProviderId("github", "12345"))
                .thenReturn(Optional.of(account));
        when(userRepository.findById(1L)).thenReturn(Optional.of(existingUser));

        OAuth2User result = spyService.loadUser(githubRequest);

        assertThat(((CustomOAuth2User) result).getUser().getId()).isEqualTo(1L);
    }

    @Test
    void loadUser_newUserWithNullName_usesEmailPrefix() {
        OAuth2UserService spyService = spy(oAuth2UserService);
        Map<String, Object> attrs = new HashMap<>();
        attrs.put("sub", "google-new");
        attrs.put("email", "trainer42@gmail.com");
        // no "name" attribute
        mockSuperLoadUser(spyService, attrs, "sub");

        when(oAuthAccountRepository.findByProviderAndProviderId("google", "google-new"))
                .thenReturn(Optional.empty());
        when(userRepository.findByEmail("trainer42@gmail.com")).thenReturn(Optional.empty());
        when(userRepository.existsByUsername(anyString())).thenReturn(false);
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            return User.builder().id(5L).username(u.getUsername()).email(u.getEmail())
                    .emailVerified(u.isEmailVerified()).build();
        });

        OAuth2User result = spyService.loadUser(googleRequest);

        User created = ((CustomOAuth2User) result).getUser();
        assertThat(created.getUsername()).isEqualTo("trainer42");
    }

    @Test
    void loadUser_shortSanitizedName_fallsBackToUser() {
        OAuth2UserService spyService = spy(oAuth2UserService);
        Map<String, Object> attrs = new HashMap<>();
        attrs.put("sub", "google-short");
        attrs.put("email", "ab@gmail.com");
        attrs.put("name", "A!"); // sanitized to "a" which is < 3 chars
        mockSuperLoadUser(spyService, attrs, "sub");

        when(oAuthAccountRepository.findByProviderAndProviderId("google", "google-short"))
                .thenReturn(Optional.empty());
        when(userRepository.findByEmail("ab@gmail.com")).thenReturn(Optional.empty());
        when(userRepository.existsByUsername("user")).thenReturn(false);
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            return User.builder().id(6L).username(u.getUsername()).email(u.getEmail())
                    .emailVerified(u.isEmailVerified()).build();
        });

        OAuth2User result = spyService.loadUser(googleRequest);

        User created = ((CustomOAuth2User) result).getUser();
        assertThat(created.getUsername()).isEqualTo("user");
    }

    @Test
    void loadUser_usernameCollision_appendsSuffix() {
        OAuth2UserService spyService = spy(oAuth2UserService);
        Map<String, Object> attrs = new HashMap<>();
        attrs.put("sub", "google-collision");
        attrs.put("email", "brock@gmail.com");
        attrs.put("name", "Brock");
        mockSuperLoadUser(spyService, attrs, "sub");

        when(oAuthAccountRepository.findByProviderAndProviderId("google", "google-collision"))
                .thenReturn(Optional.empty());
        when(userRepository.findByEmail("brock@gmail.com")).thenReturn(Optional.empty());
        // First call: username "brock" exists; second call: with suffix doesn't exist
        when(userRepository.existsByUsername(anyString()))
                .thenReturn(true)
                .thenReturn(false);
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            return User.builder().id(7L).username(u.getUsername()).email(u.getEmail())
                    .emailVerified(u.isEmailVerified()).build();
        });

        OAuth2User result = spyService.loadUser(googleRequest);

        User created = ((CustomOAuth2User) result).getUser();
        // Should have a suffix appended (e.g., "brock1234")
        assertThat(created.getUsername()).startsWith("brock");
        assertThat(created.getUsername().length()).isGreaterThan("brock".length());
    }

    @Test
    void loadUser_deckAssignmentFails_doesNotPropagate() {
        OAuth2UserService spyService = spy(oAuth2UserService);
        Map<String, Object> attrs = new HashMap<>();
        attrs.put("sub", "google-deck-fail");
        attrs.put("email", "deckfail@gmail.com");
        attrs.put("name", "DeckFail");
        mockSuperLoadUser(spyService, attrs, "sub");

        when(oAuthAccountRepository.findByProviderAndProviderId("google", "google-deck-fail"))
                .thenReturn(Optional.empty());
        when(userRepository.findByEmail("deckfail@gmail.com")).thenReturn(Optional.empty());
        when(userRepository.existsByUsername(anyString())).thenReturn(false);
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            return User.builder().id(8L).username(u.getUsername()).email(u.getEmail())
                    .emailVerified(u.isEmailVerified()).build();
        });
        doThrow(new RuntimeException("No starter cards available"))
                .when(deckService).assignStarterDecksToUser(8L);

        // Should not throw despite deck assignment failure
        OAuth2User result = spyService.loadUser(googleRequest);

        assertThat(((CustomOAuth2User) result).getUser().getId()).isEqualTo(8L);
    }

    // --- helpers ---

    private OAuth2UserRequest buildRequest(String registrationId) {
        ClientRegistration registration = ClientRegistration
                .withRegistrationId(registrationId)
                .authorizationGrantType(AuthorizationGrantType.AUTHORIZATION_CODE)
                .clientId("client-id")
                .clientSecret("client-secret")
                .redirectUri("{baseUrl}/login/oauth2/code/{registrationId}")
                .authorizationUri("https://example.com/oauth/authorize")
                .tokenUri("https://example.com/oauth/token")
                .userInfoUri("https://example.com/oauth/userinfo")
                .userNameAttributeName("sub")
                .build();
        OAuth2AccessToken token = new OAuth2AccessToken(
                OAuth2AccessToken.TokenType.BEARER, "token", Instant.now(),
                Instant.now().plusSeconds(3600));
        return new OAuth2UserRequest(registration, token);
    }

    private void mockSuperLoadUser(OAuth2UserService spyService, Map<String, Object> attrs, String nameAttr) {
        DefaultOAuth2User oAuth2User = new DefaultOAuth2User(List.of(), attrs, nameAttr);
        doReturn(oAuth2User).when(spyService).fetchFromProvider(any(OAuth2UserRequest.class));
    }
}
