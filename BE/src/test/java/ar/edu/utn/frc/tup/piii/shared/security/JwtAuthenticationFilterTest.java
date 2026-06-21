package ar.edu.utn.frc.tup.piii.shared.security;

import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.UserRepository;
import ar.edu.utn.frc.tup.piii.auth.service.JwtBlacklistService;
import ar.edu.utn.frc.tup.piii.auth.service.JwtTokenProvider;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.core.context.SecurityContextHolder;

import java.io.IOException;
import java.io.PrintWriter;
import java.io.StringWriter;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class JwtAuthenticationFilterTest {

    @Mock private JwtTokenProvider jwtTokenProvider;
    @Mock private JwtBlacklistService jwtBlacklistService;
    @Mock private UserRepository userRepository;
    @Mock private HttpServletRequest request;
    @Mock private HttpServletResponse response;
    @Mock private FilterChain filterChain;

    @InjectMocks
    private JwtAuthenticationFilter filter;

    @BeforeEach
    void setUp() {
        SecurityContextHolder.clearContext();
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    // ── No Authorization header ─────────────────────────────────────────

    @Test
    void doFilterInternal_continuesChain_whenNoAuthorizationHeader() throws ServletException, IOException {
        when(request.getHeader("Authorization")).thenReturn(null);

        filter.doFilterInternal(request, response, filterChain);

        verify(filterChain).doFilter(request, response);
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
    }

    @Test
    void doFilterInternal_continuesChain_whenAuthorizationHeaderDoesNotStartWithBearer() throws ServletException, IOException {
        when(request.getHeader("Authorization")).thenReturn("Basic abc123");

        filter.doFilterInternal(request, response, filterChain);

        verify(filterChain).doFilter(request, response);
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
    }

    // ── Invalid token ───────────────────────────────────────────────────

    @Test
    void doFilterInternal_continuesChain_whenTokenIsInvalid() throws ServletException, IOException {
        when(request.getHeader("Authorization")).thenReturn("Bearer invalid.token.here");
        when(jwtTokenProvider.validateToken("invalid.token.here")).thenReturn(false);

        filter.doFilterInternal(request, response, filterChain);

        verify(filterChain).doFilter(request, response);
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
    }

    // ── Blacklisted token (normal logout) ───────────────────────────────

    @Test
    void doFilterInternal_doesNotAuthenticate_whenTokenIsBlacklisted() throws ServletException, IOException {
        when(request.getHeader("Authorization")).thenReturn("Bearer valid.token");
        when(jwtTokenProvider.validateToken("valid.token")).thenReturn(true);
        when(jwtTokenProvider.extractJti("valid.token")).thenReturn("jti-123");
        when(jwtBlacklistService.isBlacklisted("jti-123")).thenReturn(true);
        when(jwtBlacklistService.getBlacklistReason("jti-123")).thenReturn("REVOKED");

        filter.doFilterInternal(request, response, filterChain);

        verify(filterChain).doFilter(request, response);
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
    }

    // ── Blacklisted token (displaced session) ───────────────────────────

    @Test
    void doFilterInternal_returns401WithDisplacedError_whenTokenIsDisplaced() throws ServletException, IOException {
        StringWriter sw = new StringWriter();
        PrintWriter pw = new PrintWriter(sw);

        when(request.getHeader("Authorization")).thenReturn("Bearer displaced.token");
        when(jwtTokenProvider.validateToken("displaced.token")).thenReturn(true);
        when(jwtTokenProvider.extractJti("displaced.token")).thenReturn("jti-displaced");
        when(jwtBlacklistService.isBlacklisted("jti-displaced")).thenReturn(true);
        when(jwtBlacklistService.getBlacklistReason("jti-displaced")).thenReturn("DISPLACED");
        when(response.getWriter()).thenReturn(pw);

        filter.doFilterInternal(request, response, filterChain);

        verify(response).setStatus(HttpServletResponse.SC_UNAUTHORIZED);
        verify(response).setContentType("application/json;charset=UTF-8");
        verify(filterChain, never()).doFilter(request, response);
        assertThat(sw.toString()).contains("SESSION_DISPLACED");
    }

    // ── Valid token, user found ──────────────────────────────────────────

    @Test
    void doFilterInternal_setsAuthentication_whenTokenIsValidAndUserExists() throws ServletException, IOException {
        User user = User.builder().id(42L).username("ash").email("ash@pokemon.com")
                .emailVerified(true).passwordHash("hashed").build();

        when(request.getHeader("Authorization")).thenReturn("Bearer good.token");
        when(jwtTokenProvider.validateToken("good.token")).thenReturn(true);
        when(jwtTokenProvider.extractJti("good.token")).thenReturn("jti-good");
        when(jwtBlacklistService.isBlacklisted("jti-good")).thenReturn(false);
        when(jwtTokenProvider.extractUserId("good.token")).thenReturn(42L);
        when(userRepository.findById(42L)).thenReturn(Optional.of(user));

        filter.doFilterInternal(request, response, filterChain);

        verify(filterChain).doFilter(request, response);
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNotNull();
        assertThat(SecurityContextHolder.getContext().getAuthentication().getPrincipal()).isEqualTo(user);
    }

    // ── Valid token, user not found ──────────────────────────────────────

    @Test
    void doFilterInternal_doesNotAuthenticate_whenUserNotFound() throws ServletException, IOException {
        when(request.getHeader("Authorization")).thenReturn("Bearer orphan.token");
        when(jwtTokenProvider.validateToken("orphan.token")).thenReturn(true);
        when(jwtTokenProvider.extractJti("orphan.token")).thenReturn("jti-orphan");
        when(jwtBlacklistService.isBlacklisted("jti-orphan")).thenReturn(false);
        when(jwtTokenProvider.extractUserId("orphan.token")).thenReturn(999L);
        when(userRepository.findById(999L)).thenReturn(Optional.empty());

        filter.doFilterInternal(request, response, filterChain);

        verify(filterChain).doFilter(request, response);
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
    }

    // ── Valid token, extractUserId throws ────────────────────────────────

    @Test
    void doFilterInternal_continuesChain_whenExtractUserIdThrows() throws ServletException, IOException {
        when(request.getHeader("Authorization")).thenReturn("Bearer broken.token");
        when(jwtTokenProvider.validateToken("broken.token")).thenReturn(true);
        when(jwtTokenProvider.extractJti("broken.token")).thenReturn("jti-broken");
        when(jwtBlacklistService.isBlacklisted("jti-broken")).thenReturn(false);
        when(jwtTokenProvider.extractUserId("broken.token")).thenThrow(new RuntimeException("parse error"));

        filter.doFilterInternal(request, response, filterChain);

        verify(filterChain).doFilter(request, response);
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
    }
}
