package ar.edu.utn.frc.tup.piii.shared.util;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.text.Normalizer;

public final class MessageSanitizer {

    private MessageSanitizer() {
    }

    public static String sanitize(String rawMessage, int maxLength) {
        if (rawMessage == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Message is required");
        }
        String normalized = Normalizer.normalize(rawMessage, Normalizer.Form.NFKC)
            .replaceAll("[\\p{Cc}&&[^\\r\\n\\t]]", "")
            .replaceAll("\\s+", " ")
            .trim();
        if (normalized.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Message is required");
        }
        if (normalized.length() > maxLength) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "Message cannot exceed " + maxLength + " characters");
        }
        return normalized;
    }
}
