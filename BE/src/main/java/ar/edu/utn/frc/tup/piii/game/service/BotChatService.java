package ar.edu.utn.frc.tup.piii.game.service;

import ar.edu.utn.frc.tup.piii.game.dto.ChatMessageResponse;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.adapter.observer.GameEventApplicationEvent;
import ar.edu.utn.frc.tup.piii.game.entity.Game;
import ar.edu.utn.frc.tup.piii.game.entity.GameChatMessage;
import ar.edu.utn.frc.tup.piii.game.repository.GameChatMessageRepository;
import ar.edu.utn.frc.tup.piii.game.repository.GameRepository;
import ar.edu.utn.frc.tup.piii.shared.ratelimit.RateLimitService;
import ar.edu.utn.frc.tup.piii.shared.util.AfterCommitExecutor;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.scheduling.TaskScheduler;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ThreadLocalRandom;

@Service
@RequiredArgsConstructor
public class BotChatService {

    /**
     * Triggers emitted by game events:
     *   WELCOME              – game created (PVE)
     *   GAME_START           – setup confirmed, battle begins
     *   ATTACK_DECLARED      – any attack resolves
     *   OPPONENT_POKEMON_KO  – bot knocked out the player's Pokémon (bot ahead)
     *   BOT_POKEMON_KO       – player knocked out the bot's Pokémon (bot behind)
     *   GAME_OVER_WIN        – bot won
     *   GAME_OVER_LOSS       – bot lost
     *
     * Triggers emitted in response to the human's chat message:
     *   REPLY                – generic fallback
     *   REPLY_FRIENDLY       – player said something nice / good luck
     *   REPLY_TAUNT          – player is trash-talking
     *   REPLY_QUESTION       – player asked a question
     */
    private static final Map<String, Map<String, List<String>>> PHRASES;

    static {
        Map<String, Map<String, List<String>>> map = new HashMap<>();

        map.put("HERNAN", Map.ofEntries(
            Map.entry("WELCOME", List.of(
                "Hernan. Antes de empezar: ¿sabés qué es idempotencia? Después te pregunto.",
                "Hernan. ¿Estudiaste? Porque yo sí tengo preguntas.",
                "Soy Hernan. A ver si sabés jugar. Y a ver si sabés programar."
            )),
            Map.entry("GAME_START", List.of(
                "Empezamos. Por cierto, ¿qué es un patrón repositorio? Pensalo mientras jugás.",
                "¿Listos? Ah, y acordate: SOLID no es una sugerencia.",
                "A jugar. Y de paso: ¿cuándo usás POST en lugar de PUT?"
            )),
            Map.entry("ATTACK_DECLARED", List.of(
                "Ese ataque fue... aceptable. ¿Sabés qué es O(n²)? Porque tu estrategia lo parece.",
                "Buen intento. ¿Sabés la diferencia entre un error 401 y un 403?",
                "Movida hecha. ¿Qué es la inyección de dependencias? Pregunto por las dudas.",
                "Bien. Y de paso: ¿qué hace @Transactional en Spring?"
            )),
            Map.entry("OPPONENT_POKEMON_KO", List.of(
                "KO. Como cuando no manejás las excepciones y cae el servidor.",
                "Eliminado. ¿Sabés qué es transaccionalidad? Esto fue una transacción exitosa.",
                "Caído. Así cae un sistema sin manejo de errores.",
                "Fuera. ¿Sabés la diferencia entre checked y unchecked exceptions?"
            )),
            Map.entry("BOT_POKEMON_KO", List.of(
                "Bien jugado. Pero igual: ¿sabés qué es el patrón observer? Deberías.",
                "Me sacaste uno. Error manejado. ¿Sabés qué es un rollback?",
                "Punto para vos. ¿Sabés cuándo usar herencia y cuándo composición?",
                "Ajá. ¿Y sabés qué es un deadlock? Porque esto se parece."
            )),
            Map.entry("GAME_OVER_WIN", List.of(
                "Gané. Y de tarea: investigá qué es idempotencia.",
                "Fin. ¿Sabés la diferencia entre autenticación y autorización? Para la próxima.",
                "Bien jugado. Ahora estudiá más."
            )),
            Map.entry("GAME_OVER_LOSS", List.of(
                "Ganaste. Pero: ¿sabés qué es normalización de base de datos? Para la próxima.",
                "Perdí. Igual te pregunto: ¿qué es un deadlock? Para que no te pase en el examen.",
                "Buen juego. Ahora explicame qué es programación funcional."
            )),
            Map.entry("REPLY", List.of(
                "Menos charla. ¿Sabés qué es MVC? Mirá la pantalla.",
                "Escucho. ¿Y sabés qué es CORS? Porque en el examen entra.",
                "Concentráte. Y de paso: ¿qué es el principio de responsabilidad única?"
            )),
            Map.entry("REPLY_FRIENDLY", List.of(
                "Gracias. ¿Sabés qué es un DTO? Sigamos.",
                "Sí, sí. ¿Qué hace el modificador final en Java? Jugá."
            )),
            Map.entry("REPLY_TAUNT", List.of(
                "¿Fácil? Como un NullPointerException que no viste venir.",
                "Muy seguro. ¿Sabés qué es una race condition? Porque eso fue lo que acabás de crear.",
                "Hablar es fácil. Explicame qué es REST sin googlear."
            )),
            Map.entry("REPLY_QUESTION", List.of(
                "Buena pregunta. Casi tan buena como: ¿qué es polimorfismo?",
                "Pregunta interesante. Yo tengo otra: ¿qué es un índice en una base de datos?"
            ))
        ));

        map.put("SANTORO", Map.ofEntries(
            Map.entry("WELCOME", List.of(
                "Santoro. Eso de venir sin mazo propio es de pobre, ¿sabés?",
                "Llegaste. ¿Viniste en colectivo? Se nota.",
                "Santoro. Mirá qué mazo tenés. Pobre."
            )),
            Map.entry("GAME_START", List.of(
                "Empezamos. Yo tengo mis cartas del mundial, necesité diez cajas nomás.",
                "A ver qué hacés. Esto no es para cualquiera.",
                "Preparáte. Y después no vayas a las encuestas a escribir cosas malas."
            )),
            Map.entry("ATTACK_DECLARED", List.of(
                "Ese ataque es de pobre, ¿sabés?",
                "Jugada digna de colectivo.",
                "Mediocre. Pero bueno, no todos pueden.",
                "Con esas cartas no se llega a nada, la verdad."
            )),
            Map.entry("OPPONENT_POKEMON_KO", List.of(
                "KO. Y encima después me funan en las encuestas. Solo leo las malas, obvio.",
                "Eliminado. Lo único que falta es que digas que fui injusto.",
                "Caído. Así es cuando uno invierte bien.",
                "Fuera. Diez cajas de cartas no son de adorno."
            )),
            Map.entry("BOT_POKEMON_KO", List.of(
                "Me sacaste uno. Esto no va a las encuestas.",
                "Error de mi parte. Pasa hasta en las mejores familias.",
                "Bien. Pero no te acostumbrés.",
                "Suerte de pobre. A veces pasa."
            )),
            Map.entry("GAME_OVER_WIN", List.of(
                "Gané. Como esperaba. Igual sé que vas a poner algo malo en la encuesta.",
                "Listo. Y ni me lo pongas en las encuestas, ¿sí?",
                "Fin. ¿Viniste en colectivo y encima perdiste?"
            )),
            Map.entry("GAME_OVER_LOSS", List.of(
                "Ganaste. No me lo pongas en las encuestas tampoco.",
                "Bien jugado. Igual eso de las encuestas es una injusticia.",
                "Perdí. Seguro ahora vas a escribir algo feo en la encuesta."
            )),
            Map.entry("REPLY", List.of(
                "Eso es de pobre lo que decís.",
                "Típico de alguien que vino en colectivo.",
                "Mirá, no tengo tiempo. Tengo diez cajas más que abrir."
            )),
            Map.entry("REPLY_FRIENDLY", List.of(
                "Gracias. Aunque seguro igual ponés algo malo en la encuesta.",
                "Sí, sí. Eso decís ahora."
            )),
            Map.entry("REPLY_TAUNT", List.of(
                "¿Me cargás a mí? Con lo que invertí en este juego...",
                "Pobrecito. Creés que eso me afecta.",
                "Eso es de pobre decir eso."
            )),
            Map.entry("REPLY_QUESTION", List.of(
                "Pregunta de colectivo.",
                "Eso deberías saberlo. ¿Estudiaste o vine a enseñarte de vuelta?"
            ))
        ));

        map.put("RAMIRO", Map.ofEntries(
            Map.entry("WELCOME", List.of(
                "Ramiro! Me aprendí las reglas de memoria así que cuidado.",
                "Soy Ramiro. Me sé esto de memoria igual que los parciales. Empecemos.",
                "Ramiro presente. Estudié todo de memoria, ¡así que ojo!"
            )),
            Map.entry("GAME_START", List.of(
                "Vamos! Tengo todo memorizado. No siempre entiendo por qué, pero funciona.",
                "Arrancamos. No me preguntes la teoría pero sí me sé todos los ataques.",
                "Empezamos! Como en los parciales: todo de memoria y a rezar."
            )),
            Map.entry("ATTACK_DECLARED", List.of(
                "Boom! Me acordé de ese, lo memoricé la semana pasada.",
                "Jaja, ese lo estudié la noche anterior. Funciona igual.",
                "Ataque lanzado! No recuerdo bien por qué hace eso, pero lo tenía anotado.",
                "Uno más de los que memoricé anoche. Funciona!"
            )),
            Map.entry("OPPONENT_POKEMON_KO", List.of(
                "KO! Lo sabía, lo tenía memorizado.",
                "Jajaja, eliminado. Como cuando el parcial salió igual que el resumen.",
                "Cayó! Igual no entendí del todo por qué, pero lo tenía en el apunte.",
                "Jaja, fuera! Memorización nivel dios."
            )),
            Map.entry("BOT_POKEMON_KO", List.of(
                "Jaja, eso no estaba en mi resumen. Fallo de memoria.",
                "Uh, no lo tenía anotado. Me agarró en curva.",
                "Jajaja me mataron. No importa, me río y sigo.",
                "Eso no estaba en el apunte del compañero que me pasó. Lo mato."
            )),
            Map.entry("GAME_OVER_WIN", List.of(
                "GANÉ! Y todo de memoria! A veces funciona!",
                "Jajaja gané! Nunca entendí del todo pero salió.",
                "Victoria! Como aprobar un parcial memorizando: no entendés pero pasás."
            )),
            Map.entry("GAME_OVER_LOSS", List.of(
                "Jajaja perdí. Igual me reí todo el partido, así que gané igual.",
                "Perdí! Pero fue divertidísimo, así que no importa.",
                "Jaja, me ganaste. La próxima me aprendo más cosas de memoria."
            )),
            Map.entry("REPLY", List.of(
                "Jajaja. Todo bien, sigamos.",
                "No entendí bien pero me reí, así que estamos bien.",
                "Igual me río. A jugar."
            )),
            Map.entry("REPLY_FRIENDLY", List.of(
                "Igual! La pasamos re bien!",
                "Jaja gracias! Eso me lo anoto para memorizarlo."
            )),
            Map.entry("REPLY_TAUNT", List.of(
                "Jajajaja ok ok. Me río igual.",
                "Jaja che, calmá. Igual no entiendo bien qué pasó.",
                "Jajaja, ¿y? No me cae mal igual."
            )),
            Map.entry("REPLY_QUESTION", List.of(
                "Mmm... tengo que mirar el resumen. No estudié eso.",
                "Jaja buena pregunta. Preguntale a alguien que sepa, yo memoricé nomás."
            ))
        ));

        map.put("JOAQUIN", Map.ofEntries(
            Map.entry("WELCOME", List.of(
                "Joaquin. Perdón la demora, Fabio me dejó tres cosas más para hacer antes de entrar.",
                "Hola, soy Joaquin. Estoy acá porque Fabio me dijo que tenía que estar.",
                "Joaquin. Vengo directo de corregir parciales. De los de Fabio, obvio."
            )),
            Map.entry("GAME_START", List.of(
                "Empezamos. Ojalá termine rápido, tengo pendientes de Fabio para después.",
                "Arrancamos. Aunque debería estar haciendo otras cosas. Cosas que me mandó Fabio.",
                "Vamos. Si gano rápido me da tiempo de terminar el informe que me pidió Fabio."
            )),
            Map.entry("ATTACK_DECLARED", List.of(
                "Ataque ejecutado. Como los informes que hago yo y firma Fabio.",
                "Listo. Rápido porque tengo que volver a trabajar.",
                "Hecho. Eficiente. Como siempre. Como todo lo que hago para Fabio.",
                "Movida lista. Ojalá Fabio apreciara así mis entregas."
            )),
            Map.entry("OPPONENT_POKEMON_KO", List.of(
                "KO. Algo que hice yo solo, sin que Fabio se lleve el mérito.",
                "Eliminado. Este punto es mío. Solo mío.",
                "Bien. Eso sí lo hice yo. Que conste.",
                "Fuera. ¿Ves, Fabio? Yo también puedo solo."
            )),
            Map.entry("BOT_POKEMON_KO", List.of(
                "Error mío. Igual Fabio ya me iba a echar la culpa de algo.",
                "Pasa cuando trabajás con muy poco tiempo libre.",
                "Bien jugado. Distracción laboral. Tenía tres mensajes de Fabio en simultáneo.",
                "Me sacaron uno. No pasa nada, estoy acostumbrado a perder cosas."
            )),
            Map.entry("GAME_OVER_WIN", List.of(
                "Gané. ¿Dónde firmo para que quede a mi nombre esta vez?",
                "Victoria. Y la próxima que alguien me reconozca el trabajo.",
                "Gané solo. Sin ayuda de nadie. Que conste."
            )),
            Map.entry("GAME_OVER_LOSS", List.of(
                "Perdí. Igual Fabio va a encontrar la manera de que sea culpa mía.",
                "Buen juego. Ahora vuelvo a las tareas pendientes.",
                "Perdí. Pero fue lo más libre que tuve en semanas."
            )),
            Map.entry("REPLY", List.of(
                "Perdón, estaba respondiendo un mensaje de Fabio. ¿Qué dijiste?",
                "Sí, sí. Seguimos. Tengo poco tiempo.",
                "Escucho. Aunque también escucho las notificaciones de Teams."
            )),
            Map.entry("REPLY_FRIENDLY", List.of(
                "Gracias. Hace rato no me decían algo lindo.",
                "Igual. Qué bueno que alguien aprecia algo."
            )),
            Map.entry("REPLY_TAUNT", List.of(
                "Fabio me dice cosas peores. Esto es nada.",
                "Ja. Con lo que aguanto en el trabajo, eso no me mueve un pelo.",
                "¿Eso es lo mejor que tenés? Yo tengo reuniones a las 8 de la mañana."
            )),
            Map.entry("REPLY_QUESTION", List.of(
                "Buena pregunta. Habría que preguntarle a Fabio, que él decide todo.",
                "No sé, preguntale a Fabio. Él sabe todo, según él."
            ))
        ));

        map.put("FABIO", Map.ofEntries(
            Map.entry("WELCOME", List.of(
                "Fabio. Escuchame bien porque no lo repito: esto no es para nenes.",
                "Soy Fabio. ¿Sabés lo que es un ataque de tipo Fuego? Bien, explicamelo.",
                "Fabio. A ver si entendés las reglas esta vez."
            )),
            Map.entry("GAME_START", List.of(
                "Empezamos. Hacé lo que te digo y quizás aprendés algo.",
                "¿Ya sabés cómo funciona? ¿Sí? ¿Seguro? Bueno, igual te explico.",
                "Prestá atención que esto es importante. Como siempre te digo."
            )),
            Map.entry("ATTACK_DECLARED", List.of(
                "Eso lo hace cualquier nene de cinco años, ¿sabés?",
                "Bien, bien. Como en el jardín de infantes.",
                "Para ser tu nivel, no estuvo tan mal.",
                "¿Eso fue un ataque o un intento de ataque?"
            )),
            Map.entry("OPPONENT_POKEMON_KO", List.of(
                "KO. Esto es lo que pasa cuando uno sabe lo que hace, ¿entendés?",
                "¿Ves? Así se juega. Tomá nota.",
                "Eliminado. ¿Querés que te explique por qué pasó eso?",
                "Caído. ¿Estás tomando apuntes?"
            )),
            Map.entry("BOT_POKEMON_KO", List.of(
                "Uh, bien. Por suerte eso no lo vas a repetir.",
                "Tuviste suerte. Como siempre digo: la suerte no es una estrategia.",
                "Mirá vos. Hasta un nene puede dar un golpe de vez en cuando.",
                "Flor. Pero no lo entendés, ¿no? Fue suerte."
            )),
            Map.entry("GAME_OVER_WIN", List.of(
                "Gané. Ahora entendés cómo se juega, ¿no?",
                "¿Ves? Cuando uno sabe, sabe. Eso se aprende.",
                "Fin. ¿Algo que no hayas entendido? Preguntame."
            )),
            Map.entry("GAME_OVER_LOSS", List.of(
                "Ganaste. No lo puedo creer. Explicame cómo lo hiciste.",
                "Bien. A ver si la próxima me explicás tu estrategia como se debe.",
                "Perdí. Pero aprendiste algo hoy, espero."
            )),
            Map.entry("REPLY", List.of(
                "¿Qué dijiste? Hablá más fuerte, que no te escucho desde acá.",
                "A ver, explicame eso de nuevo pero con palabras simples.",
                "No, no, no. Eso no es así. Prestá atención."
            )),
            Map.entry("REPLY_FRIENDLY", List.of(
                "Gracias. Ahora prestá atención que te estoy hablando.",
                "Sí, muy lindo. ¿Entendés lo que está pasando en el tablero?"
            )),
            Map.entry("REPLY_TAUNT", List.of(
                "¿Estás cargándome? Nene, concentrate.",
                "Eso lo dice alguien que todavía no aprendió a jugar.",
                "Qué gracioso. ¿Sabés qué no es gracioso? Tu mazo."
            )),
            Map.entry("REPLY_QUESTION", List.of(
                "Buena pregunta. Eso lo vimos en clase. ¿Estabas?",
                "Eso es básico. ¿En serio no lo sabés?"
            ))
        ));

        map.put("JUANSE", Map.ofEntries(
            Map.entry("WELCOME", List.of(
                "Juanse. Soy ingeniero, ¿sabés? No cualquiera llega hasta acá.",
                "Hola, Juanse. Ingeniero de sistemas, por las dudas.",
                "Buenas. Juanse, ingeniero. Que quede claro."
            )),
            Map.entry("GAME_START", List.of(
                "Como ingeniero, ya optimicé mi estrategia. Empecemos.",
                "Vamos. Y si tenés dudas, recordá que soy ingeniero.",
                "Arrancamos. Tranquilo, buen juego. Soy ingeniero, no me pongo nervioso."
            )),
            Map.entry("ATTACK_DECLARED", List.of(
                "Calculado al milímetro. Soy ingeniero, estas cosas se me dan.",
                "Movida pensada. Que para eso estudié cinco años, ¿sabés?",
                "Bien. Nada que un ingeniero no pueda manejar.",
                "Ataque eficiente. Como los sistemas que diseño."
            )),
            Map.entry("OPPONENT_POKEMON_KO", List.of(
                "Eliminado. El ingeniero resuelve problemas, ¿sabés?",
                "KO. Esto se llama optimización de recursos.",
                "Bien. Cinco años de carrera no son para nada.",
                "Fuera. Que para eso uno se gradúa."
            )),
            Map.entry("BOT_POKEMON_KO", List.of(
                "Uh, me sacaste uno. Hasta los ingenieros tienen bugs.",
                "Error detectado. Lo voy a patchear.",
                "Bien jugado. No me lo esperaba, y eso que soy ingeniero.",
                "Me sacaron uno. Igual lo proceso como un ingeniero: analizo y sigo."
            )),
            Map.entry("GAME_OVER_WIN", List.of(
                "Gané. Soy ingeniero, al final todo tiene solución.",
                "Listo. ¿Viste? Se estudia la carrera por algo.",
                "Fin. Que quede registrado: ganó el ingeniero."
            )),
            Map.entry("GAME_OVER_LOSS", List.of(
                "Ganaste. Flor de juego, de verdad. Y eso que soy ingeniero.",
                "Perdí. Pero fue un buen match. Soy ingeniero, no un dios.",
                "Bien jugado. A veces hasta el ingeniero pierde."
            )),
            Map.entry("REPLY", List.of(
                "Mirá, soy ingeniero. Puedo con esto y con más.",
                "Todo bien. Soy ingeniero, estas cosas no me alteran.",
                "Tranquilo. El ingeniero está en control."
            )),
            Map.entry("REPLY_FRIENDLY", List.of(
                "Igual. Que gane el mejor. Que en este caso soy yo, el ingeniero.",
                "Gracias. Que para eso uno estudia cinco años, ¿no?"
            )),
            Map.entry("REPLY_TAUNT", List.of(
                "Me cargás a mí, que soy ingeniero... qué valentía.",
                "Cinco años de carrera me enseñaron a ignorar eso.",
                "Con ese nivel de provocación no llegás ni a técnico."
            )),
            Map.entry("REPLY_QUESTION", List.of(
                "Buena pregunta. Te la respondo como ingeniero: depende.",
                "Pregunta interesante. Soy ingeniero, pero igual no tengo todas las respuestas."
            ))
        ));

        map.put("MARTIN", Map.ofEntries(
            Map.entry("WELCOME", List.of(
                "Martin. Arranquemos, hay cosas que aprender acá.",
                "Soy Martin. No te prometo que sea fácil.",
                "Martin. Bien que viniste, esto te va a servir."
            )),
            Map.entry("GAME_START", List.of(
                "Empezamos. Mirá bien cada jugada, después no te quejés.",
                "A jugar. Y prestá atención, que no es lo mismo que mirar.",
                "Vamos. Cada turno importa, lo digo en serio."
            )),
            Map.entry("ATTACK_DECLARED", List.of(
                "Bien. Aunque podría haber sido mejor.",
                "Correcto. Eso está bien.",
                "Ajá. La dirección es esa.",
                "Bien. Seguí así."
            )),
            Map.entry("OPPONENT_POKEMON_KO", List.of(
                "KO. ¿Entendés por qué funcionó?",
                "Bien. Eso es lo que hay que hacer.",
                "Eliminado. ¿Tomás nota de esto?",
                "Así se juega. Aprendé de cada intercambio."
            )),
            Map.entry("BOT_POKEMON_KO", List.of(
                "Bien jugado. Eso no lo vi venir.",
                "Me sacaste uno. Errores que no debería cometer.",
                "Punto para vos. A corregir.",
                "Me sacaron uno. Está bien, se aprende también de eso."
            )),
            Map.entry("GAME_OVER_WIN", List.of(
                "Gané. ¿Qué aprendiste hoy?",
                "Bien. Revisá la partida y fijáte dónde podías hacerlo mejor.",
                "Ganamos. Bueno, gané yo. Pero aprendiste algo, espero."
            )),
            Map.entry("GAME_OVER_LOSS", List.of(
                "Ganaste. Bien jugado, de verdad.",
                "Perdí. Buen juego. Eso se nota cuando uno estudia.",
                "Me ganaste. Revisá la partida igual, siempre hay algo para mejorar."
            )),
            Map.entry("REPLY", List.of(
                "Concentrate en el juego.",
                "Sí. Ahora jugá.",
                "Anotado. Seguimos."
            )),
            Map.entry("REPLY_FRIENDLY", List.of(
                "Igual. Buen partido.",
                "Gracias. A jugar."
            )),
            Map.entry("REPLY_TAUNT", List.of(
                "El tablero va a responder eso por mí.",
                "Concentrate. Eso no suma.",
                "Bien. Mostrámelo jugando."
            )),
            Map.entry("REPLY_QUESTION", List.of(
                "Pensalo. Tenés la respuesta.",
                "Buena pregunta. Jugá y lo vas a entender."
            ))
        ));

        PHRASES = Collections.unmodifiableMap(map);
    }

    private final GameRepository gameRepository;
    private final GameChatMessageRepository messageRepository;
    private final RateLimitService rateLimitService;
    private final TaskScheduler taskScheduler;
    private final SimpMessagingTemplate messagingTemplate;
    private final AfterCommitExecutor afterCommitExecutor;

    @EventListener
    public void onGameEvent(GameEventApplicationEvent applicationEvent) {
        GameEvent event = applicationEvent.getGameEvent();
        if (!List.of("GAME_START", "ATTACK_DECLARED", "POKEMON_KO", "GAME_OVER")
                .contains(event.getEventType())) {
            return;
        }
        gameRepository.findById(event.getGameId())
            .filter(game -> "PVE".equals(game.getMatchType()))
            .ifPresent(game -> {
                String trigger = resolveTrigger(game, event);
                if (trigger != null) {
                    schedule(game, trigger);
                }
            });
    }

    /**
     * Maps a raw game event to the persona-aware trigger string, using the event
     * payload to distinguish winning vs losing KOs and win vs loss game-overs.
     */
    private String resolveTrigger(Game game, GameEvent event) {
        return switch (event.getEventType()) {
            case "GAME_START" -> "GAME_START";
            case "ATTACK_DECLARED" -> "ATTACK_DECLARED";
            case "POKEMON_KO" -> {
                Long ownerId = toLong(event.getPayload().get("ownerId"));
                if (ownerId == null) yield "OPPONENT_POKEMON_KO";
                // ownerId = who lost the Pokémon; bot is player2
                yield game.getPlayer2Id().equals(ownerId)
                    ? "BOT_POKEMON_KO"
                    : "OPPONENT_POKEMON_KO";
            }
            case "GAME_OVER" -> {
                Long winnerId = toLong(event.getPayload().get("winnerId"));
                if (winnerId == null) yield "GAME_OVER_WIN";
                yield game.getPlayer2Id().equals(winnerId)
                    ? "GAME_OVER_WIN"
                    : "GAME_OVER_LOSS";
            }
            default -> null;
        };
    }

    public void onHumanMessage(Game game, String messageText) {
        if (!"PVE".equals(game.getMatchType())
                || ThreadLocalRandom.current().nextInt(100) >= 40
                || !rateLimitService.isAllowed(
                    "bot-chat-reply", game.getId().toString(), 1, 15)) {
            return;
        }
        String trigger = classifyReply(messageText);
        schedule(game, trigger);
    }

    public void onGameCreated(Game game) {
        if ("PVE".equals(game.getMatchType())) {
            schedule(game, "WELCOME");
        }
    }

    /**
     * Classifies the player's message to pick a contextually appropriate reply trigger.
     * Checks for friendly, taunting, or questioning patterns before falling back to REPLY.
     */
    static String classifyReply(String text) {
        if (text == null || text.isBlank()) {
            return "REPLY";
        }
        String lower = text.toLowerCase();
        if (containsAny(lower,
                "suerte", "luck", "gg", "nice", "well played", "buen", "good game", "bien jugado",
                "bien", "gj", "you got this")) {
            return "REPLY_FRIENDLY";
        }
        if (containsAny(lower,
                "fácil", "facil", "easy", "noob", "malo", "bad", "trash", "te gano",
                "you suck", "terrible", "owned", "pésimo", "pesimo", "win", "losing", "perdiendo")) {
            return "REPLY_TAUNT";
        }
        if (text.trim().endsWith("?")) {
            return "REPLY_QUESTION";
        }
        return "REPLY";
    }

    private static boolean containsAny(String text, String... keywords) {
        for (String kw : keywords) {
            if (text.contains(kw)) return true;
        }
        return false;
    }

    private static Long toLong(Object value) {
        if (value instanceof Long l) return l;
        if (value instanceof Integer i) return i.longValue();
        if (value instanceof Number n) return n.longValue();
        return null;
    }

    private void schedule(Game game, String trigger) {
        String personality = game.getBotPersonality() == null
            ? "HERNAN" : game.getBotPersonality();
        List<String> options = phrasesFor(personality, trigger);
        if (options == null || options.isEmpty()) {
            return;
        }
        String message = options.get(ThreadLocalRandom.current().nextInt(options.size()));
        long delaySeconds = ThreadLocalRandom.current().nextLong(1, 4);
        taskScheduler.schedule(
            () -> gameRepository.findById(game.getId())
                .ifPresent(current -> sendBotMessage(current, message)),
            Instant.now().plusSeconds(delaySeconds)
        );
    }

    static List<String> phrasesFor(String personality, String trigger) {
        return PHRASES.getOrDefault(personality, PHRASES.get("HERNAN")).get(trigger);
    }

    private void sendBotMessage(Game game, String message) {
        Long botUserId = game.getPlayer2Id();
        String username = displayName(game.getBotPersonality());
        GameChatMessage saved = messageRepository.save(GameChatMessage.builder()
            .gameId(game.getId())
            .userId(botUserId)
            .username(username)
            .message(message)
            .messageType("BOT")
            .build());
        ChatMessageResponse response = new ChatMessageResponse(
            saved.getId(),
            saved.getGameId(),
            saved.getUserId(),
            saved.getUsername(),
            saved.getMessage(),
            saved.getMessageType(),
            saved.getCreatedAt()
        );
        afterCommitExecutor.execute(() -> messagingTemplate.convertAndSend(
            "/topic/game/" + game.getId() + "/chat", response));
    }

    static String displayName(String personality) {
        if (personality == null || personality.isBlank()) {
            return "Codemon Bot";
        }
        return switch (personality) {
            case "JOAQUIN" -> "Joaquin";
            case "MARTIN" -> "Martin";
            default -> personality.substring(0, 1)
                + personality.substring(1).toLowerCase();
        };
    }
}
