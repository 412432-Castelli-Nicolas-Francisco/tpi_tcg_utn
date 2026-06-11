package ar.edu.utn.frc.tup.piii.game.engine.state;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.game.engine.GameAction;
import ar.edu.utn.frc.tup.piii.game.engine.GameActionResult;
import ar.edu.utn.frc.tup.piii.game.engine.GameContext;
import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.model.CardMapper;
import ar.edu.utn.frc.tup.piii.game.engine.model.CoinResult;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;
import ar.edu.utn.frc.tup.piii.game.engine.port.RandomizerPort;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;

public class SetupState extends AbstractEmptyState {

    private static final int DECK_SIZE = 60;
    private static final int INITIAL_HAND_SIZE = 7;
    private static final int NORMAL_PRIZES = 6;
    private static final int SUDDEN_DEATH_PRIZES = 1;
    private static final int BENCH_LIMIT = 5;
    private static final int MULLIGAN_LIMIT = 30;

    private static final String CARD_DRAWN = "CARD_DRAWN";
    private static final String MULLIGAN = "MULLIGAN";
    private static final String PRIZES_SET = "PRIZES_SET";
    private static final String COIN_FLIP = "COIN_FLIP";
    private static final String GAME_START = "GAME_START";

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
        context.getPrizesPlacedByPlayerId().put(playerId, false);
    }

    private void drawInitialHand(GameContext context, Long playerId) {
        drawCards(context, context.getPlayerBoard(playerId), INITIAL_HAND_SIZE, true);
    }

    private void resolveMulligans(GameContext context) {
        int safety = 0;
        while (true) {
            boolean player1HasBasic = hasBasicPokemon(context, context.getPlayerBoard(context.getPlayer1Id()).getHand());
            boolean player2HasBasic = hasBasicPokemon(context, context.getPlayerBoard(context.getPlayer2Id()).getHand());

            if (player1HasBasic && player2HasBasic) {
                return;
            }

            if (!player1HasBasic && !player2HasBasic) {
                if (++safety > MULLIGAN_LIMIT) {
                    throw new IllegalStateException("Unable to find Basic Pokemon during setup");
                }
                redrawWithoutMulliganCount(context, context.getPlayer1Id());
                redrawWithoutMulliganCount(context, context.getPlayer2Id());
                // Persist the silent-loop redraws too so clients that connect
                // *after* setup completes (i.e. miss the live MULLIGAN events
                // emitted before subscription) can still replay the ceremony
                // from the snapshotted GameStateDTO.
                context.getMulliganCounts().merge(context.getPlayer1Id(), 1, Integer::sum);
                context.getMulliganCounts().merge(context.getPlayer2Id(), 1, Integer::sum);
                // Observability: publish MULLIGAN events so the FE can show
                // the shuffle animation and the modal even in the rare case
                // where both players need to redraw simultaneously (no extra
                // cards drawn because neither player "lost" the mulligan).
                boolean p1NowHasBasic = hasBasicPokemon(context, context.getPlayerBoard(context.getPlayer1Id()).getHand());
                boolean p2NowHasBasic = hasBasicPokemon(context, context.getPlayerBoard(context.getPlayer2Id()).getHand());
                publishMulligan(context, context.getPlayer1Id(), safety, p1NowHasBasic, 0);
                publishMulligan(context, context.getPlayer2Id(), safety, p2NowHasBasic, 0);
                continue;
            }

            Long mulliganPlayerId = player1HasBasic ? context.getPlayer2Id() : context.getPlayer1Id();
            Long opponentId = context.getOpponentId(mulliganPlayerId);
            resolveSinglePlayerMulligan(context, mulliganPlayerId, opponentId);
            return;
        }
    }

    private void redrawWithoutMulliganCount(GameContext context, Long playerId) {
        PlayerBoard board = context.getPlayerBoard(playerId);
        returnHandToDeck(board);
        randomizer.shuffle(board.getDeck());
        drawInitialHand(context, playerId);
    }

    private void resolveSinglePlayerMulligan(GameContext context, Long mulliganPlayerId, Long opponentId) {
        PlayerBoard mulliganBoard = context.getPlayerBoard(mulliganPlayerId);
        int mulliganCount = 0;
        while (!hasBasicPokemon(context, mulliganBoard.getHand())) {
            if (++mulliganCount > MULLIGAN_LIMIT) {
                throw new IllegalStateException("Unable to find Basic Pokemon during setup");
            }
            returnHandToDeck(mulliganBoard);
            randomizer.shuffle(mulliganBoard.getDeck());
            drawInitialHand(context, mulliganPlayerId);

            boolean finalMulligan = hasBasicPokemon(context, mulliganBoard.getHand());
            // PTCG rule: opponent draws 1 extra card per mulligan, not per
            // mulligan beyond the first. Previously the formula was
            // (mulliganCount - 1) which undercounted by 1 (e.g. 5 mulligans
            // → 4 extras instead of 5).
            int extraCards = finalMulligan ? mulliganCount : 0;
            publishMulligan(context, mulliganPlayerId, mulliganCount, finalMulligan, extraCards);
            if (finalMulligan) {
                drawCards(context, context.getPlayerBoard(opponentId), extraCards, true);
            }
        }
        // Merge instead of put so single-player path stacks on top of any
        // silent-loop redraws this player already accumulated.
        context.getMulliganCounts().merge(mulliganPlayerId, mulliganCount, Integer::sum);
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
        board.setActive(cardMapper.toInPlay(card));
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
