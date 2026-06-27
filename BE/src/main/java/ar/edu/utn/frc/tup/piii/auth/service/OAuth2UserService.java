package ar.edu.utn.frc.tup.piii.auth.service;

import ar.edu.utn.frc.tup.piii.auth.DefaultAvatars;
import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.entity.UserOAuthAccount;
import ar.edu.utn.frc.tup.piii.auth.repository.UserOAuthAccountRepository;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.decks.service.DeckService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.oauth2.client.userinfo.DefaultOAuth2UserService;
import org.springframework.security.oauth2.client.oidc.userinfo.OidcUserRequest;
import org.springframework.security.oauth2.client.oidc.userinfo.OidcUserService;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserRequest;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;
import java.util.Random;

@Slf4j
@Service
@RequiredArgsConstructor
public class OAuth2UserService extends DefaultOAuth2UserService {

    private static final String PROVIDER_GOOGLE = "google";
    private static final String PROVIDER_GITHUB = "github";

    private final UserRepository userRepository;
    private final UserOAuthAccountRepository oAuthAccountRepository;
    private final DeckService deckService;
    private final OidcUserService oidcUserService = new OidcUserService();

    public OAuth2User fetchFromProvider(OAuth2UserRequest request) {
        return super.loadUser(request);
    }

    @Override
    @Transactional
    public OAuth2User loadUser(OAuth2UserRequest request) throws OAuth2AuthenticationException {
        OAuth2User oAuth2User = fetchFromProvider(request);
        String provider = request.getClientRegistration().getRegistrationId();
        Map<String, Object> attributes = oAuth2User.getAttributes();
        User user = processProviderUser(provider, attributes);
        return new CustomOAuth2User(user, attributes, provider);
    }

    @Transactional
    public OidcUser loadOidcUser(OidcUserRequest request) throws OAuth2AuthenticationException {
        OidcUser oidcUser = oidcUserService.loadUser(request);
        String provider = request.getClientRegistration().getRegistrationId();
        User user = processProviderUser(provider, oidcUser.getAttributes());
        return new CustomOidcUser(user, oidcUser, provider);
    }

    private User processProviderUser(String provider, Map<String, Object> attributes) {
        String email = extractEmail(provider, attributes);
        String providerId = extractProviderId(provider, attributes);
        return findOrCreateUser(provider, providerId, email, attributes);
    }

    private String extractEmail(String provider, Map<String, Object> attributes) {
        Object emailAttr = attributes.get("email");
        if (emailAttr == null || emailAttr.toString().isBlank()) {
            if (PROVIDER_GITHUB.equals(provider)) {
                throw new OAuth2AuthenticationException(new OAuth2Error("email_not_found"),
                        "GitHub account has no public email. Please add a public email in your GitHub settings.");
            }
            throw new OAuth2AuthenticationException(new OAuth2Error("email_not_found"),
                    "Could not retrieve email from provider.");
        }
        return emailAttr.toString();
    }

    private String extractProviderId(String provider, Map<String, Object> attributes) {
        if (PROVIDER_GOOGLE.equals(provider)) {
            return attributes.get("sub").toString();
        }
        return attributes.get("id").toString();
    }

    private User findOrCreateUser(String provider, String providerId,
                                   String email, Map<String, Object> attributes) {
        return oAuthAccountRepository
                .findByProviderAndProviderId(provider, providerId)
                .map(account -> userRepository.findById(account.getUser().getId()).orElseThrow())
                .orElseGet(() -> linkOrCreateUser(provider, providerId, email, attributes));
    }

    private User linkOrCreateUser(String provider, String providerId,
                                   String email, Map<String, Object> attributes) {
        return userRepository.findByEmail(email)
                .map(existing -> linkAccount(existing, provider, providerId))
                .orElseGet(() -> createUser(provider, providerId, email, attributes));
    }

    private User linkAccount(User existing, String provider, String providerId) {
        UserOAuthAccount account = UserOAuthAccount.builder()
                .user(existing)
                .provider(provider)
                .providerId(providerId)
                .build();
        oAuthAccountRepository.save(account);
        log.info("Linked {} account to existing user id={}", provider, existing.getId());
        return existing;
    }

    private User createUser(String provider, String providerId,
                             String email, Map<String, Object> attributes) {
        String username = generateUniqueUsername(attributes, email);
        User user = userRepository.save(User.builder()
                .username(username)
                .email(email)
                .emailVerified(true)
                .avatarUrl(DefaultAvatars.random())
                .build());

        oAuthAccountRepository.save(UserOAuthAccount.builder()
                .user(user)
                .provider(provider)
                .providerId(providerId)
                .build());

        try {
            deckService.assignStarterDecksToUser(user.getId());
        } catch (Exception e) {
            log.warn("Could not assign starter decks to new OAuth user id={}: {}", user.getId(), e.getMessage());
        }

        log.info("Created new user id={} via {} OAuth", user.getId(), provider);
        return user;
    }

    private String generateUniqueUsername(Map<String, Object> attributes, String email) {
        Object nameAttr = attributes.get("name");
        String base = nameAttr != null ? nameAttr.toString() : email.split("@")[0];
        String sanitized = base.toLowerCase().replaceAll("[^a-z0-9_]", "");
        String candidate = sanitized.substring(0, Math.min(sanitized.length(), 18));
        if (candidate.length() < 3) {
            candidate = "user";
        }
        String original = candidate;
        Random random = new Random();
        while (userRepository.existsByUsername(candidate)) {
            String suffix = String.valueOf(1000 + random.nextInt(9000));
            String prefix = original.substring(0, Math.min(original.length(), 50 - suffix.length()));
            candidate = prefix + suffix;
        }
        return candidate;
    }
}
