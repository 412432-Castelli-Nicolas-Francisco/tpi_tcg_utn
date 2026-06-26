-- ═══════════════════════════════════════════════════════════════════
-- SCHEMA_BD.sql — Esquema completo de la base de datos Codemon TCG
--
-- Snapshot de REFERENCIA del esquema (38 tablas) generado con
-- `pg_dump --schema-only` desde la base real (PostgreSQL 16).
--
-- ⚠️ Fuente de verdad: las migraciones versionadas de Flyway en
--    BE/src/main/resources/db/migration/ (V1..V58). Este archivo es una
--    vista consolidada para inspección rápida; no se aplica manualmente.
--
-- Datos de ejemplo / seed:
--   - Catálogo de cartas XY1: BE/src/main/resources/seed/cards.json
--     (cargado por CardSeedRunner al arranque) + V12__seed_cards.sql
--   - Usuario de pruebas E2E + colección: V55__e2e_test_user.sql
--   - Cartas coleccionables: V58__seed_collectible_cards.sql
--   - Mazos starter, packs, efectos de ataque: StarterDeckSeedRunner,
--     BoosterPackSeedRunner, AttackEffectSeedRunner
-- ═══════════════════════════════════════════════════════════════════

--
-- PostgreSQL database dump
--

\restrict pILlDxBfBhctREQ57OeJgJeJFgxYBkigBBSaKiqwiMd3ipSS9W1Nn2j2v0rhhJI

-- Dumped from database version 16.14
-- Dumped by pg_dump version 16.14

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: purge_expired_data(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.purge_expired_data() RETURNS TABLE(table_name text, deleted_rows bigint)
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_events    BIGINT;
    v_snapshots BIGINT;
    v_webhooks  BIGINT;
BEGIN
    DELETE FROM game_events
    WHERE created_at < NOW() - INTERVAL '90 days';
    GET DIAGNOSTICS v_events = ROW_COUNT;

    DELETE FROM game_state_snapshots
    WHERE created_at < NOW() - INTERVAL '30 days'
      AND game_id IN (SELECT id FROM games WHERE status IN ('FINISHED','ABANDONED'));
    GET DIAGNOSTICS v_snapshots = ROW_COUNT;

    DELETE FROM payment_webhooks_log
    WHERE created_at < NOW() - INTERVAL '180 days'
      AND processed = TRUE;
    GET DIAGNOSTICS v_webhooks = ROW_COUNT;

    RETURN QUERY VALUES
        ('game_events'::TEXT, v_events),
        ('game_state_snapshots'::TEXT, v_snapshots),
        ('payment_webhooks_log'::TEXT, v_webhooks);
END;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: attack_effects; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.attack_effects (
    id bigint NOT NULL,
    card_id character varying(20) NOT NULL,
    attack_name character varying(100) NOT NULL,
    effect_type character varying(50) NOT NULL,
    params jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: attack_effects_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.attack_effects_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: attack_effects_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.attack_effects_id_seq OWNED BY public.attack_effects.id;


--
-- Name: booster_pack_cards; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.booster_pack_cards (
    id bigint NOT NULL,
    booster_pack_id bigint NOT NULL,
    card_id character varying(20) NOT NULL,
    rarity character varying(30) NOT NULL
);


--
-- Name: booster_pack_cards_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.booster_pack_cards_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: booster_pack_cards_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.booster_pack_cards_id_seq OWNED BY public.booster_pack_cards.id;


--
-- Name: booster_packs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.booster_packs (
    id bigint NOT NULL,
    name character varying(255) NOT NULL,
    description text,
    price_usd numeric(10,2) NOT NULL,
    price_coins bigint NOT NULL,
    cards_per_pack integer DEFAULT 10 NOT NULL,
    rarity_distribution jsonb NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    element_type character varying(50)
);


--
-- Name: booster_packs_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.booster_packs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: booster_packs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.booster_packs_id_seq OWNED BY public.booster_packs.id;


--
-- Name: cards_catalog; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.cards_catalog (
    id character varying(20) NOT NULL,
    name character varying(255) NOT NULL,
    number character varying(10) NOT NULL,
    supertype character varying(20) NOT NULL,
    subtypes text[] DEFAULT '{}'::text[],
    rarity character varying(30),
    hp character varying(10),
    types text[] DEFAULT '{}'::text[],
    evolves_from character varying(255),
    evolves_to text[] DEFAULT '{}'::text[],
    converted_retreat_cost integer,
    retreat_cost text[] DEFAULT '{}'::text[],
    attacks jsonb DEFAULT '[]'::jsonb,
    weaknesses jsonb DEFAULT '[]'::jsonb,
    resistances jsonb DEFAULT '[]'::jsonb,
    abilities jsonb DEFAULT '[]'::jsonb,
    rules jsonb DEFAULT '[]'::jsonb,
    legalities jsonb DEFAULT '{}'::jsonb,
    image_small_url character varying(500),
    image_large_url character varying(500),
    artist character varying(255),
    flavor_text text,
    national_pokedex_numbers integer[] DEFAULT '{}'::integer[],
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    energy_profile jsonb,
    CONSTRAINT chk_supertype CHECK (((supertype)::text = ANY ((ARRAY['Pokémon'::character varying, 'Trainer'::character varying, 'Energy'::character varying])::text[])))
);


--
-- Name: coin_packages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.coin_packages (
    id character varying(50) NOT NULL,
    name character varying(100) NOT NULL,
    coins bigint NOT NULL,
    price_ars numeric(10,2) NOT NULL,
    active boolean DEFAULT true NOT NULL
);


--
-- Name: collectible_cards; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.collectible_cards (
    id bigint NOT NULL,
    name text NOT NULL,
    image_url text,
    deleted_at timestamp with time zone
);


--
-- Name: collectible_cards_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.collectible_cards_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: collectible_cards_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.collectible_cards_id_seq OWNED BY public.collectible_cards.id;


--
-- Name: deck_cards; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.deck_cards (
    id bigint NOT NULL,
    deck_id bigint NOT NULL,
    card_id character varying(20) NOT NULL,
    quantity integer DEFAULT 1 NOT NULL,
    CONSTRAINT chk_dc_qty CHECK (((quantity >= 1) AND (quantity <= 60)))
);


--
-- Name: deck_cards_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.deck_cards_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: deck_cards_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.deck_cards_id_seq OWNED BY public.deck_cards.id;


--
-- Name: decks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.decks (
    id bigint NOT NULL,
    user_id bigint,
    name character varying(255) NOT NULL,
    description text,
    is_favorite boolean DEFAULT false NOT NULL,
    is_starter boolean DEFAULT false NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    deleted_at timestamp without time zone
);


--
-- Name: decks_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.decks_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: decks_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.decks_id_seq OWNED BY public.decks.id;


--
-- Name: direct_messages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.direct_messages (
    id bigint NOT NULL,
    friendship_id bigint NOT NULL,
    sender_id bigint NOT NULL,
    content character varying(200) NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    read_at timestamp without time zone
);


--
-- Name: direct_messages_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.direct_messages_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: direct_messages_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.direct_messages_id_seq OWNED BY public.direct_messages.id;


--
-- Name: email_verifications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.email_verifications (
    id bigint NOT NULL,
    user_id bigint NOT NULL,
    code_hash character varying(255) NOT NULL,
    code_expires_at timestamp without time zone NOT NULL,
    attempts_count integer DEFAULT 0 NOT NULL,
    blocked_until timestamp without time zone,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    last_resend_at timestamp without time zone
);


--
-- Name: email_verifications_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.email_verifications_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: email_verifications_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.email_verifications_id_seq OWNED BY public.email_verifications.id;


--
-- Name: experience_transactions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.experience_transactions (
    id bigint NOT NULL,
    user_id bigint NOT NULL,
    game_id bigint NOT NULL,
    match_type character varying(10) NOT NULL,
    result character varying(10) NOT NULL,
    base_xp integer NOT NULL,
    ko_xp integer NOT NULL,
    requested_xp integer NOT NULL,
    applied_xp integer NOT NULL,
    experience_before bigint NOT NULL,
    experience_after bigint NOT NULL,
    level_before integer NOT NULL,
    level_after integer NOT NULL,
    daily_earned_after integer NOT NULL,
    rating_before integer NOT NULL,
    rating_after integer NOT NULL,
    league_before character varying(10) NOT NULL,
    league_after character varying(10) NOT NULL,
    created_at timestamp without time zone DEFAULT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC'::text) NOT NULL,
    CONSTRAINT chk_experience_transaction_values CHECK (((base_xp >= 0) AND (ko_xp >= 0) AND (requested_xp >= 0) AND (applied_xp >= 0) AND (applied_xp <= requested_xp) AND (experience_before >= 0) AND (experience_after >= experience_before) AND (level_before >= 1) AND (level_after >= level_before) AND ((daily_earned_after >= 0) AND (daily_earned_after <= 1000)) AND (rating_before >= 0) AND (rating_after >= 0)))
);


--
-- Name: experience_transactions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.experience_transactions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: experience_transactions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.experience_transactions_id_seq OWNED BY public.experience_transactions.id;


--
-- Name: flyway_schema_history; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.flyway_schema_history (
    installed_rank integer NOT NULL,
    version character varying(50),
    description character varying(200) NOT NULL,
    type character varying(20) NOT NULL,
    script character varying(1000) NOT NULL,
    checksum integer,
    installed_by character varying(100) NOT NULL,
    installed_on timestamp without time zone DEFAULT now() NOT NULL,
    execution_time integer NOT NULL,
    success boolean NOT NULL
);


--
-- Name: friendships; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.friendships (
    id bigint NOT NULL,
    requester_id bigint NOT NULL,
    receiver_id bigint NOT NULL,
    status character varying(20) DEFAULT 'PENDING'::character varying NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT chk_fs_status CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'ACCEPTED'::character varying, 'BLOCKED'::character varying])::text[]))),
    CONSTRAINT chk_no_self CHECK ((requester_id <> receiver_id))
);


--
-- Name: friendships_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.friendships_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: friendships_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.friendships_id_seq OWNED BY public.friendships.id;


--
-- Name: game_chat_messages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.game_chat_messages (
    id bigint NOT NULL,
    game_id bigint NOT NULL,
    user_id bigint,
    username character varying(50) NOT NULL,
    message character varying(200) NOT NULL,
    message_type character varying(10) DEFAULT 'USER'::character varying NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT chk_cm_type CHECK (((message_type)::text = ANY ((ARRAY['USER'::character varying, 'BOT'::character varying, 'SYSTEM'::character varying])::text[])))
);


--
-- Name: game_chat_messages_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.game_chat_messages_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: game_chat_messages_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.game_chat_messages_id_seq OWNED BY public.game_chat_messages.id;


--
-- Name: game_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.game_events (
    id bigint NOT NULL,
    game_id bigint NOT NULL,
    event_type character varying(50) NOT NULL,
    payload jsonb,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: game_events_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.game_events_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: game_events_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.game_events_id_seq OWNED BY public.game_events.id;


--
-- Name: game_room_players; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.game_room_players (
    id bigint NOT NULL,
    room_id bigint NOT NULL,
    user_id bigint NOT NULL,
    deck_id bigint NOT NULL,
    join_time timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    ready boolean DEFAULT false NOT NULL
);


--
-- Name: game_room_players_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.game_room_players_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: game_room_players_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.game_room_players_id_seq OWNED BY public.game_room_players.id;


--
-- Name: game_rooms; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.game_rooms (
    id bigint NOT NULL,
    creator_id bigint NOT NULL,
    room_code character varying(6) NOT NULL,
    status character varying(20) DEFAULT 'WAITING'::character varying NOT NULL,
    max_players integer DEFAULT 2 NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    expires_at timestamp without time zone NOT NULL,
    game_id bigint,
    CONSTRAINT chk_gr_status CHECK (((status)::text = ANY ((ARRAY['WAITING'::character varying, 'ACTIVE'::character varying, 'FINISHED'::character varying, 'EXPIRED'::character varying])::text[])))
);


--
-- Name: game_rooms_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.game_rooms_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: game_rooms_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.game_rooms_id_seq OWNED BY public.game_rooms.id;


--
-- Name: game_state_snapshots; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.game_state_snapshots (
    id bigint NOT NULL,
    game_id bigint NOT NULL,
    turn_number integer NOT NULL,
    state_json jsonb NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: game_state_snapshots_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.game_state_snapshots_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: game_state_snapshots_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.game_state_snapshots_id_seq OWNED BY public.game_state_snapshots.id;


--
-- Name: games; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.games (
    id bigint NOT NULL,
    match_type character varying(10) NOT NULL,
    room_code character varying(6),
    player1_id bigint NOT NULL,
    player1_deck_id bigint NOT NULL,
    player2_id bigint,
    player2_deck_id bigint,
    bot_difficulty character varying(10),
    bot_personality character varying(10),
    status character varying(15) DEFAULT 'WAITING'::character varying NOT NULL,
    current_turn_player_id bigint,
    turn_number integer DEFAULT 0 NOT NULL,
    winner_id bigint,
    end_reason character varying(20),
    consecutive_timeouts_p1 integer DEFAULT 0 NOT NULL,
    consecutive_timeouts_p2 integer DEFAULT 0 NOT NULL,
    next_timeout_at timestamp without time zone,
    disconnected_player_id bigint,
    disconnect_started_at timestamp without time zone,
    started_at timestamp without time zone,
    ended_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    awaiting_replacement boolean DEFAULT false NOT NULL,
    replacement_deadline_at timestamp without time zone,
    turn_deadline_at timestamp without time zone,
    CONSTRAINT chk_g_bot CHECK (((bot_difficulty IS NULL) OR ((bot_difficulty)::text = ANY ((ARRAY['EASY'::character varying, 'MEDIUM'::character varying, 'HARD'::character varying])::text[])))),
    CONSTRAINT chk_g_match CHECK (((match_type)::text = ANY ((ARRAY['QUEUE'::character varying, 'ROOM'::character varying, 'PVE'::character varying])::text[]))),
    CONSTRAINT chk_g_pers CHECK (((bot_personality IS NULL) OR ((bot_personality)::text = ANY ((ARRAY['HERNAN'::character varying, 'SANTORO'::character varying, 'RAMIRO'::character varying, 'JOAQUIN'::character varying, 'FABIO'::character varying, 'JUANSE'::character varying, 'MARTIN'::character varying])::text[])))),
    CONSTRAINT chk_g_reason CHECK (((end_reason IS NULL) OR ((end_reason)::text = ANY ((ARRAY['PRIZES'::character varying, 'DECK_EMPTY'::character varying, 'NO_POKEMON'::character varying, 'SUDDEN_DEATH'::character varying, 'CONCEDED'::character varying, 'TIMEOUT'::character varying, 'DISCONNECTED'::character varying])::text[])))),
    CONSTRAINT chk_g_status CHECK (((status)::text = ANY ((ARRAY['WAITING'::character varying, 'SETUP'::character varying, 'ACTIVE'::character varying, 'FINISHED'::character varying, 'ABANDONED'::character varying])::text[])))
);


--
-- Name: games_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.games_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: games_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.games_id_seq OWNED BY public.games.id;


--
-- Name: skill_ratings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.skill_ratings (
    id bigint NOT NULL,
    user_id bigint NOT NULL,
    current_rating integer DEFAULT 1000 NOT NULL,
    peak_rating integer DEFAULT 1000 NOT NULL,
    wins integer DEFAULT 0 NOT NULL,
    losses integer DEFAULT 0 NOT NULL,
    total_games integer DEFAULT 0 NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    id bigint NOT NULL,
    username character varying(50) NOT NULL,
    email character varying(100) NOT NULL,
    password_hash character varying(255),
    email_verified boolean DEFAULT false NOT NULL,
    virtual_currency_balance bigint DEFAULT 0 NOT NULL,
    skill_rating integer DEFAULT 1000 NOT NULL,
    wins integer DEFAULT 0 NOT NULL,
    losses integer DEFAULT 0 NOT NULL,
    draws integer DEFAULT 0 NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    ranking_points integer DEFAULT 0 NOT NULL,
    league character varying(10) DEFAULT 'BRONZE'::character varying NOT NULL,
    role character varying(20) DEFAULT 'USER'::character varying NOT NULL,
    last_seen_at timestamp without time zone,
    two_factor_enabled boolean DEFAULT false NOT NULL,
    avatar_url text,
    experience_total bigint DEFAULT 0 NOT NULL,
    registration_ip character varying(45),
    CONSTRAINT chk_league CHECK (((league)::text = ANY ((ARRAY['BRONZE'::character varying, 'SILVER'::character varying, 'GOLD'::character varying])::text[]))),
    CONSTRAINT chk_role CHECK (((role)::text = ANY ((ARRAY['USER'::character varying, 'ADMIN'::character varying])::text[]))),
    CONSTRAINT chk_users_experience_total CHECK ((experience_total >= 0))
);


--
-- Name: leaderboard; Type: MATERIALIZED VIEW; Schema: public; Owner: -
--

CREATE MATERIALIZED VIEW public.leaderboard AS
 SELECT u.id AS user_id,
    u.username,
    COALESCE(sr.current_rating, 1000) AS skill_rating,
    COALESCE(sr.peak_rating, 1000) AS peak_rating,
    COALESCE(sr.wins, 0) AS wins,
    COALESCE(sr.losses, 0) AS losses,
    0 AS draws,
    COALESCE(sr.total_games, 0) AS total_games,
        CASE
            WHEN (COALESCE(sr.total_games, 0) > 0) THEN round((((sr.wins)::numeric / (sr.total_games)::numeric) * (100)::numeric), 2)
            ELSE (0)::numeric
        END AS win_percentage
   FROM (public.users u
     LEFT JOIN public.skill_ratings sr ON ((u.id = sr.user_id)))
  WHERE (u.email_verified = true)
  ORDER BY COALESCE(sr.current_rating, 1000) DESC,
        CASE
            WHEN (COALESCE(sr.total_games, 0) > 0) THEN round((((sr.wins)::numeric / (sr.total_games)::numeric) * (100)::numeric), 2)
            ELSE (0)::numeric
        END DESC
  WITH NO DATA;


--
-- Name: login_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.login_events (
    id bigint NOT NULL,
    user_id bigint NOT NULL,
    ip_address character varying(45) NOT NULL,
    login_method character varying(20) NOT NULL,
    user_agent character varying(500),
    logged_in_at timestamp without time zone DEFAULT now() NOT NULL,
    accept_language character varying(100)
);


--
-- Name: login_events_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.login_events_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: login_events_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.login_events_id_seq OWNED BY public.login_events.id;


--
-- Name: mp_payments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.mp_payments (
    id bigint NOT NULL,
    user_id bigint NOT NULL,
    mp_preference_id character varying(255),
    mp_payment_id bigint,
    coin_package_id character varying(50) NOT NULL,
    status character varying(20) DEFAULT 'PENDING'::character varying NOT NULL,
    coins_amount bigint NOT NULL,
    price_ars numeric(10,2) NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: mp_payments_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.mp_payments_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: mp_payments_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.mp_payments_id_seq OWNED BY public.mp_payments.id;


--
-- Name: news_posts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.news_posts (
    id bigint NOT NULL,
    title character varying(255) NOT NULL,
    content text NOT NULL,
    category character varying(20) NOT NULL,
    author_id bigint NOT NULL,
    published_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT chk_news_cat CHECK (((category)::text = ANY ((ARRAY['UPDATE'::character varying, 'EVENT'::character varying, 'MAINTENANCE'::character varying, 'ANNOUNCEMENT'::character varying])::text[])))
);


--
-- Name: news_posts_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.news_posts_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: news_posts_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.news_posts_id_seq OWNED BY public.news_posts.id;


--
-- Name: password_resets; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.password_resets (
    id bigint NOT NULL,
    user_id bigint NOT NULL,
    code_hash character varying(255) NOT NULL,
    code_expires_at timestamp without time zone NOT NULL,
    attempts_count integer DEFAULT 0 NOT NULL,
    blocked_until timestamp without time zone,
    last_resend_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: password_resets_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.password_resets_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: password_resets_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.password_resets_id_seq OWNED BY public.password_resets.id;


--
-- Name: payment_records; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payment_records (
    id bigint NOT NULL,
    user_id bigint NOT NULL,
    amount_usd numeric(10,2) NOT NULL,
    amount_coins bigint NOT NULL,
    mp_preference_id character varying(255),
    mp_transaction_id character varying(255),
    status character varying(20) DEFAULT 'PENDING'::character varying NOT NULL,
    booster_pack_id bigint,
    quantity integer DEFAULT 1 NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    completed_at timestamp without time zone,
    webhook_received_at timestamp without time zone,
    CONSTRAINT chk_pay_status CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'COMPLETED'::character varying, 'FAILED'::character varying, 'CANCELLED'::character varying])::text[])))
);


--
-- Name: payment_records_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.payment_records_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: payment_records_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.payment_records_id_seq OWNED BY public.payment_records.id;


--
-- Name: payment_webhooks_log; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payment_webhooks_log (
    id bigint NOT NULL,
    mp_event_id character varying(255) NOT NULL,
    payload jsonb NOT NULL,
    processed boolean DEFAULT false NOT NULL,
    processed_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: payment_webhooks_log_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.payment_webhooks_log_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: payment_webhooks_log_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.payment_webhooks_log_id_seq OWNED BY public.payment_webhooks_log.id;


--
-- Name: queue_entries; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.queue_entries (
    id bigint NOT NULL,
    user_id bigint NOT NULL,
    deck_id bigint NOT NULL,
    skill_rating integer NOT NULL,
    join_time timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    status character varying(20) DEFAULT 'WAITING'::character varying NOT NULL,
    game_id bigint,
    CONSTRAINT chk_qe_status CHECK (((status)::text = ANY ((ARRAY['WAITING'::character varying, 'MATCHED'::character varying, 'CANCELLED'::character varying, 'TIMEOUT'::character varying])::text[])))
);


--
-- Name: queue_entries_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.queue_entries_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: queue_entries_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.queue_entries_id_seq OWNED BY public.queue_entries.id;


--
-- Name: ranking_history; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ranking_history (
    id bigint NOT NULL,
    user_id bigint NOT NULL,
    game_id bigint NOT NULL,
    points_earned integer NOT NULL,
    league_before character varying(10) NOT NULL,
    league_after character varying(10) NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: ranking_history_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.ranking_history_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: ranking_history_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.ranking_history_id_seq OWNED BY public.ranking_history.id;


--
-- Name: refresh_tokens; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.refresh_tokens (
    id bigint NOT NULL,
    user_id bigint NOT NULL,
    token_hash character varying(255) NOT NULL,
    expires_at timestamp without time zone NOT NULL,
    revoked_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    revocation_reason character varying(50),
    access_jti character varying(36)
);


--
-- Name: refresh_tokens_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.refresh_tokens_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: refresh_tokens_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.refresh_tokens_id_seq OWNED BY public.refresh_tokens.id;


--
-- Name: skill_ratings_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.skill_ratings_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: skill_ratings_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.skill_ratings_id_seq OWNED BY public.skill_ratings.id;


--
-- Name: trusted_ips; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.trusted_ips (
    id bigint NOT NULL,
    user_id bigint NOT NULL,
    ip_address character varying(45) NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    last_used_at timestamp without time zone DEFAULT now() NOT NULL,
    expires_at timestamp without time zone NOT NULL
);


--
-- Name: trusted_ips_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.trusted_ips_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: trusted_ips_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.trusted_ips_id_seq OWNED BY public.trusted_ips.id;


--
-- Name: two_factor_challenges; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.two_factor_challenges (
    id bigint NOT NULL,
    user_id bigint NOT NULL,
    token_hash character varying(255) NOT NULL,
    code_hash character varying(255) NOT NULL,
    expires_at timestamp without time zone NOT NULL,
    attempts_count integer DEFAULT 0 NOT NULL,
    blocked_until timestamp without time zone,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: two_factor_challenges_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.two_factor_challenges_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: two_factor_challenges_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.two_factor_challenges_id_seq OWNED BY public.two_factor_challenges.id;


--
-- Name: user_booster_packs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_booster_packs (
    id bigint NOT NULL,
    user_id bigint NOT NULL,
    booster_pack_id bigint NOT NULL,
    obtained_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    opened_at timestamp without time zone,
    obtained_from character varying(50)
);


--
-- Name: user_booster_packs_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.user_booster_packs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: user_booster_packs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.user_booster_packs_id_seq OWNED BY public.user_booster_packs.id;


--
-- Name: user_collectible_cards; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_collectible_cards (
    id bigint NOT NULL,
    user_id bigint NOT NULL,
    collectible_card_id bigint NOT NULL,
    obtained_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: user_collectible_cards_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.user_collectible_cards_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: user_collectible_cards_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.user_collectible_cards_id_seq OWNED BY public.user_collectible_cards.id;


--
-- Name: user_collection; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_collection (
    id bigint NOT NULL,
    user_id bigint NOT NULL,
    card_id character varying(20) NOT NULL,
    quantity integer DEFAULT 1 NOT NULL,
    obtained_date timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT chk_uc_qty CHECK ((quantity > 0))
);


--
-- Name: user_collection_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.user_collection_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: user_collection_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.user_collection_id_seq OWNED BY public.user_collection.id;


--
-- Name: user_collection_stats; Type: MATERIALIZED VIEW; Schema: public; Owner: -
--

CREATE MATERIALIZED VIEW public.user_collection_stats AS
 SELECT uc.user_id,
    count(DISTINCT uc.card_id) AS unique_cards,
    sum(uc.quantity) AS total_cards,
    count(DISTINCT
        CASE
            WHEN ((c.rarity)::text = 'Common'::text) THEN uc.card_id
            ELSE NULL::character varying
        END) AS common_count,
    count(DISTINCT
        CASE
            WHEN ((c.rarity)::text = 'Uncommon'::text) THEN uc.card_id
            ELSE NULL::character varying
        END) AS uncommon_count,
    count(DISTINCT
        CASE
            WHEN ((c.rarity)::text = 'Rare'::text) THEN uc.card_id
            ELSE NULL::character varying
        END) AS rare_count,
    count(DISTINCT
        CASE
            WHEN ((c.rarity)::text = 'Rare Holo'::text) THEN uc.card_id
            ELSE NULL::character varying
        END) AS rare_holo_count,
    count(DISTINCT
        CASE
            WHEN ((c.rarity)::text = 'Rare Holo EX'::text) THEN uc.card_id
            ELSE NULL::character varying
        END) AS rare_holo_ex_count,
    count(DISTINCT
        CASE
            WHEN ((c.rarity)::text = 'Rare Ultra'::text) THEN uc.card_id
            ELSE NULL::character varying
        END) AS rare_ultra_count
   FROM (public.user_collection uc
     JOIN public.cards_catalog c ON (((uc.card_id)::text = (c.id)::text)))
  GROUP BY uc.user_id
  WITH NO DATA;


--
-- Name: user_oauth_accounts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_oauth_accounts (
    id bigint NOT NULL,
    user_id bigint NOT NULL,
    provider character varying(20) NOT NULL,
    provider_id character varying(255) NOT NULL,
    email character varying(100),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT chk_oauth_provider CHECK (((provider)::text = ANY ((ARRAY['google'::character varying, 'github'::character varying, 'GOOGLE'::character varying, 'GITHUB'::character varying])::text[])))
);


--
-- Name: user_oauth_accounts_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.user_oauth_accounts_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: user_oauth_accounts_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.user_oauth_accounts_id_seq OWNED BY public.user_oauth_accounts.id;


--
-- Name: users_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.users_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: users_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.users_id_seq OWNED BY public.users.id;


--
-- Name: wallet_transactions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.wallet_transactions (
    id bigint NOT NULL,
    user_id bigint NOT NULL,
    delta bigint NOT NULL,
    reason character varying(30) NOT NULL,
    ref_table character varying(40),
    ref_id bigint,
    balance_after bigint NOT NULL,
    description text,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT chk_wt_balance_nonneg CHECK ((balance_after >= 0)),
    CONSTRAINT chk_wt_delta_nonzero CHECK ((delta <> 0)),
    CONSTRAINT chk_wt_reason CHECK (((reason)::text = ANY ((ARRAY['PURCHASE'::character varying, 'PACK_PURCHASE'::character varying, 'MATCH_REWARD'::character varying, 'DAILY_REWARD'::character varying, 'PROMO'::character varying, 'REFUND'::character varying, 'ADMIN_ADJUST'::character varying, 'MP_PURCHASE'::character varying])::text[])))
);


--
-- Name: wallet_transactions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.wallet_transactions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: wallet_transactions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.wallet_transactions_id_seq OWNED BY public.wallet_transactions.id;


--
-- Name: weekly_active_pokemon_usage; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.weekly_active_pokemon_usage (
    week_start date NOT NULL,
    week_end date NOT NULL,
    card_id character varying(20) NOT NULL,
    uses bigint DEFAULT 0 NOT NULL,
    calculated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: attack_effects id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attack_effects ALTER COLUMN id SET DEFAULT nextval('public.attack_effects_id_seq'::regclass);


--
-- Name: booster_pack_cards id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.booster_pack_cards ALTER COLUMN id SET DEFAULT nextval('public.booster_pack_cards_id_seq'::regclass);


--
-- Name: booster_packs id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.booster_packs ALTER COLUMN id SET DEFAULT nextval('public.booster_packs_id_seq'::regclass);


--
-- Name: collectible_cards id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.collectible_cards ALTER COLUMN id SET DEFAULT nextval('public.collectible_cards_id_seq'::regclass);


--
-- Name: deck_cards id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.deck_cards ALTER COLUMN id SET DEFAULT nextval('public.deck_cards_id_seq'::regclass);


--
-- Name: decks id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.decks ALTER COLUMN id SET DEFAULT nextval('public.decks_id_seq'::regclass);


--
-- Name: direct_messages id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.direct_messages ALTER COLUMN id SET DEFAULT nextval('public.direct_messages_id_seq'::regclass);


--
-- Name: email_verifications id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.email_verifications ALTER COLUMN id SET DEFAULT nextval('public.email_verifications_id_seq'::regclass);


--
-- Name: experience_transactions id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.experience_transactions ALTER COLUMN id SET DEFAULT nextval('public.experience_transactions_id_seq'::regclass);


--
-- Name: friendships id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.friendships ALTER COLUMN id SET DEFAULT nextval('public.friendships_id_seq'::regclass);


--
-- Name: game_chat_messages id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_chat_messages ALTER COLUMN id SET DEFAULT nextval('public.game_chat_messages_id_seq'::regclass);


--
-- Name: game_events id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_events ALTER COLUMN id SET DEFAULT nextval('public.game_events_id_seq'::regclass);


--
-- Name: game_room_players id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_room_players ALTER COLUMN id SET DEFAULT nextval('public.game_room_players_id_seq'::regclass);


--
-- Name: game_rooms id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_rooms ALTER COLUMN id SET DEFAULT nextval('public.game_rooms_id_seq'::regclass);


--
-- Name: game_state_snapshots id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_state_snapshots ALTER COLUMN id SET DEFAULT nextval('public.game_state_snapshots_id_seq'::regclass);


--
-- Name: games id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.games ALTER COLUMN id SET DEFAULT nextval('public.games_id_seq'::regclass);


--
-- Name: login_events id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.login_events ALTER COLUMN id SET DEFAULT nextval('public.login_events_id_seq'::regclass);


--
-- Name: mp_payments id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mp_payments ALTER COLUMN id SET DEFAULT nextval('public.mp_payments_id_seq'::regclass);


--
-- Name: news_posts id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.news_posts ALTER COLUMN id SET DEFAULT nextval('public.news_posts_id_seq'::regclass);


--
-- Name: password_resets id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.password_resets ALTER COLUMN id SET DEFAULT nextval('public.password_resets_id_seq'::regclass);


--
-- Name: payment_records id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_records ALTER COLUMN id SET DEFAULT nextval('public.payment_records_id_seq'::regclass);


--
-- Name: payment_webhooks_log id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_webhooks_log ALTER COLUMN id SET DEFAULT nextval('public.payment_webhooks_log_id_seq'::regclass);


--
-- Name: queue_entries id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.queue_entries ALTER COLUMN id SET DEFAULT nextval('public.queue_entries_id_seq'::regclass);


--
-- Name: ranking_history id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ranking_history ALTER COLUMN id SET DEFAULT nextval('public.ranking_history_id_seq'::regclass);


--
-- Name: refresh_tokens id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.refresh_tokens ALTER COLUMN id SET DEFAULT nextval('public.refresh_tokens_id_seq'::regclass);


--
-- Name: skill_ratings id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.skill_ratings ALTER COLUMN id SET DEFAULT nextval('public.skill_ratings_id_seq'::regclass);


--
-- Name: trusted_ips id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.trusted_ips ALTER COLUMN id SET DEFAULT nextval('public.trusted_ips_id_seq'::regclass);


--
-- Name: two_factor_challenges id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.two_factor_challenges ALTER COLUMN id SET DEFAULT nextval('public.two_factor_challenges_id_seq'::regclass);


--
-- Name: user_booster_packs id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_booster_packs ALTER COLUMN id SET DEFAULT nextval('public.user_booster_packs_id_seq'::regclass);


--
-- Name: user_collectible_cards id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_collectible_cards ALTER COLUMN id SET DEFAULT nextval('public.user_collectible_cards_id_seq'::regclass);


--
-- Name: user_collection id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_collection ALTER COLUMN id SET DEFAULT nextval('public.user_collection_id_seq'::regclass);


--
-- Name: user_oauth_accounts id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_oauth_accounts ALTER COLUMN id SET DEFAULT nextval('public.user_oauth_accounts_id_seq'::regclass);


--
-- Name: users id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users ALTER COLUMN id SET DEFAULT nextval('public.users_id_seq'::regclass);


--
-- Name: wallet_transactions id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wallet_transactions ALTER COLUMN id SET DEFAULT nextval('public.wallet_transactions_id_seq'::regclass);


--
-- Name: attack_effects attack_effects_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attack_effects
    ADD CONSTRAINT attack_effects_pkey PRIMARY KEY (id);


--
-- Name: booster_pack_cards booster_pack_cards_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.booster_pack_cards
    ADD CONSTRAINT booster_pack_cards_pkey PRIMARY KEY (id);


--
-- Name: booster_packs booster_packs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.booster_packs
    ADD CONSTRAINT booster_packs_pkey PRIMARY KEY (id);


--
-- Name: cards_catalog cards_catalog_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cards_catalog
    ADD CONSTRAINT cards_catalog_pkey PRIMARY KEY (id);


--
-- Name: coin_packages coin_packages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coin_packages
    ADD CONSTRAINT coin_packages_pkey PRIMARY KEY (id);


--
-- Name: collectible_cards collectible_cards_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.collectible_cards
    ADD CONSTRAINT collectible_cards_pkey PRIMARY KEY (id);


--
-- Name: deck_cards deck_cards_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.deck_cards
    ADD CONSTRAINT deck_cards_pkey PRIMARY KEY (id);


--
-- Name: decks decks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.decks
    ADD CONSTRAINT decks_pkey PRIMARY KEY (id);


--
-- Name: direct_messages direct_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.direct_messages
    ADD CONSTRAINT direct_messages_pkey PRIMARY KEY (id);


--
-- Name: email_verifications email_verifications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.email_verifications
    ADD CONSTRAINT email_verifications_pkey PRIMARY KEY (id);


--
-- Name: email_verifications email_verifications_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.email_verifications
    ADD CONSTRAINT email_verifications_user_id_key UNIQUE (user_id);


--
-- Name: experience_transactions experience_transactions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.experience_transactions
    ADD CONSTRAINT experience_transactions_pkey PRIMARY KEY (id);


--
-- Name: flyway_schema_history flyway_schema_history_pk; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.flyway_schema_history
    ADD CONSTRAINT flyway_schema_history_pk PRIMARY KEY (installed_rank);


--
-- Name: friendships friendships_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.friendships
    ADD CONSTRAINT friendships_pkey PRIMARY KEY (id);


--
-- Name: game_chat_messages game_chat_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_chat_messages
    ADD CONSTRAINT game_chat_messages_pkey PRIMARY KEY (id);


--
-- Name: game_events game_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_events
    ADD CONSTRAINT game_events_pkey PRIMARY KEY (id);


--
-- Name: game_room_players game_room_players_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_room_players
    ADD CONSTRAINT game_room_players_pkey PRIMARY KEY (id);


--
-- Name: game_rooms game_rooms_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_rooms
    ADD CONSTRAINT game_rooms_pkey PRIMARY KEY (id);


--
-- Name: game_rooms game_rooms_room_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_rooms
    ADD CONSTRAINT game_rooms_room_code_key UNIQUE (room_code);


--
-- Name: game_state_snapshots game_state_snapshots_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_state_snapshots
    ADD CONSTRAINT game_state_snapshots_pkey PRIMARY KEY (id);


--
-- Name: games games_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.games
    ADD CONSTRAINT games_pkey PRIMARY KEY (id);


--
-- Name: login_events login_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.login_events
    ADD CONSTRAINT login_events_pkey PRIMARY KEY (id);


--
-- Name: mp_payments mp_payments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mp_payments
    ADD CONSTRAINT mp_payments_pkey PRIMARY KEY (id);


--
-- Name: news_posts news_posts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.news_posts
    ADD CONSTRAINT news_posts_pkey PRIMARY KEY (id);


--
-- Name: password_resets password_resets_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.password_resets
    ADD CONSTRAINT password_resets_pkey PRIMARY KEY (id);


--
-- Name: password_resets password_resets_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.password_resets
    ADD CONSTRAINT password_resets_user_id_key UNIQUE (user_id);


--
-- Name: payment_records payment_records_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_records
    ADD CONSTRAINT payment_records_pkey PRIMARY KEY (id);


--
-- Name: payment_webhooks_log payment_webhooks_log_mp_event_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_webhooks_log
    ADD CONSTRAINT payment_webhooks_log_mp_event_id_key UNIQUE (mp_event_id);


--
-- Name: payment_webhooks_log payment_webhooks_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_webhooks_log
    ADD CONSTRAINT payment_webhooks_log_pkey PRIMARY KEY (id);


--
-- Name: queue_entries queue_entries_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.queue_entries
    ADD CONSTRAINT queue_entries_pkey PRIMARY KEY (id);


--
-- Name: ranking_history ranking_history_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ranking_history
    ADD CONSTRAINT ranking_history_pkey PRIMARY KEY (id);


--
-- Name: refresh_tokens refresh_tokens_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.refresh_tokens
    ADD CONSTRAINT refresh_tokens_pkey PRIMARY KEY (id);


--
-- Name: skill_ratings skill_ratings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.skill_ratings
    ADD CONSTRAINT skill_ratings_pkey PRIMARY KEY (id);


--
-- Name: skill_ratings skill_ratings_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.skill_ratings
    ADD CONSTRAINT skill_ratings_user_id_key UNIQUE (user_id);


--
-- Name: trusted_ips trusted_ips_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.trusted_ips
    ADD CONSTRAINT trusted_ips_pkey PRIMARY KEY (id);


--
-- Name: two_factor_challenges two_factor_challenges_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.two_factor_challenges
    ADD CONSTRAINT two_factor_challenges_pkey PRIMARY KEY (id);


--
-- Name: attack_effects uq_attack_effect; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attack_effects
    ADD CONSTRAINT uq_attack_effect UNIQUE (card_id, attack_name, effect_type);


--
-- Name: deck_cards uq_deck_card; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.deck_cards
    ADD CONSTRAINT uq_deck_card UNIQUE (deck_id, card_id);


--
-- Name: experience_transactions uq_experience_transaction_user_game; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.experience_transactions
    ADD CONSTRAINT uq_experience_transaction_user_game UNIQUE (user_id, game_id);


--
-- Name: friendships uq_friendship; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.friendships
    ADD CONSTRAINT uq_friendship UNIQUE (requester_id, receiver_id);


--
-- Name: game_room_players uq_grp_room_user; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_room_players
    ADD CONSTRAINT uq_grp_room_user UNIQUE (room_id, user_id);


--
-- Name: payment_records uq_mp_txn; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_records
    ADD CONSTRAINT uq_mp_txn UNIQUE (mp_transaction_id);


--
-- Name: user_oauth_accounts uq_oauth_provider; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_oauth_accounts
    ADD CONSTRAINT uq_oauth_provider UNIQUE (provider, provider_id);


--
-- Name: user_collection uq_user_card; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_collection
    ADD CONSTRAINT uq_user_card UNIQUE (user_id, card_id);


--
-- Name: user_booster_packs user_booster_packs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_booster_packs
    ADD CONSTRAINT user_booster_packs_pkey PRIMARY KEY (id);


--
-- Name: user_collectible_cards user_collectible_cards_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_collectible_cards
    ADD CONSTRAINT user_collectible_cards_pkey PRIMARY KEY (id);


--
-- Name: user_collection user_collection_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_collection
    ADD CONSTRAINT user_collection_pkey PRIMARY KEY (id);


--
-- Name: user_oauth_accounts user_oauth_accounts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_oauth_accounts
    ADD CONSTRAINT user_oauth_accounts_pkey PRIMARY KEY (id);


--
-- Name: users users_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_key UNIQUE (email);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: users users_username_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_username_key UNIQUE (username);


--
-- Name: wallet_transactions wallet_transactions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wallet_transactions
    ADD CONSTRAINT wallet_transactions_pkey PRIMARY KEY (id);


--
-- Name: weekly_active_pokemon_usage weekly_active_pokemon_usage_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.weekly_active_pokemon_usage
    ADD CONSTRAINT weekly_active_pokemon_usage_pkey PRIMARY KEY (week_start, card_id);


--
-- Name: flyway_schema_history_s_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX flyway_schema_history_s_idx ON public.flyway_schema_history USING btree (success);


--
-- Name: idx_2fa_token_hash; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_2fa_token_hash ON public.two_factor_challenges USING btree (token_hash);


--
-- Name: idx_2fa_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_2fa_user_id ON public.two_factor_challenges USING btree (user_id);


--
-- Name: idx_attack_effects_lookup; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_attack_effects_lookup ON public.attack_effects USING btree (card_id, attack_name, effect_type);


--
-- Name: idx_bpc_pack_rarity; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_bpc_pack_rarity ON public.booster_pack_cards USING btree (booster_pack_id, rarity);


--
-- Name: idx_cards_name_search; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_cards_name_search ON public.cards_catalog USING gin (to_tsvector('english'::regconfig, (name)::text));


--
-- Name: idx_cards_rarity; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_cards_rarity ON public.cards_catalog USING btree (rarity);


--
-- Name: idx_cards_subtypes; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_cards_subtypes ON public.cards_catalog USING gin (subtypes);


--
-- Name: idx_cards_supertype; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_cards_supertype ON public.cards_catalog USING btree (supertype);


--
-- Name: idx_cards_types; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_cards_types ON public.cards_catalog USING gin (types);


--
-- Name: idx_cm_game; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_cm_game ON public.game_chat_messages USING btree (game_id, created_at);


--
-- Name: idx_dc_deck_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_dc_deck_id ON public.deck_cards USING btree (deck_id);


--
-- Name: idx_decks_starter; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_decks_starter ON public.decks USING btree (is_starter);


--
-- Name: idx_decks_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_decks_user_id ON public.decks USING btree (user_id);


--
-- Name: idx_dm_friendship_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_dm_friendship_created ON public.direct_messages USING btree (friendship_id, created_at);


--
-- Name: idx_dm_unread; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_dm_unread ON public.direct_messages USING btree (friendship_id, sender_id, read_at);


--
-- Name: idx_ev_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ev_user_id ON public.email_verifications USING btree (user_id);


--
-- Name: idx_experience_transactions_user_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_experience_transactions_user_created ON public.experience_transactions USING btree (user_id, created_at);


--
-- Name: idx_fs_receiver; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_fs_receiver ON public.friendships USING btree (receiver_id, status);


--
-- Name: idx_fs_requester; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_fs_requester ON public.friendships USING btree (requester_id, status);


--
-- Name: idx_g_awaiting_replacement; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_g_awaiting_replacement ON public.games USING btree (replacement_deadline_at) WHERE (awaiting_replacement = true);


--
-- Name: idx_g_disconnect; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_g_disconnect ON public.games USING btree (disconnect_started_at) WHERE (disconnect_started_at IS NOT NULL);


--
-- Name: idx_g_end_reason; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_g_end_reason ON public.games USING btree (end_reason) WHERE (end_reason IS NOT NULL);


--
-- Name: idx_g_next_timeout; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_g_next_timeout ON public.games USING btree (next_timeout_at) WHERE (((status)::text = 'ACTIVE'::text) AND (next_timeout_at IS NOT NULL));


--
-- Name: idx_g_p1; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_g_p1 ON public.games USING btree (player1_id);


--
-- Name: idx_g_p1_history; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_g_p1_history ON public.games USING btree (player1_id, status, ended_at DESC) WHERE ((status)::text = ANY ((ARRAY['FINISHED'::character varying, 'ABANDONED'::character varying])::text[]));


--
-- Name: idx_g_p2; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_g_p2 ON public.games USING btree (player2_id);


--
-- Name: idx_g_p2_history; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_g_p2_history ON public.games USING btree (player2_id, status, ended_at DESC) WHERE ((status)::text = ANY ((ARRAY['FINISHED'::character varying, 'ABANDONED'::character varying])::text[]));


--
-- Name: idx_g_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_g_status ON public.games USING btree (status);


--
-- Name: idx_g_turn_deadline; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_g_turn_deadline ON public.games USING btree (turn_deadline_at) WHERE (((status)::text = 'ACTIVE'::text) AND (turn_deadline_at IS NOT NULL));


--
-- Name: idx_g_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_g_type ON public.games USING btree (match_type);


--
-- Name: idx_ge_game; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ge_game ON public.game_events USING btree (game_id);


--
-- Name: idx_ge_game_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ge_game_type ON public.game_events USING btree (game_id, event_type);


--
-- Name: idx_gr_code; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_gr_code ON public.game_rooms USING btree (room_code);


--
-- Name: idx_gr_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_gr_status ON public.game_rooms USING btree (status);


--
-- Name: idx_grp_room; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_grp_room ON public.game_room_players USING btree (room_id);


--
-- Name: idx_lb_user; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_lb_user ON public.leaderboard USING btree (user_id);


--
-- Name: idx_login_events_logged_in_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_login_events_logged_in_at ON public.login_events USING btree (logged_in_at DESC);


--
-- Name: idx_login_events_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_login_events_user_id ON public.login_events USING btree (user_id);


--
-- Name: idx_mp_payments_mp_payment_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_mp_payments_mp_payment_id ON public.mp_payments USING btree (mp_payment_id);


--
-- Name: idx_mp_payments_preference_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_mp_payments_preference_id ON public.mp_payments USING btree (mp_preference_id);


--
-- Name: idx_mp_payments_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_mp_payments_user_id ON public.mp_payments USING btree (user_id);


--
-- Name: idx_news_category; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_news_category ON public.news_posts USING btree (category);


--
-- Name: idx_news_published; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_news_published ON public.news_posts USING btree (published_at DESC);


--
-- Name: idx_oauth_lookup; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_oauth_lookup ON public.user_oauth_accounts USING btree (provider, provider_id);


--
-- Name: idx_oauth_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_oauth_user ON public.user_oauth_accounts USING btree (user_id);


--
-- Name: idx_pay_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pay_status ON public.payment_records USING btree (status);


--
-- Name: idx_pay_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pay_user ON public.payment_records USING btree (user_id);


--
-- Name: idx_qe_skill; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_qe_skill ON public.queue_entries USING btree (skill_rating);


--
-- Name: idx_qe_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_qe_status ON public.queue_entries USING btree (status);


--
-- Name: idx_qe_user_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_qe_user_status ON public.queue_entries USING btree (user_id, status);


--
-- Name: idx_qe_user_status_join; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_qe_user_status_join ON public.queue_entries USING btree (user_id, status, join_time DESC);


--
-- Name: idx_rh_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rh_user ON public.ranking_history USING btree (user_id);


--
-- Name: idx_rt_token_hash; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rt_token_hash ON public.refresh_tokens USING btree (token_hash);


--
-- Name: idx_rt_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rt_user_id ON public.refresh_tokens USING btree (user_id);


--
-- Name: idx_sr_rating; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sr_rating ON public.skill_ratings USING btree (current_rating DESC);


--
-- Name: idx_ss_game; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ss_game ON public.game_state_snapshots USING btree (game_id);


--
-- Name: idx_ss_game_turn; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ss_game_turn ON public.game_state_snapshots USING btree (game_id, turn_number);


--
-- Name: idx_trusted_ips_expires; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_trusted_ips_expires ON public.trusted_ips USING btree (expires_at);


--
-- Name: idx_trusted_ips_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_trusted_ips_user_id ON public.trusted_ips USING btree (user_id);


--
-- Name: idx_trusted_ips_user_ip; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_trusted_ips_user_ip ON public.trusted_ips USING btree (user_id, ip_address);


--
-- Name: idx_ubp_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ubp_user ON public.user_booster_packs USING btree (user_id);


--
-- Name: idx_uc_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_uc_user ON public.user_collection USING btree (user_id);


--
-- Name: idx_ucs_user; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_ucs_user ON public.user_collection_stats USING btree (user_id);


--
-- Name: idx_user_collectible_cards_card_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_collectible_cards_card_id ON public.user_collectible_cards USING btree (collectible_card_id);


--
-- Name: idx_user_collectible_cards_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_collectible_cards_user_id ON public.user_collectible_cards USING btree (user_id);


--
-- Name: idx_users_email; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_users_email ON public.users USING btree (email);


--
-- Name: idx_users_league; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_users_league ON public.users USING btree (league);


--
-- Name: idx_users_ranking_points; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_users_ranking_points ON public.users USING btree (ranking_points DESC);


--
-- Name: idx_users_skill_rating; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_users_skill_rating ON public.users USING btree (skill_rating DESC);


--
-- Name: idx_users_username; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_users_username ON public.users USING btree (username);


--
-- Name: idx_weekly_active_pokemon_usage_top; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_weekly_active_pokemon_usage_top ON public.weekly_active_pokemon_usage USING btree (week_start, uses DESC, card_id);


--
-- Name: idx_wh_event; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wh_event ON public.payment_webhooks_log USING btree (mp_event_id);


--
-- Name: idx_wt_reason; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wt_reason ON public.wallet_transactions USING btree (reason);


--
-- Name: idx_wt_ref; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wt_ref ON public.wallet_transactions USING btree (ref_table, ref_id) WHERE (ref_table IS NOT NULL);


--
-- Name: idx_wt_user_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wt_user_created ON public.wallet_transactions USING btree (user_id, created_at DESC);


--
-- Name: uq_games_room_code; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_games_room_code ON public.games USING btree (room_code);


--
-- Name: experience_transactions experience_transactions_game_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.experience_transactions
    ADD CONSTRAINT experience_transactions_game_id_fkey FOREIGN KEY (game_id) REFERENCES public.games(id);


--
-- Name: experience_transactions experience_transactions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.experience_transactions
    ADD CONSTRAINT experience_transactions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: two_factor_challenges fk_2fa_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.two_factor_challenges
    ADD CONSTRAINT fk_2fa_user FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: attack_effects fk_attack_effect_card; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attack_effects
    ADD CONSTRAINT fk_attack_effect_card FOREIGN KEY (card_id) REFERENCES public.cards_catalog(id) ON DELETE CASCADE;


--
-- Name: booster_pack_cards fk_bpc_card; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.booster_pack_cards
    ADD CONSTRAINT fk_bpc_card FOREIGN KEY (card_id) REFERENCES public.cards_catalog(id) ON DELETE RESTRICT;


--
-- Name: booster_pack_cards fk_bpc_pack; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.booster_pack_cards
    ADD CONSTRAINT fk_bpc_pack FOREIGN KEY (booster_pack_id) REFERENCES public.booster_packs(id) ON DELETE CASCADE;


--
-- Name: game_chat_messages fk_cm_game; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_chat_messages
    ADD CONSTRAINT fk_cm_game FOREIGN KEY (game_id) REFERENCES public.games(id) ON DELETE CASCADE;


--
-- Name: game_chat_messages fk_cm_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_chat_messages
    ADD CONSTRAINT fk_cm_user FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: deck_cards fk_dc_card; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.deck_cards
    ADD CONSTRAINT fk_dc_card FOREIGN KEY (card_id) REFERENCES public.cards_catalog(id) ON DELETE RESTRICT;


--
-- Name: deck_cards fk_dc_deck; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.deck_cards
    ADD CONSTRAINT fk_dc_deck FOREIGN KEY (deck_id) REFERENCES public.decks(id) ON DELETE CASCADE;


--
-- Name: decks fk_decks_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.decks
    ADD CONSTRAINT fk_decks_user FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: direct_messages fk_dm_friendship; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.direct_messages
    ADD CONSTRAINT fk_dm_friendship FOREIGN KEY (friendship_id) REFERENCES public.friendships(id) ON DELETE CASCADE;


--
-- Name: direct_messages fk_dm_sender; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.direct_messages
    ADD CONSTRAINT fk_dm_sender FOREIGN KEY (sender_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: email_verifications fk_emailverif_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.email_verifications
    ADD CONSTRAINT fk_emailverif_user FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: friendships fk_fs_receiver; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.friendships
    ADD CONSTRAINT fk_fs_receiver FOREIGN KEY (receiver_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: friendships fk_fs_requester; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.friendships
    ADD CONSTRAINT fk_fs_requester FOREIGN KEY (requester_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: games fk_g_disc; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.games
    ADD CONSTRAINT fk_g_disc FOREIGN KEY (disconnected_player_id) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: games fk_g_p1; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.games
    ADD CONSTRAINT fk_g_p1 FOREIGN KEY (player1_id) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: games fk_g_p1_deck; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.games
    ADD CONSTRAINT fk_g_p1_deck FOREIGN KEY (player1_deck_id) REFERENCES public.decks(id) ON DELETE RESTRICT;


--
-- Name: games fk_g_p2; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.games
    ADD CONSTRAINT fk_g_p2 FOREIGN KEY (player2_id) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: games fk_g_p2_deck; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.games
    ADD CONSTRAINT fk_g_p2_deck FOREIGN KEY (player2_deck_id) REFERENCES public.decks(id) ON DELETE RESTRICT;


--
-- Name: games fk_g_winner; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.games
    ADD CONSTRAINT fk_g_winner FOREIGN KEY (winner_id) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: game_events fk_ge_game; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_events
    ADD CONSTRAINT fk_ge_game FOREIGN KEY (game_id) REFERENCES public.games(id) ON DELETE CASCADE;


--
-- Name: game_rooms fk_gr_creator; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_rooms
    ADD CONSTRAINT fk_gr_creator FOREIGN KEY (creator_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: game_rooms fk_gr_game; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_rooms
    ADD CONSTRAINT fk_gr_game FOREIGN KEY (game_id) REFERENCES public.games(id) ON DELETE SET NULL;


--
-- Name: game_room_players fk_grp_deck; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_room_players
    ADD CONSTRAINT fk_grp_deck FOREIGN KEY (deck_id) REFERENCES public.decks(id) ON DELETE RESTRICT;


--
-- Name: game_room_players fk_grp_room; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_room_players
    ADD CONSTRAINT fk_grp_room FOREIGN KEY (room_id) REFERENCES public.game_rooms(id) ON DELETE CASCADE;


--
-- Name: game_room_players fk_grp_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_room_players
    ADD CONSTRAINT fk_grp_user FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: news_posts fk_news_author; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.news_posts
    ADD CONSTRAINT fk_news_author FOREIGN KEY (author_id) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: user_oauth_accounts fk_oauth_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_oauth_accounts
    ADD CONSTRAINT fk_oauth_user FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: password_resets fk_passwordreset_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.password_resets
    ADD CONSTRAINT fk_passwordreset_user FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: payment_records fk_pay_pack; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_records
    ADD CONSTRAINT fk_pay_pack FOREIGN KEY (booster_pack_id) REFERENCES public.booster_packs(id) ON DELETE RESTRICT;


--
-- Name: payment_records fk_pay_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_records
    ADD CONSTRAINT fk_pay_user FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: queue_entries fk_qe_deck; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.queue_entries
    ADD CONSTRAINT fk_qe_deck FOREIGN KEY (deck_id) REFERENCES public.decks(id) ON DELETE RESTRICT;


--
-- Name: queue_entries fk_qe_game; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.queue_entries
    ADD CONSTRAINT fk_qe_game FOREIGN KEY (game_id) REFERENCES public.games(id) ON DELETE SET NULL;


--
-- Name: queue_entries fk_qe_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.queue_entries
    ADD CONSTRAINT fk_qe_user FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: refresh_tokens fk_refresh_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.refresh_tokens
    ADD CONSTRAINT fk_refresh_user FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: ranking_history fk_rh_game; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ranking_history
    ADD CONSTRAINT fk_rh_game FOREIGN KEY (game_id) REFERENCES public.games(id) ON DELETE RESTRICT;


--
-- Name: ranking_history fk_rh_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ranking_history
    ADD CONSTRAINT fk_rh_user FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: skill_ratings fk_sr_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.skill_ratings
    ADD CONSTRAINT fk_sr_user FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: game_state_snapshots fk_ss_game; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.game_state_snapshots
    ADD CONSTRAINT fk_ss_game FOREIGN KEY (game_id) REFERENCES public.games(id) ON DELETE CASCADE;


--
-- Name: user_booster_packs fk_ubp_pack; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_booster_packs
    ADD CONSTRAINT fk_ubp_pack FOREIGN KEY (booster_pack_id) REFERENCES public.booster_packs(id) ON DELETE RESTRICT;


--
-- Name: user_booster_packs fk_ubp_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_booster_packs
    ADD CONSTRAINT fk_ubp_user FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: user_collection fk_uc_card; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_collection
    ADD CONSTRAINT fk_uc_card FOREIGN KEY (card_id) REFERENCES public.cards_catalog(id) ON DELETE RESTRICT;


--
-- Name: user_collection fk_uc_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_collection
    ADD CONSTRAINT fk_uc_user FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: weekly_active_pokemon_usage fk_weekly_active_pokemon_usage_card; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.weekly_active_pokemon_usage
    ADD CONSTRAINT fk_weekly_active_pokemon_usage_card FOREIGN KEY (card_id) REFERENCES public.cards_catalog(id) ON DELETE RESTRICT;


--
-- Name: wallet_transactions fk_wt_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wallet_transactions
    ADD CONSTRAINT fk_wt_user FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: login_events login_events_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.login_events
    ADD CONSTRAINT login_events_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: mp_payments mp_payments_coin_package_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mp_payments
    ADD CONSTRAINT mp_payments_coin_package_id_fkey FOREIGN KEY (coin_package_id) REFERENCES public.coin_packages(id);


--
-- Name: trusted_ips trusted_ips_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.trusted_ips
    ADD CONSTRAINT trusted_ips_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: user_collectible_cards user_collectible_cards_collectible_card_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_collectible_cards
    ADD CONSTRAINT user_collectible_cards_collectible_card_id_fkey FOREIGN KEY (collectible_card_id) REFERENCES public.collectible_cards(id);


--
-- Name: user_collectible_cards user_collectible_cards_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_collectible_cards
    ADD CONSTRAINT user_collectible_cards_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- PostgreSQL database dump complete
--

\unrestrict pILlDxBfBhctREQ57OeJgJeJFgxYBkigBBSaKiqwiMd3ipSS9W1Nn2j2v0rhhJI

