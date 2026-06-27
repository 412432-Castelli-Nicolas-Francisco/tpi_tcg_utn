package ar.edu.utn.frc.tup.piii.shared.metrics;

import ar.edu.utn.frc.tup.piii.auth.repository.RefreshTokenRepository;
import ar.edu.utn.frc.tup.piii.shared.presence.PresenceConstants;
import ar.edu.utn.frc.tup.piii.shared.presence.PresenceService;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

@Component
public class CodemonMetrics {

    private final Counter usersRegistered;
    private final Set<String> activeWsSessions = ConcurrentHashMap.newKeySet();
    private final RefreshTokenRepository refreshTokenRepository;
    private final PresenceService presenceService;

    private final Counter coinsPurchased;
    private final Counter revenueArs;
    private final Counter boosterPacksBought;
    private final Counter boosterPacksOpened;

    private final Counter gamesStarted;
    private final Counter gamesFinished;
    private final Counter gamesCancelled;
    private final AtomicInteger gamesActive;
    private final Timer gameDuration;

    private final AtomicInteger queueSize;
    private final Counter matchesFound;
    private final Counter queueTimeouts;
    private final Timer matchmakingWaitTime;

    private final Counter chatMessagesSent;

    public CodemonMetrics(MeterRegistry registry, RefreshTokenRepository refreshTokenRepository,
                          PresenceService presenceService) {
        this.refreshTokenRepository = refreshTokenRepository;
        this.presenceService = presenceService;

        this.usersRegistered = Counter.builder("codemon.users.registered")
            .description("Total de usuarios registrados")
            .register(registry);

        Gauge.builder("codemon.users.online", presenceService,
                ps -> ps.countHeartbeatState(PresenceConstants.STATE_ACTIVE, PresenceConstants.STATE_IN_GAME))
            .description("Usuarios presentes ahora — app abierta y activos < 1 min, incluye a los que están en partida")
            .register(registry);

        Gauge.builder("codemon.users.away", presenceService,
                ps -> ps.countHeartbeatState(PresenceConstants.STATE_AWAY))
            .description("Usuarios con la app abierta pero inactivos ≥ 1 min y NO en partida")
            .register(registry);

        Gauge.builder("codemon.users.in_game", presenceService,
                ps -> ps.countHeartbeatState(PresenceConstants.STATE_IN_GAME))
            .description("Usuarios dentro de una partida ahora mismo — heartbeat in_game, deduplicado por usuario")
            .register(registry);

        Gauge.builder("codemon.ws.sessions", activeWsSessions, Set::size)
            .description("Conexiones WebSocket (STOMP) abiertas ahora mismo — métrica de infraestructura, NO usuarios")
            .register(registry);

        Gauge.builder("codemon.users.logged_in", this,
                m -> m.refreshTokenRepository.countDistinctActiveUsers(LocalDateTime.now()))
            .description("Usuarios con sesión activa (refresh token válido)")
            .register(registry);

        this.coinsPurchased = Counter.builder("codemon.coins.purchased")
            .description("Total de Codemones (coins) vendidos")
            .register(registry);

        this.revenueArs = Counter.builder("codemon.revenue.ars")
            .description("Total de pesos argentinos recibidos")
            .register(registry);

        this.boosterPacksBought = Counter.builder("codemon.booster.bought")
            .description("Total de sobres comprados")
            .register(registry);

        this.boosterPacksOpened = Counter.builder("codemon.booster.opened")
            .description("Total de sobres abiertos")
            .register(registry);

        this.gamesStarted = Counter.builder("codemon.games.started")
            .description("Partidas iniciadas")
            .register(registry);

        this.gamesFinished = Counter.builder("codemon.games.finished")
            .description("Partidas terminadas")
            .register(registry);

        this.gamesCancelled = Counter.builder("codemon.games.cancelled")
            .description("Partidas canceladas/abandonadas")
            .register(registry);

        this.gamesActive = new AtomicInteger(0);
        Gauge.builder("codemon.games.active", gamesActive, AtomicInteger::get)
            .description("Partidas en curso ahora mismo")
            .register(registry);

        this.gameDuration = Timer.builder("codemon.games.duration")
            .description("Duración de las partidas")
            .publishPercentiles(0.5, 0.90, 0.99)
            .register(registry);

        this.queueSize = new AtomicInteger(0);
        Gauge.builder("codemon.queue.size", queueSize, AtomicInteger::get)
            .description("Usuarios en cola de matchmaking ahora mismo")
            .register(registry);

        this.matchesFound = Counter.builder("codemon.matchmaking.found")
            .description("Matches encontrados en cola")
            .register(registry);

        this.queueTimeouts = Counter.builder("codemon.matchmaking.timeouts")
            .description("Usuarios que se fueron de la cola por timeout")
            .register(registry);

        this.matchmakingWaitTime = Timer.builder("codemon.matchmaking.wait_time")
            .description("Tiempo de espera hasta encontrar match")
            .publishPercentiles(0.5, 0.90)
            .register(registry);

        this.chatMessagesSent = Counter.builder("codemon.chat.messages")
            .description("Mensajes de chat enviados")
            .register(registry);
    }

    public void recordUserRegistered()           { usersRegistered.increment(); }

    public void recordUserConnected(String sessionId)    { activeWsSessions.add(sessionId); }
    public void recordUserDisconnected(String sessionId) { activeWsSessions.remove(sessionId); }

    public void recordCoinsPurchased(long coins) { coinsPurchased.increment(coins); }
    public void recordRevenueArs(double amount)  { revenueArs.increment(amount); }

    public void recordBoosterBought()            { boosterPacksBought.increment(); }
    public void recordBoosterOpened()            { boosterPacksOpened.increment(); }

    public void recordGameStarted(String type) {
        gamesStarted.increment();
        gamesActive.incrementAndGet();
    }

    public void recordGameFinished(Duration duration) {
        gamesFinished.increment();
        gamesActive.decrementAndGet();
        gameDuration.record(duration);
    }

    public void recordGameCancelled() {
        gamesCancelled.increment();
        gamesActive.decrementAndGet();
    }

    public void recordUserJoinedQueue()  { queueSize.incrementAndGet(); }
    public void recordUserLeftQueue()    { queueSize.decrementAndGet(); }

    public void recordMatchFound(Duration waitTime) {
        matchesFound.increment();
        queueSize.decrementAndGet();
        queueSize.decrementAndGet();
        matchmakingWaitTime.record(waitTime);
    }

    public void recordQueueTimeout() {
        queueTimeouts.increment();
        queueSize.decrementAndGet();
    }

    public void recordChatMessage()      { chatMessagesSent.increment(); }
}
