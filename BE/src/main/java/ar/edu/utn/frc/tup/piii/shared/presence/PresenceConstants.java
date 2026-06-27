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

    /** Valor de la clave de presencia para un usuario activo (actividad reciente). */
    public static final String STATE_ACTIVE = "active";

    /** Valor de la clave de presencia para un usuario ausente (app abierta pero inactivo). */
    public static final String STATE_AWAY = "away";

    /** Estado de heartbeat para un usuario que está dentro de una partida (no cuenta como online). */
    public static final String STATE_IN_GAME = "in_game";

    private PresenceConstants() {}
}
