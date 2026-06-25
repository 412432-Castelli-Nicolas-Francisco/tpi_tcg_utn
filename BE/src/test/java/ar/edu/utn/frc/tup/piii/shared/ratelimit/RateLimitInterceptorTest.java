package ar.edu.utn.frc.tup.piii.shared.ratelimit;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.io.PrintWriter;
import java.io.StringWriter;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RateLimitInterceptorTest {

    @Mock
    private RateLimitService rateLimitService;

    @Test
    void preHandle_returns_true_when_no_rule_matches() throws Exception {
        RateLimitInterceptor interceptor = new RateLimitInterceptor(rateLimitService);
        HttpServletRequest request = mock(HttpServletRequest.class);
        HttpServletResponse response = mock(HttpServletResponse.class);
        when(request.getRequestURI()).thenReturn("/api/some-other-path");

        boolean result = interceptor.preHandle(request, response, new Object());

        assertThat(result).isTrue();
        verify(rateLimitService, never()).isAllowed(anyString(), anyString(), anyInt(), anyInt());
    }

    @Test
    void preHandle_returns_true_when_rate_limit_allows_request() throws Exception {
        RateLimitInterceptor interceptor = new RateLimitInterceptor(rateLimitService);
        HttpServletRequest request = mock(HttpServletRequest.class);
        HttpServletResponse response = mock(HttpServletResponse.class);
        when(request.getRequestURI()).thenReturn("/api/auth/login");
        when(request.getHeader("X-Forwarded-For")).thenReturn("1.2.3.4");
        when(rateLimitService.isAllowed("login", "1.2.3.4", 10, 60)).thenReturn(true);

        boolean result = interceptor.preHandle(request, response, new Object());

        assertThat(result).isTrue();
    }

    @Test
    void preHandle_returns_false_when_rate_limit_exceeded() throws Exception {
        RateLimitInterceptor interceptor = new RateLimitInterceptor(rateLimitService);
        HttpServletRequest request = mock(HttpServletRequest.class);
        HttpServletResponse response = mock(HttpServletResponse.class);
        StringWriter sw = new StringWriter();
        PrintWriter pw = new PrintWriter(sw);
        when(request.getRequestURI()).thenReturn("/api/auth/login");
        when(request.getHeader("X-Forwarded-For")).thenReturn(null);
        when(request.getRemoteAddr()).thenReturn("5.6.7.8");
        when(rateLimitService.isAllowed("login", "5.6.7.8", 10, 60)).thenReturn(false);
        when(response.getWriter()).thenReturn(pw);

        boolean result = interceptor.preHandle(request, response, new Object());

        assertThat(result).isFalse();
        verify(response).setStatus(429);
    }

    @Test
    void preHandle_uses_x_forwarded_for_header_over_remote_addr() throws Exception {
        RateLimitInterceptor interceptor = new RateLimitInterceptor(rateLimitService);
        HttpServletRequest request = mock(HttpServletRequest.class);
        HttpServletResponse response = mock(HttpServletResponse.class);
        when(request.getRequestURI()).thenReturn("/api/auth/register");
        when(request.getHeader("X-Forwarded-For")).thenReturn("10.0.0.1, 10.0.0.2");
        when(rateLimitService.isAllowed("register", "10.0.0.1", 5, 60)).thenReturn(true);

        boolean result = interceptor.preHandle(request, response, new Object());

        assertThat(result).isTrue();
        verify(rateLimitService).isAllowed("register", "10.0.0.1", 5, 60);
    }

    @Test
    void preHandle_uses_remote_addr_when_x_forwarded_for_is_blank() throws Exception {
        RateLimitInterceptor interceptor = new RateLimitInterceptor(rateLimitService);
        HttpServletRequest request = mock(HttpServletRequest.class);
        HttpServletResponse response = mock(HttpServletResponse.class);
        when(request.getRequestURI()).thenReturn("/api/payments/create");
        when(request.getHeader("X-Forwarded-For")).thenReturn("   ");
        when(request.getRemoteAddr()).thenReturn("9.8.7.6");
        when(rateLimitService.isAllowed("create", "9.8.7.6", 3, 60)).thenReturn(true);

        boolean result = interceptor.preHandle(request, response, new Object());

        assertThat(result).isTrue();
    }
}
