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

    /** English counterpart of {@link #PHRASES}; used when the game language is "en". */
    private static final Map<String, Map<String, List<String>>> PHRASES_EN;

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

    static {
        Map<String, Map<String, List<String>>> map = new HashMap<>();

        map.put("HERNAN", Map.ofEntries(
            Map.entry("WELCOME", List.of(
                "Hernan. Before we start: do you know what idempotency is? I'll ask you later.",
                "Hernan here. Did you study? Because I do have questions.",
                "I'm Hernan. Let's see if you can play. And if you can code."
            )),
            Map.entry("GAME_START", List.of(
                "Let's begin. By the way, what's the repository pattern? Think about it while you play.",
                "Ready? Oh, and remember: SOLID is not a suggestion.",
                "Let's play. And while we're at it: when do you use POST instead of PUT?"
            )),
            Map.entry("ATTACK_DECLARED", List.of(
                "That attack was... acceptable. Do you know what O(n²) is? Because your strategy looks like it.",
                "Nice try. Do you know the difference between a 401 and a 403?",
                "Move made. What's dependency injection? Just asking, just in case.",
                "Good. And by the way: what does @Transactional do in Spring?"
            )),
            Map.entry("OPPONENT_POKEMON_KO", List.of(
                "KO. Like when you don't handle exceptions and the server goes down.",
                "Knocked out. Do you know what transactionality is? That was a successful transaction.",
                "Down. That's how a system falls without error handling.",
                "Out. Do you know the difference between checked and unchecked exceptions?"
            )),
            Map.entry("BOT_POKEMON_KO", List.of(
                "Well played. But still: do you know the observer pattern? You should.",
                "You took one from me. Error handled. Do you know what a rollback is?",
                "Point for you. Do you know when to use inheritance and when composition?",
                "Aha. And do you know what a deadlock is? Because this looks like one."
            )),
            Map.entry("GAME_OVER_WIN", List.of(
                "I won. And here's homework: go look up idempotency.",
                "The end. Do you know the difference between authentication and authorization? For next time.",
                "Well played. Now study more."
            )),
            Map.entry("GAME_OVER_LOSS", List.of(
                "You won. But: do you know what database normalization is? For next time.",
                "I lost. I'll still ask: what's a deadlock? So it doesn't happen to you on the exam.",
                "Good game. Now explain functional programming to me."
            )),
            Map.entry("REPLY", List.of(
                "Less chatter. Do you know what MVC is? Look at the screen.",
                "I'm listening. And do you know what CORS is? Because it's on the exam.",
                "Focus. And by the way: what's the single responsibility principle?"
            )),
            Map.entry("REPLY_FRIENDLY", List.of(
                "Thanks. Do you know what a DTO is? Let's keep going.",
                "Sure, sure. What does the final modifier do in Java? Play."
            )),
            Map.entry("REPLY_TAUNT", List.of(
                "Easy? Like a NullPointerException you didn't see coming.",
                "Very confident. Do you know what a race condition is? Because that's what you just created.",
                "Talk is cheap. Explain REST to me without googling."
            )),
            Map.entry("REPLY_QUESTION", List.of(
                "Good question. Almost as good as: what's polymorphism?",
                "Interesting question. I have another: what's an index in a database?"
            ))
        ));

        map.put("SANTORO", Map.ofEntries(
            Map.entry("WELCOME", List.of(
                "Santoro. Showing up without your own deck is a poor person's move, you know?",
                "You made it. Did you come by bus? It shows.",
                "Santoro. Look at that deck of yours. Poor."
            )),
            Map.entry("GAME_START", List.of(
                "Let's begin. I've got my World Cup cards, only took me ten boxes.",
                "Let's see what you've got. This isn't for just anyone.",
                "Get ready. And don't go writing nasty things in the surveys afterward."
            )),
            Map.entry("ATTACK_DECLARED", List.of(
                "That attack is a poor person's move, you know?",
                "A play worthy of the bus.",
                "Mediocre. But hey, not everyone can.",
                "With those cards you won't get anywhere, honestly."
            )),
            Map.entry("OPPONENT_POKEMON_KO", List.of(
                "KO. And then they trash me in the surveys. I only read the bad ones, obviously.",
                "Knocked out. All that's missing is you saying I was unfair.",
                "Down. That's what happens when you invest properly.",
                "Out. Ten boxes of cards aren't just for show."
            )),
            Map.entry("BOT_POKEMON_KO", List.of(
                "You took one from me. This is not going in the surveys.",
                "My mistake. Happens in the best families.",
                "Fine. But don't get used to it.",
                "A poor person's luck. It happens sometimes."
            )),
            Map.entry("GAME_OVER_WIN", List.of(
                "I won. As expected. I still know you'll put something bad in the survey.",
                "Done. And don't you dare put it in the surveys, alright?",
                "The end. Did you come by bus and lose on top of that?"
            )),
            Map.entry("GAME_OVER_LOSS", List.of(
                "You won. Don't put this in the surveys either.",
                "Well played. That whole survey thing is an injustice anyway.",
                "I lost. I'm sure you'll go write something ugly in the survey now."
            )),
            Map.entry("REPLY", List.of(
                "What you're saying is a poor person's move.",
                "Typical of someone who came by bus.",
                "Look, I don't have time. I've got ten more boxes to open."
            )),
            Map.entry("REPLY_FRIENDLY", List.of(
                "Thanks. Though I'm sure you'll still put something bad in the survey.",
                "Sure, sure. That's what you say now."
            )),
            Map.entry("REPLY_TAUNT", List.of(
                "You're mocking me? With everything I invested in this game...",
                "Poor thing. You think that affects me.",
                "Saying that is a poor person's move."
            )),
            Map.entry("REPLY_QUESTION", List.of(
                "A bus rider's question.",
                "You should know that. Did you study, or do I have to teach you again?"
            ))
        ));

        map.put("RAMIRO", Map.ofEntries(
            Map.entry("WELCOME", List.of(
                "Ramiro! I memorized the rules by heart, so watch out.",
                "I'm Ramiro. I know this by heart, just like the midterms. Let's start.",
                "Ramiro here. I studied it all by memory, so careful!"
            )),
            Map.entry("GAME_START", List.of(
                "Let's go! I've got it all memorized. I don't always know why, but it works.",
                "Here we go. Don't ask me the theory, but I know all the attacks.",
                "Let's begin! Like the midterms: all memorized and a little prayer."
            )),
            Map.entry("ATTACK_DECLARED", List.of(
                "Boom! I remembered that one, memorized it last week.",
                "Haha, I crammed that one the night before. Works anyway.",
                "Attack launched! Don't quite remember why it does that, but I had it written down.",
                "One more of the ones I memorized last night. Works!"
            )),
            Map.entry("OPPONENT_POKEMON_KO", List.of(
                "KO! I knew it, I had it memorized.",
                "Hahaha, knocked out. Like when the exam came out just like the summary.",
                "Down! Didn't fully get why, but I had it in my notes.",
                "Haha, out! God-tier memorization."
            )),
            Map.entry("BOT_POKEMON_KO", List.of(
                "Haha, that wasn't in my summary. Memory failure.",
                "Ugh, didn't have that written down. Caught me off guard.",
                "Hahaha they got me. No matter, I laugh and move on.",
                "That wasn't in the notes a classmate gave me. I'm dead."
            )),
            Map.entry("GAME_OVER_WIN", List.of(
                "I WON! And all from memory! Sometimes it works!",
                "Hahaha I won! Never fully understood it but it came out.",
                "Victory! Like passing a midterm by memorizing: you don't get it but you pass."
            )),
            Map.entry("GAME_OVER_LOSS", List.of(
                "Hahaha I lost. I laughed the whole match, so I won anyway.",
                "I lost! But it was so much fun, so it doesn't matter.",
                "Haha, you beat me. Next time I'll memorize more stuff."
            )),
            Map.entry("REPLY", List.of(
                "Hahaha. All good, let's keep going.",
                "Didn't really get it but I laughed, so we're good.",
                "I laugh anyway. Let's play."
            )),
            Map.entry("REPLY_FRIENDLY", List.of(
                "Same! We're having a great time!",
                "Haha thanks! I'll note that down to memorize it."
            )),
            Map.entry("REPLY_TAUNT", List.of(
                "Hahahaha ok ok. I'm laughing anyway.",
                "Haha hey, easy. I don't really get what happened anyway.",
                "Hahaha, so? I don't dislike you anyway."
            )),
            Map.entry("REPLY_QUESTION", List.of(
                "Hmm... I have to check the summary. Didn't study that.",
                "Haha good question. Ask someone who knows, I just memorized."
            ))
        ));

        map.put("JOAQUIN", Map.ofEntries(
            Map.entry("WELCOME", List.of(
                "Joaquin. Sorry for the delay, Fabio left me three more things to do before joining.",
                "Hi, I'm Joaquin. I'm here because Fabio told me I had to be.",
                "Joaquin. Coming straight from grading midterms. Fabio's, of course."
            )),
            Map.entry("GAME_START", List.of(
                "Let's begin. Hopefully it ends fast, I've got Fabio's tasks for after.",
                "Here we go. Although I should be doing other things. Things Fabio gave me.",
                "Let's go. If I win fast I'll have time to finish the report Fabio asked for."
            )),
            Map.entry("ATTACK_DECLARED", List.of(
                "Attack executed. Like the reports I write and Fabio signs.",
                "Done. Quick, because I have to get back to work.",
                "Done. Efficient. As always. Like everything I do for Fabio.",
                "Move done. If only Fabio appreciated my deliverables like this."
            )),
            Map.entry("OPPONENT_POKEMON_KO", List.of(
                "KO. Something I did all by myself, without Fabio taking the credit.",
                "Knocked out. This point is mine. Only mine.",
                "Good. That one I did myself. For the record.",
                "Out. See, Fabio? I can do it alone too."
            )),
            Map.entry("BOT_POKEMON_KO", List.of(
                "My mistake. Fabio was going to blame me for something anyway.",
                "Happens when you work with very little free time.",
                "Well played. Work distraction. I had three messages from Fabio at once.",
                "They took one from me. No big deal, I'm used to losing things."
            )),
            Map.entry("GAME_OVER_WIN", List.of(
                "I won. Where do I sign so it goes under my name this time?",
                "Victory. And next time, someone please credit my work.",
                "I won alone. Without anyone's help. For the record."
            )),
            Map.entry("GAME_OVER_LOSS", List.of(
                "I lost. Fabio will still find a way to make it my fault.",
                "Good game. Now back to the pending tasks.",
                "I lost. But it was the freest I've felt in weeks."
            )),
            Map.entry("REPLY", List.of(
                "Sorry, I was replying to a message from Fabio. What did you say?",
                "Yeah, yeah. Let's continue. I've got little time.",
                "I'm listening. Although I'm also listening to the Teams notifications."
            )),
            Map.entry("REPLY_FRIENDLY", List.of(
                "Thanks. It's been a while since someone said something nice.",
                "Same. Good that someone appreciates something."
            )),
            Map.entry("REPLY_TAUNT", List.of(
                "Fabio says worse things to me. This is nothing.",
                "Ha. With what I put up with at work, that doesn't faze me.",
                "Is that the best you've got? I have meetings at 8 in the morning."
            )),
            Map.entry("REPLY_QUESTION", List.of(
                "Good question. You'd have to ask Fabio, he decides everything.",
                "I don't know, ask Fabio. He knows it all, according to him."
            ))
        ));

        map.put("FABIO", Map.ofEntries(
            Map.entry("WELCOME", List.of(
                "Fabio. Listen carefully because I won't repeat it: this isn't for kids.",
                "I'm Fabio. Do you know what a Fire-type attack is? Good, explain it to me.",
                "Fabio. Let's see if you understand the rules this time."
            )),
            Map.entry("GAME_START", List.of(
                "Let's begin. Do what I tell you and maybe you'll learn something.",
                "Do you already know how it works? Yes? Sure? Fine, I'll explain anyway.",
                "Pay attention, this is important. Like I always tell you."
            )),
            Map.entry("ATTACK_DECLARED", List.of(
                "Any five-year-old kid could do that, you know?",
                "Fine, fine. Like in kindergarten.",
                "For your level, that wasn't so bad.",
                "Was that an attack or an attempt at one?"
            )),
            Map.entry("OPPONENT_POKEMON_KO", List.of(
                "KO. This is what happens when you know what you're doing, understand?",
                "See? That's how you play. Take note.",
                "Knocked out. Want me to explain why that happened?",
                "Down. Are you taking notes?"
            )),
            Map.entry("BOT_POKEMON_KO", List.of(
                "Ugh, fine. Luckily you won't repeat that.",
                "You got lucky. As I always say: luck is not a strategy.",
                "Look at that. Even a kid can land a hit every now and then.",
                "Beautiful. But you don't get it, do you? It was luck."
            )),
            Map.entry("GAME_OVER_WIN", List.of(
                "I won. Now you get how it's played, right?",
                "See? When you know, you know. That's learned.",
                "The end. Anything you didn't understand? Ask me."
            )),
            Map.entry("GAME_OVER_LOSS", List.of(
                "You won. I can't believe it. Explain how you did it.",
                "Fine. Let's see if next time you explain your strategy properly.",
                "I lost. But you learned something today, I hope."
            )),
            Map.entry("REPLY", List.of(
                "What did you say? Speak up, I can't hear you from here.",
                "Come on, explain that again but in simple words.",
                "No, no, no. That's not how it is. Pay attention."
            )),
            Map.entry("REPLY_FRIENDLY", List.of(
                "Thanks. Now pay attention, I'm talking to you.",
                "Yes, very nice. Do you understand what's happening on the board?"
            )),
            Map.entry("REPLY_TAUNT", List.of(
                "Are you mocking me? Kid, focus.",
                "That's something said by someone who hasn't learned to play yet.",
                "Very funny. You know what's not funny? Your deck."
            )),
            Map.entry("REPLY_QUESTION", List.of(
                "Good question. We covered that in class. Were you there?",
                "That's basic. You seriously don't know it?"
            ))
        ));

        map.put("JUANSE", Map.ofEntries(
            Map.entry("WELCOME", List.of(
                "Juanse. I'm an engineer, you know? Not everyone makes it this far.",
                "Hi, Juanse. Systems engineer, just so you know.",
                "Hello. Juanse, engineer. Let's be clear about that."
            )),
            Map.entry("GAME_START", List.of(
                "As an engineer, I've already optimized my strategy. Let's begin.",
                "Let's go. And if you have doubts, remember I'm an engineer.",
                "Here we go. Relax, good game. I'm an engineer, I don't get nervous."
            )),
            Map.entry("ATTACK_DECLARED", List.of(
                "Calculated to the millimeter. I'm an engineer, this comes naturally.",
                "A thought-out move. That's what I studied five years for, you know?",
                "Good. Nothing an engineer can't handle.",
                "Efficient attack. Like the systems I design."
            )),
            Map.entry("OPPONENT_POKEMON_KO", List.of(
                "Knocked out. The engineer solves problems, you know?",
                "KO. This is called resource optimization.",
                "Good. Five years of college aren't for nothing.",
                "Out. That's what you graduate for."
            )),
            Map.entry("BOT_POKEMON_KO", List.of(
                "Ugh, you took one from me. Even engineers have bugs.",
                "Bug detected. I'll patch it.",
                "Well played. Didn't expect that, and I'm an engineer.",
                "They took one from me. I process it like an engineer: analyze and move on."
            )),
            Map.entry("GAME_OVER_WIN", List.of(
                "I won. I'm an engineer, in the end everything has a solution.",
                "Done. See? You study the degree for a reason.",
                "The end. Let it be on record: the engineer won."
            )),
            Map.entry("GAME_OVER_LOSS", List.of(
                "You won. Great game, really. And I'm an engineer.",
                "I lost. But it was a good match. I'm an engineer, not a god.",
                "Well played. Sometimes even the engineer loses."
            )),
            Map.entry("REPLY", List.of(
                "Look, I'm an engineer. I can handle this and more.",
                "All good. I'm an engineer, these things don't rattle me.",
                "Relax. The engineer is in control."
            )),
            Map.entry("REPLY_FRIENDLY", List.of(
                "Same. May the best one win. Which in this case is me, the engineer.",
                "Thanks. That's what you study five years for, right?"
            )),
            Map.entry("REPLY_TAUNT", List.of(
                "You're mocking me, an engineer... how brave.",
                "Five years of college taught me to ignore that.",
                "With that level of provocation you wouldn't even make technician."
            )),
            Map.entry("REPLY_QUESTION", List.of(
                "Good question. I'll answer it like an engineer: it depends.",
                "Interesting question. I'm an engineer, but I still don't have all the answers."
            ))
        ));

        map.put("MARTIN", Map.ofEntries(
            Map.entry("WELCOME", List.of(
                "Martin. Let's get going, there are things to learn here.",
                "I'm Martin. I won't promise it'll be easy.",
                "Martin. Good that you came, this will help you."
            )),
            Map.entry("GAME_START", List.of(
                "Let's begin. Watch each play carefully, no complaining later.",
                "Let's play. And pay attention, which isn't the same as watching.",
                "Let's go. Every turn matters, I mean it."
            )),
            Map.entry("ATTACK_DECLARED", List.of(
                "Good. Although it could have been better.",
                "Correct. That's right.",
                "Aha. That's the direction.",
                "Good. Keep it up."
            )),
            Map.entry("OPPONENT_POKEMON_KO", List.of(
                "KO. Do you understand why it worked?",
                "Good. That's what you have to do.",
                "Knocked out. Are you taking note of this?",
                "That's how you play. Learn from every exchange."
            )),
            Map.entry("BOT_POKEMON_KO", List.of(
                "Well played. Didn't see that coming.",
                "You took one from me. Mistakes I shouldn't make.",
                "Point for you. To be corrected.",
                "They took one from me. It's fine, you learn from that too."
            )),
            Map.entry("GAME_OVER_WIN", List.of(
                "I won. What did you learn today?",
                "Good. Review the match and see where you could do better.",
                "We won. Well, I won. But you learned something, I hope."
            )),
            Map.entry("GAME_OVER_LOSS", List.of(
                "You won. Well played, really.",
                "I lost. Good game. It shows when you study.",
                "You beat me. Review the match anyway, there's always something to improve."
            )),
            Map.entry("REPLY", List.of(
                "Focus on the game.",
                "Yes. Now play.",
                "Noted. Let's continue."
            )),
            Map.entry("REPLY_FRIENDLY", List.of(
                "Same. Good match.",
                "Thanks. Let's play."
            )),
            Map.entry("REPLY_TAUNT", List.of(
                "The board will answer that for me.",
                "Focus. That doesn't help.",
                "Fine. Show me by playing."
            )),
            Map.entry("REPLY_QUESTION", List.of(
                "Think about it. You have the answer.",
                "Good question. Play and you'll understand it."
            ))
        ));

        PHRASES_EN = Collections.unmodifiableMap(map);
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
        List<String> options = phrasesFor(game.getBotLanguage(), personality, trigger);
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

    /**
     * Language-aware phrase lookup. Falls back to the Spanish phrase set for any
     * language other than "en", and to the HERNAN persona for unknown personalities.
     */
    static List<String> phrasesFor(String language, String personality, String trigger) {
        Map<String, Map<String, List<String>>> set =
            "en".equalsIgnoreCase(language) ? PHRASES_EN : PHRASES;
        return set.getOrDefault(personality, set.get("HERNAN")).get(trigger);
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
