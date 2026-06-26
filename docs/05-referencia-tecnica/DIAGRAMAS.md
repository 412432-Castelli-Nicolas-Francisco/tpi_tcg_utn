# Diagramas — Codemon TCG

Diagramas Mermaid de arquitectura, modelo de datos y flujos clave. (El diagrama de
arquitectura general está en el [README](../../README.md).)

---

## 1. Modelo entidad-relación (núcleo)

Relaciones principales del dominio (subconjunto de las 38 tablas; ver
[BD_Y_TABLAS.md](BD_Y_TABLAS.md) para el inventario completo).

```mermaid
erDiagram
    users ||--o{ decks : "arma"
    users ||--o{ user_collection : "posee"
    users ||--o{ refresh_tokens : "tiene sesiones"
    users ||--o{ trusted_ips : "IPs confiables"
    users ||--o{ games : "juega"
    users ||--o{ mp_payments : "paga"

    decks ||--o{ deck_cards : "contiene"
    cards_catalog ||--o{ deck_cards : "referida en"
    cards_catalog ||--o{ user_collection : "coleccionada en"

    games ||--o{ game_events : "registra"
    games ||--o{ game_state_snapshots : "snapshots"

    users {
        bigint id PK
        string username
        string email
        string password_hash
        bool   email_verified
        bool   two_factor_enabled
        bigint virtual_currency_balance
    }
    decks {
        bigint id PK
        bigint user_id FK
        string name
        bool   is_starter
        timestamp deleted_at
    }
    deck_cards {
        bigint id PK
        bigint deck_id FK
        string card_id FK
        int    quantity
    }
    cards_catalog {
        string id PK
        string name
        string image_small_url
    }
    games {
        bigint id PK
        bigint player1_id FK
        bigint player2_id FK
        string status
    }
```

---

## 2. Flujo de autenticación (login con step-up 2FA y sesión única)

Ver detalle en [SEGURIDAD_Y_AUTENTICACION.md](SEGURIDAD_Y_AUTENTICACION.md).

```mermaid
sequenceDiagram
    actor U as Usuario
    participant FE as Frontend
    participant API as AuthService
    participant DB as PostgreSQL
    participant R as Redis

    U->>FE: usuario + contraseña
    FE->>API: POST /api/auth/login
    API->>DB: validar credenciales + email verificado
    API->>DB: ¿IP confiable? (trusted_ips)
    alt IP no confiable o 2FA activo
        API->>U: email con código 2FA
        API-->>FE: challenge (token)
        U->>FE: ingresa código
        FE->>API: POST /api/auth/2fa/verify
        API->>DB: validar código + confiar IP
    end
    API->>DB: desplazar sesiones previas (revoke refresh)
    API->>R: blacklist de access tokens viejos (jti)
    API->>DB: guardar refresh nuevo + login_event
    API-->>FE: accessToken + refreshToken
```

---

## 3. Flujo de una partida PvE (setup → ejecutar turno)

Refleja el flujo cubierto por el E2E `full-flow.spec.ts` y el motor de juego.

```mermaid
sequenceDiagram
    actor U as Jugador
    participant FE as Frontend
    participant API as GameController
    participant ENG as Game Engine
    participant WS as WebSocket

    U->>FE: elegir modo PvE + jugar
    FE->>API: POST /api/games/pve
    API->>ENG: crear partida vs bot (estado SETUP)
    API-->>FE: gameId  → navega a /game/:id
    FE->>WS: suscribe a la partida

    U->>FE: colocar Pokémon Activo + confirmar
    FE->>API: POST /api/games/{id}/action (PLACE_ACTIVE / CONFIRM_SETUP)
    API->>ENG: validar (RuleValidator) + aplicar
    ENG-->>WS: estado actualizado (coin flip, turno)

    U->>FE: finalizar turno
    FE->>API: POST /api/games/{id}/action (END_TURN)
    API->>ENG: TurnManager avanza fase → turno del bot
    ENG-->>WS: nuevo estado (turno del oponente)
```

---

## 4. Arquitectura de despliegue

- **Local:** `docker compose up` → gateway Nginx en `http://localhost:8088`.
- **Producción:** `docker-compose.server.yml` → Nginx en `http://capa8.servidin.net.ar`
  (HTTP:80) con postgres/redis/minio propios. Ver [MANUAL_DESPLIEGUE.md](../07-infraestructura/MANUAL_DESPLIEGUE.md).

El diagrama de componentes está en la sección "Arquitectura" del [README](../../README.md).
