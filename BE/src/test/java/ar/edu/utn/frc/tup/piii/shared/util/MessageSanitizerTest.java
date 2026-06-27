package ar.edu.utn.frc.tup.piii.shared.util;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class MessageSanitizerTest {

    @Test
    void returns_normalized_valid_message() {
        assertThat(MessageSanitizer.sanitize("Hello world", 100)).isEqualTo("Hello world");
    }

    @Test
    void trims_leading_and_trailing_whitespace() {
        assertThat(MessageSanitizer.sanitize("  hi  ", 100)).isEqualTo("hi");
    }

    @Test
    void collapses_multiple_spaces_to_one() {
        assertThat(MessageSanitizer.sanitize("hello   world", 100)).isEqualTo("hello world");
    }

    @Test
    void throws_bad_request_when_message_is_null() {
        assertThatThrownBy(() -> MessageSanitizer.sanitize(null, 100))
            .isInstanceOf(ResponseStatusException.class)
            .extracting(e -> ((ResponseStatusException) e).getStatusCode())
            .isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void throws_bad_request_when_message_is_blank() {
        assertThatThrownBy(() -> MessageSanitizer.sanitize("   ", 100))
            .isInstanceOf(ResponseStatusException.class)
            .extracting(e -> ((ResponseStatusException) e).getStatusCode())
            .isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void throws_bad_request_when_message_exceeds_max_length() {
        String longMsg = "a".repeat(101);
        assertThatThrownBy(() -> MessageSanitizer.sanitize(longMsg, 100))
            .isInstanceOf(ResponseStatusException.class)
            .extracting(e -> ((ResponseStatusException) e).getStatusCode())
            .isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void accepts_message_exactly_at_max_length() {
        String msg = "a".repeat(100);
        assertThat(MessageSanitizer.sanitize(msg, 100)).isEqualTo(msg);
    }

    @Test
    void strips_control_characters() {
        // SOH (U+0001) is stripped; result has no space between hello and world
        String withControl = "helloworld";
        assertThat(MessageSanitizer.sanitize(withControl, 100)).isEqualTo("helloworld");
    }

    @Test
    void throws_bad_request_when_only_control_characters() {
        assertThatThrownBy(() -> MessageSanitizer.sanitize("", 100))
            .isInstanceOf(ResponseStatusException.class)
            .extracting(e -> ((ResponseStatusException) e).getStatusCode())
            .isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void normalizes_unicode_to_nfkc() {
        // Fullwidth 'A' (U+FF21) should normalize to regular 'A'
        String fullwidthA = "Ａ";
        assertThat(MessageSanitizer.sanitize(fullwidthA, 100)).isEqualTo("A");
    }

    @Test
    void error_message_includes_max_length() {
        String longMsg = "a".repeat(11);
        assertThatThrownBy(() -> MessageSanitizer.sanitize(longMsg, 10))
            .isInstanceOf(ResponseStatusException.class)
            .hasMessageContaining("10");
    }
}