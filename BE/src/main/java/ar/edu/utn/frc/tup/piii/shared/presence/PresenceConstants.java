package ar.edu.utn.frc.tup.piii.shared.presence;

/**
 * Single source of truth for the reconnection window.
 *
 * <ul>
 *   <li>{@link #PRESENCE_TTL_SECONDS} — TTL applied to the {@code presence:{userId}}
 *       Redis key. Also used as the reconnection grace window before a disconnected
 *       player loses by CONCEDE.</li>
 * </ul>
 *
 * Per briefing §2.8 and §3.11: the same value must not be hardcoded in two places.
 */
public final class PresenceConstants {

    public static final int PRESENCE_TTL_SECONDS = 90;

    private PresenceConstants() {}
}
