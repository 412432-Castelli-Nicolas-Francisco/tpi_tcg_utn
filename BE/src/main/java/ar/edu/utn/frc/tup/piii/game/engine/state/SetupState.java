package ar.edu.utn.frc.tup.piii.game.engine.state;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.game.engine.ActivePokemonEventFactory;
import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameActionResult;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.model.CardMapper;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.InPlayPokemon;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.port.RandomizerPort;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

public class SetupState extends AbstractEmptyState {

    private static final int DECK_SIZE = 60;
    private static final int INITIAL_HAND_SIZE = 7;
    private static final int NORMAL_PRIZES = 6;
    private static final int SUDDEN_DEATH_PRIZES = 1;
    private static final int BENCH_LIMIT = 5;
    private static final int MULLIGAN_LIMIT = 30;
    /**
     * How long the opponent has to acknowledge a mulligan reveal before the BE auto-ACKs.
     * 30s is intentional: CLIENT_READY guarantees players are already watching when
     * the timer starts, so 30s is more than enough for any reasonable interaction.
     */
    static final long MULLIGAN_REVEAL_TIMEOUT_MS = 30_000L;

    private static final String CARD_DRAWN = "CARD_DRAWN";
    private static final String INITIAL_HAND_DEALT = "INITIAL_HAND_DEALT";
    private static final String MULLIGAN = "MULLIGAN";
    private static final String MULLIGAN_REVEAL = "MULLIGAN_REVEAL";
    private static final String PRIZES_SET = "PRIZES_SET";
    private static final String COIN_FLIP = "COIN_FLIP";
    private static final String GAME_START = "GAME_START";

    // Field names of the MULLIGAN_REVEAL event payload. Centralized here so the
    // single producer (publishMulliganReveal) and any future consumer/test stay
    // in sync; FE mirrors these in a typed interface.
    static final class MulliganRevealFields {
        static final String PLAYER_ID = "playerId";
        static final String MULLIGAN_COUNT = "mulliganCount";
        static final String HAND_CARDS = "handCards";
        static final String REVEAL_ID = "revealId";
        static final String DEADLINE_EPOCH_MS = "deadlineEpochMs";
        static final String TIMEOUT_MS = "timeoutMs";
        private MulliganRevealFields() {}
    }

    // Field name of the MULLIGAN_ACK inbound action's `extra` map.
    static final class MulliganAckFields {
        static final String REVEAL_ID = "revealId";
        private MulliganAckFields() {}
    }

    private final RandomizerPort randomizer;
    private final CardMapper cardMapper;

    public SetupState(RandomizerPort randomizer, CardMapper cardMapper) {
        this.randomizer = Objects.requireNonNull(randomizer, "randomizer is required");
        this.cardMapper = Objects.requireNonNull(cardMapper, "cardMapper is required");
    }

    @Override
    public void onEnter(GameContext context) {
        validateContext(context);
        prepareBoard(context, context.getPlayer1Id());
        prepareBoard(context, context.getPlayer2Id());
        drawInitialHand(context, context.getPlayer1Id());
        drawInitialHand(context, context.getPlayer2Id());
        publishInitialHandDealt(context, context.getPlayer1Id());
        publishInitialHandDealt(context, context.getPlayer2Id());
        resolveMulligans(context);
    }

    @Override
    public void handleAction(GameContext context, GameAction action) {
        if (action == null || action.type() == null) {
            fail(context, "Setup action is required");
            return;
        }
        if (action.playerId() == null) {
            fail(context, "Player id is required");
            return;
        }

        try {
            switch (action.type()) {
                case PLACE_ACTIVE -> placeActive(context, action);
                case PLACE_BENCH -> placeBench(context, action);
                case CONFIRM_SETUP -> confirmSetup(context, action.playerId());
                case MULLIGAN_ACK -> handleMulliganAck(context, action);
                case CLIENT_READY -> handleClientReady(context, action);
                default -> fail(context, "Action is not supported in SETUP");
            }
        } catch (IllegalArgumentException | IllegalStateException ex) {
            fail(context, ex.getMessage());
        }
    }

    @Override
    public String getName() {
        return "SETUP";
    }

    private void validateContext(GameContext context) {
        if (context.getBoard() == null) {
            throw new IllegalStateException("Game board is required for setup");
        }
        if (context.getCardLookup() == null || context.getCardLookup().isEmpty()) {
            throw new IllegalStateException("Card lookup is required for setup");
        }
        context.getPlayerBoard(context.getPlayer1Id());
        context.getPlayerBoard(context.getPlayer2Id());
    }

    private void prepareBoard(GameContext context, Long playerId) {
        PlayerBoard board = context.getPlayerBoard(playerId);
        if (board.getDeck() == null || board.getDeck().size() != DECK_SIZE) {
            throw new IllegalStateException("Deck must have exactly 60 cards");
        }

        board.setDeck(new ArrayList<>(board.getDeck()));
        randomizer.shuffle(board.getDeck());
        board.setHand(new ArrayList<>());
        board.setPrizes(new ArrayList<>());
        board.setDiscardPile(new ArrayList<>());
        board.setPrizesCount(0);
        board.setActive(null);
        board.setBench(new ArrayList<>());
        context.getSetupConfirmedPlayerIds().remove(playerId);
        context.getMulliganCounts().remove(playerId);
        if (context.getPendingMulliganReveals() != null) {
            context.getPendingMulliganReveals().remove(playerId);
        }
        context.getPrizesPlacedByPlayerId().put(playerId, false);
    }

    private void drawInitialHand(GameContext context, Long playerId) {
        drawCards(context, context.getPlayerBoard(playerId), INITIAL_HAND_SIZE, true);
    }

    /**
     * Public companion of the 7 private CARD_DRAWN events emitted during the
     * very first hand deal: lets both clients (player and opponent) drive the
     * initial-deal ceremony — the opponent can't observe the private draws.
     * Not emitted on mulligan redraws (those have their own ceremony).
     */
    private void publishInitialHandDealt(GameContext context, Long playerId) {
        context.enqueueEvent(GameEvent.builder()
            .eventType(INITIAL_HAND_DEALT)
            .gameId(context.getGameId())
            .payload(Map.of("playerId", playerId, "count", INITIAL_HAND_SIZE))
            .build());
    }

    private void resolveMulligans(GameContext context) {
        context.setSetupSubPhase(SetupSubPhase.INITIAL_DRAW);
        advanceMulligan(context);
    }

    /**
     * Checks whether any player still needs a mulligan. If yes, transitions to
     * AWAITING_CLIENT_READY and waits for both players to send CLIENT_READY before
     * emitting MULLIGAN_REVEAL. If no mulligan is needed, transitions to PLACEMENT.
     *
     * <p>Called from {@link #resolveMulligans} on the initial draw and resumed
     * from {@link #handleMulliganAck} once all pending reveals are acknowledged.
     */
    private void advanceMulligan(GameContext context) {
        int maxCount = context.getMulliganCounts().values().stream()
            .mapToInt(Integer::intValue).max().orElse(0);
        if (maxCount > MULLIGAN_LIMIT) {
            throw new IllegalStateException("Unable to find Basic Pokemon during setup");
        }
        List<Long> needsMulligan = detectMulliganNeeded(context);
        if (needsMulligan.isEmpty()) {
            context.setSetupSubPhase(SetupSubPhase.PLACEMENT);
            return;
        }
        // Suspend here: wait for both clients to signal they are ready before
        // emitting MULLIGAN_REVEAL. Resumes via handleClientReady → emitReveals.
        context.setSetupSubPhase(SetupSubPhase.AWAITING_CLIENT_READY);
        context.getClientReadyPlayerIds().clear();
    }

    private List<Long> detectMulliganNeeded(GameContext context) {
        List<Long> result = new ArrayList<>(2);
        if (!hasBasicPokemon(context, context.getPlayerBoard(context.getPlayer1Id()).getHand())) {
            result.add(context.getPlayer1Id());
        }
        if (!hasBasicPokemon(context, context.getPlayerBoard(context.getPlayer2Id()).getHand())) {
            result.add(context.getPlayer2Id());
        }
        return result;
    }

    private void emitReveals(GameContext context, List<Long> playerIds) {
        context.setSetupSubPhase(SetupSubPhase.MULLIGAN_REVEAL_PENDING);
        if (context.getPendingMulliganReveals() == null) {
            context.setPendingMulliganReveals(new HashMap<>());
        }
        for (Long playerId : playerIds) {
            int upcomingCount = context.getMulliganCounts().getOrDefault(playerId, 0) + 1;
            PlayerBoard board = context.getPlayerBoard(playerId);
            PendingMulliganReveal pending = PendingMulliganReveal.builder()
                .revealId(UUID.randomUUID().toString())
                .playerId(playerId)
                .mulliganCount(upcomingCount)
                .handCards(new ArrayList<>(board.getHand()))
                .deadlineEpochMs(System.currentTimeMillis() + MULLIGAN_REVEAL_TIMEOUT_MS)
                .acknowledged(false)
                .build();
            context.getPendingMulliganReveals().put(playerId, pending);
            publishMulliganReveal(context, pending);
        }
    }

    /**
     * Executes the redraw for every pending reveal, publishes MULLIGAN events,
     * and (in Case B only) gives the opponent their extra cards. Clears the
     * pending map at the end so the outer loop can detect the next round.
     */
    private void executeRedraws(GameContext context) {
        if (context.getPendingMulliganReveals() == null || context.getPendingMulliganReveals().isEmpty()) {
            return;
        }
        // Snapshot before iterating: we may clear it as we go and Case A vs B
        // is determined by the *initial* size of this round.
        List<PendingMulliganReveal> roundPendings = new ArrayList<>(context.getPendingMulliganReveals().values());
        boolean isCaseA = roundPendings.size() == 2;

        Long extrasOpponentId = null;
        int extrasToDraw = 0;

        for (PendingMulliganReveal pending : roundPendings) {
            Long playerId = pending.getPlayerId();
            PlayerBoard board = context.getPlayerBoard(playerId);
            returnHandToDeck(board);
            randomizer.shuffle(board.getDeck());
            drawInitialHand(context, playerId);

            int cumulativeCount = context.getMulliganCounts().getOrDefault(playerId, 0) + 1;
            context.getMulliganCounts().merge(playerId, 1, Integer::sum);

            boolean nowHasBasic = hasBasicPokemon(context, board.getHand());

            if (isCaseA) {
                // Case A (both lacked basic): no extra cards drawn this round,
                // regardless of whether the new hand has a basic or not.
                publishMulligan(context, playerId, cumulativeCount, nowHasBasic, 0);
            } else {
                // Case B (single player mulliganed): on the final redraw the
                // opponent draws 1 extra card per cumulative mulligan.
                int extras = nowHasBasic ? cumulativeCount : 0;
                publishMulligan(context, playerId, cumulativeCount, nowHasBasic, extras);
                if (nowHasBasic && extras > 0) {
                    extrasOpponentId = context.getOpponentId(playerId);
                    extrasToDraw = extras;
                }
            }
        }

        if (extrasOpponentId != null && extrasToDraw > 0) {
            drawCards(context, context.getPlayerBoard(extrasOpponentId), extrasToDraw, true);
        }

        context.getPendingMulliganReveals().clear();
    }

    /**
     * Received when a client finishes its deal ceremony and is ready to watch the
     * mulligan reveal. Once both players have sent CLIENT_READY, emits MULLIGAN_REVEAL
     * events and transitions to MULLIGAN_REVEAL_PENDING.
     *
     * <p>Idempotent: if the subphase is no longer AWAITING_CLIENT_READY (e.g. a
     * duplicate CLIENT_READY arrived after the transition), the action is silently ignored.
     */
    private void handleClientReady(GameContext context, GameAction action) {
        if (!SetupSubPhase.AWAITING_CLIENT_READY.equals(context.getSetupSubPhase())) {
            succeed(context);
            return;
        }
        context.getClientReadyPlayerIds().add(action.playerId());
        boolean bothReady = context.getClientReadyPlayerIds().contains(context.getPlayer1Id())
            && context.getClientReadyPlayerIds().contains(context.getPlayer2Id());
        if (bothReady) {
            List<Long> needsMulligan = detectMulliganNeeded(context);
            emitReveals(context, needsMulligan);
        }
        succeed(context);
    }

    private void handleMulliganAck(GameContext context, GameAction action) {
        String revealId = extractRevealId(action);
        if (revealId == null) {
            fail(context, "revealId is required for MULLIGAN_ACK");
            return;
        }

        Map<Long, PendingMulliganReveal> pendings = context.getPendingMulliganReveals();
        PendingMulliganReveal pending = pendings == null ? null : pendings.values().stream()
            .filter(p -> revealId.equals(p.getRevealId()))
            .findFirst()
            .orElse(null);

        if (pending == null) {
            // Stale ACK (unknown or already-processed revealId) — ignore gracefully.
            succeed(context);
            return;
        }

        Long expectedAckerId = context.getOpponentId(pending.getPlayerId());
        if (!expectedAckerId.equals(action.playerId())) {
            fail(context, "MULLIGAN_ACK must come from the opponent of the revealed player");
            return;
        }

        pending.setAcknowledged(true);

        boolean allAcked = pendings.values().stream().allMatch(PendingMulliganReveal::isAcknowledged);
        if (allAcked) {
            executeRedraws(context);
            advanceMulligan(context);
        }

        succeed(context);
    }

    private String extractRevealId(GameAction action) {
        if (action.extra() == null) return null;
        Object raw = action.extra().get(MulliganAckFields.REVEAL_ID);
        return raw == null ? null : raw.toString();
    }

    private void returnHandToDeck(PlayerBoard board) {
        board.getDeck().addAll(board.getHand());
        board.getHand().clear();
    }

    private void placeActive(GameContext context, GameAction action) {
        PlayerBoard board = context.getPlayerBoard(action.playerId());
        if (board.getActive() != null) {
            throw new IllegalStateException("Active Pokemon is already placed");
        }
        Card card = requireBasicCardInHand(context, board, action.cardId());
        board.getHand().remove(action.cardId());
        InPlayPokemon active = cardMapper.toInPlay(card);
        board.setActive(active);
        context.enqueueEvent(ActivePokemonEventFactory.entered(
            context.getGameId(), action.playerId(), active, ActivePokemonEventFactory.SOURCE_SETUP));
        succeed(context);
    }

    private void placeBench(GameContext context, GameAction action) {
        PlayerBoard board = context.getPlayerBoard(action.playerId());
        if (board.getActive() == null) {
            throw new IllegalStateException("Active Pokemon must be placed before bench");
        }
        if (board.getBench().size() >= BENCH_LIMIT) {
            throw new IllegalStateException("Bench is full");
        }
        Card card = requireBasicCardInHand(context, board, action.cardId());
        board.getHand().remove(action.cardId());
        board.getBench().add(cardMapper.toInPlay(card));
        succeed(context);
    }

    private void confirmSetup(GameContext context, Long playerId) {
        PlayerBoard board = context.getPlayerBoard(playerId);
        if (board.getActive() == null) {
            throw new IllegalStateException("Active Pokemon is required before confirming setup");
        }
        context.getSetupConfirmedPlayerIds().add(playerId);
        if (context.getSetupConfirmedPlayerIds().contains(context.getPlayer1Id())
            && context.getSetupConfirmedPlayerIds().contains(context.getPlayer2Id())) {
            completeSetup(context);
            succeed(context);
            return;
        }
        succeed(context);
    }

    private Card requireBasicCardInHand(GameContext context, PlayerBoard board, String cardId) {
        if (cardId == null || !board.getHand().contains(cardId)) {
            throw new IllegalArgumentException("Card must be in hand");
        }
        Card card = requireCard(context, cardId);
        if (!isBasicPokemon(card)) {
            throw new IllegalArgumentException("Card must be a Basic Pokemon");
        }
        return card;
    }

    private void completeSetup(GameContext context) {
        takePrizes(context, context.getPlayer1Id());
        takePrizes(context, context.getPlayer2Id());
        validateSetupInvariant(context, context.getPlayer1Id());
        validateSetupInvariant(context, context.getPlayer2Id());

        CoinResult result = randomizer.flipCoin();
        Long winnerId = result == CoinResult.HEADS ? context.getPlayer1Id() : context.getPlayer2Id();
        context.setCoinFlipWinnerId(winnerId);
        publishCoinFlip(context, result, winnerId);
        context.transitionTo(new AwaitFirstPlayerChoiceState());
    }

    private void takePrizes(GameContext context, Long playerId) {
        if (Boolean.TRUE.equals(context.getPrizesPlacedByPlayerId().get(playerId))) {
            return;
        }
        int prizeCount = context.isSuddenDeath() ? SUDDEN_DEATH_PRIZES : NORMAL_PRIZES;
        PlayerBoard board = context.getPlayerBoard(playerId);
        if (board.getDeck().size() < prizeCount) {
            throw new IllegalStateException("Deck does not have enough cards for prizes");
        }
        List<String> prizes = new ArrayList<>();
        for (int i = 0; i < prizeCount; i++) {
            prizes.add(board.getDeck().remove(0));
        }
        board.setPrizes(prizes);
        board.setPrizesCount(prizes.size());
        context.getPrizesPlacedByPlayerId().put(playerId, true);
        context.enqueueEvent(GameEvent.builder()
            .eventType(PRIZES_SET)
            .gameId(context.getGameId())
            .payload(Map.of("playerId", playerId, "count", prizeCount))
            .build());
    }

    private void validateSetupInvariant(GameContext context, Long playerId) {
        PlayerBoard board = context.getPlayerBoard(playerId);
        int inPlayCount = (board.getActive() == null ? 0 : 1) + board.getBench().size();
        int total = board.getDeck().size() + board.getHand().size() + board.getPrizes().size() + inPlayCount;
        if (total != DECK_SIZE) {
            throw new IllegalStateException("Setup card zones must contain exactly 60 cards");
        }
    }

    private void drawCards(GameContext context, PlayerBoard board, int count, boolean privateEvent) {
        for (int i = 0; i < count && !board.getDeck().isEmpty(); i++) {
            String cardId = board.getDeck().remove(0);
            board.getHand().add(cardId);
            if (privateEvent) {
                publishCardDrawn(context, board.getUserId(), cardId, board.getDeck().size());
            }
        }
    }

    private boolean hasBasicPokemon(GameContext context, List<String> hand) {
        return hand.stream()
            .map(cardId -> context.getCardLookup().get(cardId))
            .filter(Objects::nonNull)
            .anyMatch(this::isBasicPokemon);
    }

    private boolean isBasicPokemon(Card card) {
        return isPokemon(card)
            && hasSubtype(card, "Basic")
            && !hasSubtype(card, "Restored")
            && (card.getEvolvesFrom() == null || card.getEvolvesFrom().isBlank());
    }

    private boolean isPokemon(Card card) {
        if (card.getSupertype() == null) return false;
        String s = card.getSupertype();
        return "Pokémon".equalsIgnoreCase(s) || "Pokemon".equalsIgnoreCase(s);
    }

    private boolean hasSubtype(Card card, String subtype) {
        return card.getSubtypes() != null
            && card.getSubtypes().stream().anyMatch(value -> subtype.equalsIgnoreCase(value));
    }

    private Card requireCard(GameContext context, String cardId) {
        Card card = context.getCardLookup().get(cardId);
        if (card == null) {
            throw new IllegalArgumentException("Card is not available in lookup");
        }
        return card;
    }

    private void publishCardDrawn(GameContext context, Long playerId, String cardId, int deckRemaining) {
        context.enqueueEvent(GameEvent.builder()
            .eventType(CARD_DRAWN)
            .gameId(context.getGameId())
            .payload(Map.of("playerId", playerId, "cardId", cardId, "deckRemaining", deckRemaining))
            .privateEvent(true)
            .privateTargetUserId(playerId)
            .build());
    }

    /**
     * Sole producer of MULLIGAN_REVEAL events. Centralizing the construction
     * here (paired with the {@link MulliganRevealFields} constants) keeps the
     * payload shape consistent and grep-able without introducing a typed DTO.
     */
    private void publishMulliganReveal(GameContext context, PendingMulliganReveal pending) {
        Map<String, Object> payload = new HashMap<>();
        payload.put(MulliganRevealFields.REVEAL_ID, pending.getRevealId());
        payload.put(MulliganRevealFields.PLAYER_ID, pending.getPlayerId());
        payload.put(MulliganRevealFields.MULLIGAN_COUNT, pending.getMulliganCount());
        payload.put(MulliganRevealFields.HAND_CARDS, new ArrayList<>(pending.getHandCards()));
        payload.put(MulliganRevealFields.DEADLINE_EPOCH_MS, pending.getDeadlineEpochMs());
        context.enqueueEvent(GameEvent.builder()
            .eventType(MULLIGAN_REVEAL)
            .gameId(context.getGameId())
            .payload(payload)
            .build());
    }

    private void publishMulligan(GameContext context,
                                 Long playerId,
                                 int mulliganCount,
                                 boolean includeExtraCards,
                                 int extraCards) {
        Map<String, Object> payload = includeExtraCards
            ? Map.of("playerId", playerId, "mulliganCount", mulliganCount, "extraCardsDrawn", extraCards)
            : Map.of("playerId", playerId, "mulliganCount", mulliganCount);
        context.enqueueEvent(GameEvent.builder()
            .eventType(MULLIGAN)
            .gameId(context.getGameId())
            .payload(payload)
            .build());
    }

    private void publishCoinFlip(GameContext context, CoinResult result, Long winnerId) {
        context.enqueueEvent(GameEvent.builder()
            .eventType(COIN_FLIP)
            .gameId(context.getGameId())
            .payload(Map.of("context", "FIRST_TURN", "reason", "FIRST_TURN", "result", result.name(), "winnerPlayerId", winnerId))
            .build());
    }

    private void publishGameStart(GameContext context, Long firstPlayerId) {
        PlayerBoard player1Board = context.getPlayerBoard(context.getPlayer1Id());
        PlayerBoard player2Board = context.getPlayerBoard(context.getPlayer2Id());
        context.enqueueEvent(GameEvent.builder()
            .eventType(GAME_START)
            .gameId(context.getGameId())
            .payload(Map.of(
                "players", List.of(context.getPlayer1Id(), context.getPlayer2Id()),
                "deckSizes", Map.of(
                    context.getPlayer1Id(), player1Board.getDeck().size(),
                    context.getPlayer2Id(), player2Board.getDeck().size()
                ),
                "firstPlayerId", firstPlayerId
            ))
            .build());
    }

    private void succeed(GameContext context) {
        context.setLastResult(GameActionResult.success(List.of()));
    }

    private void fail(GameContext context, String message) {
        context.setLastResult(GameActionResult.failure(message));
    }
}
