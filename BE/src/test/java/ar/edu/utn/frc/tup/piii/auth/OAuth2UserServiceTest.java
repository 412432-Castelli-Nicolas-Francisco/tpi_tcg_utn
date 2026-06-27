package ar.edu.utn.frc.tup.piii.auth;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.entity.UserOAuthAccount;
import ar.edu.utn.frc.tup.piii.auth.repository.UserOAuthAccountRepository;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.auth.service.CustomOAuth2User;
import ar.edu.utn.frc.tup.piii.auth.service.OAuth2UserService;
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
import org.springframework.security.oauth2.core.user.OAuth2User;

import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.spy;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OAuth2UserServiceTest {

    @Mock
    private UserRepository userRepository;
    @Mock
    private UserOAuthAccountRepository oAuthAccountRepository;
    @Mock
    private DeckService deckService;

    @InjectMocks
    private OAuth2UserService oAuth2UserService;

    private OAuth2UserRequest googleRequest;
    private OAuth2UserRequest githubRequest;

    @BeforeEach
    void setUp() {
        googleRequest = buildRequest("google");
        githubRequest = buildRequest("github");
    }

    @Test
    void loadUser_returningGoogleUser_returnsExistingUserWithoutCreating() {
        // Given
        User existingUser = buildUser(1L, "ash", "ash@gmail.com");
        UserOAuthAccount account = UserOAuthAccount.builder()
                .user(existingUser).provider("google").providerId("google-sub-123").build();

        OAuth2UserService spyService = spy(oAuth2UserService);
        mockSuperLoadUser(spyService, googleAttributes("google-sub-123", "ash@gmail.com", "Ash Ketchum"));
        when(oAuthAccountRepository.findByProviderAndProviderId("google", "google-sub-123"))
                .thenReturn(Optional.of(account));
        when(userRepository.findById(1L)).thenReturn(Optional.of(existingUser));

        // When
        OAuth2User result = spyService.loadUser(googleRequest);

        // Then
        assertThat(((CustomOAuth2User) result).getUser().getId()).isEqualTo(1L);
        verify(userRepository, never()).save(any());
        verify(deckService, never()).assignStarterDecksToUser(any());
    }

    @Test
    void loadUser_existingEmailDifferentProvider_linksAccountWithoutDuplicating() {
        // Given
        User existingUser = buildUser(2L, "misty", "misty@gmail.com");

        OAuth2UserService spyService = spy(oAuth2UserService);
        mockSuperLoadUser(spyService, googleAttributes("google-sub-456", "misty@gmail.com", "Misty"));
        when(oAuthAccountRepository.findByProviderAndProviderId("google", "google-sub-456"))
                .thenReturn(Optional.empty());
        when(userRepository.findByEmail("misty@gmail.com")).thenReturn(Optional.of(existingUser));

        // When
        OAuth2User result = spyService.loadUser(googleRequest);

        // Then
        assertThat(((CustomOAuth2User) result).getUser().getId()).isEqualTo(2L);
        verify(oAuthAccountRepository).save(any(UserOAuthAccount.class));
        verify(userRepository, never()).save(any(User.class));
        verify(deckService, never()).assignStarterDecksToUser(any());
    }

    @Test
    void loadUser_newGoogleUser_createsUserWithEmailVerifiedAndNullPassword() {
        // Given
        OAuth2UserService spyService = spy(oAuth2UserService);
        mockSuperLoadUser(spyService, googleAttributes("google-sub-789", "brock@gmail.com", "Brock"));
        when(oAuthAccountRepository.findByProviderAndProviderId("google", "google-sub-789"))
                .thenReturn(Optional.empty());
        when(userRepository.findByEmail("brock@gmail.com")).thenReturn(Optional.empty());
        when(userRepository.existsByUsername(anyString())).thenReturn(false);
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u = User.builder().id(3L).username(u.getUsername()).email(u.getEmail())
                    .emailVerified(u.isEmailVerified()).build();
            return u;
        });

        // When
        OAuth2User result = spyService.loadUser(googleRequest);

        // Then
        User created = ((CustomOAuth2User) result).getUser();
        assertThat(created.isEmailVerified()).isTrue();
        assertThat(created.getPasswordHash()).isNull();
        verify(deckService).assignStarterDecksToUser(3L);
    }

    @Test
    void loadUser_githubWithoutPublicEmail_throwsOAuth2AuthenticationException() {
        // Given
        OAuth2UserService spyService = spy(oAuth2UserService);
        Map<String, Object> attrs = new HashMap<>();
        attrs.put("id", 999);
        attrs.put("login", "trainer99");
        attrs.put("email", null);
        mockSuperLoadUser(spyService, attrs);

        // When / Then
        assertThatThrownBy(() -> spyService.loadUser(githubRequest))
                .isInstanceOf(OAuth2AuthenticationException.class)
                .hasMessageContaining("public email");
    }

    // --- helpers ---

    private Map<String, Object> googleAttributes(String sub, String email, String name) {
        Map<String, Object> attrs = new HashMap<>();
        attrs.put("sub", sub);
        attrs.put("email", email);
        attrs.put("name", name);
        return attrs;
    }

    private User buildUser(Long id, String username, String email) {
        return User.builder().id(id).username(username).email(email)
                .emailVerified(true).build();
    }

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

    private void mockSuperLoadUser(OAuth2UserService spyService, Map<String, Object> attrs) {
        org.springframework.security.oauth2.core.user.DefaultOAuth2User oAuth2User =
                new org.springframework.security.oauth2.core.user.DefaultOAuth2User(
                        java.util.List.of(), attrs,
                        attrs.containsKey("sub") ? "sub" : "id");
        org.mockito.Mockito.doReturn(oAuth2User)
                .when(spyService)
                .fetchFromProvider(any(OAuth2UserRequest.class));
    }
}
