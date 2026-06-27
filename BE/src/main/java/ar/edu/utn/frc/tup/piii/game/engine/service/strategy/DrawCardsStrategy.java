package ar.edu.utn.frc.tup.piii.game.engine.service.strategy;

import ar.edu.utn.frc.tup.piii.game.engine.GameEvent;
import ar.edu.utn.frc.tup.piii.game.engine.model.PlayerBoard;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

public class DrawCardsStrategy implements AttackEffectStrategy {
    private static final String CARD_DRAWN = "CARD_DRAWN";

    @Override public EffectType type() { return EffectType.DRAW_CARDS; }

    @Override
    public void apply(EffectContext ctx) {
        PlayerBoard board = ctx.attackerBoard();
        if (board == null) return;
        int count = Math.max(0, ctx.params().path("count").asInt(0));
        if (count == 0) return;
        List<String> deck = board.getDeck();
        if (deck == null || deck.isEmpty()) return;
        int actual = Math.min(count, deck.size());
        List<String> drawn = new ArrayList<>(actual);
        for (int i = 0; i < actual; i++) {
            String card = deck.remove(0);
            board.getHand().add(card);
            drawn.add(card);
        }
        if (ctx.game() != null) {
            // CARD_DRAWN is private — only the drawing player should see card ids.
            ctx.game().enqueueEvent(GameEvent.builder()
                .eventType(CARD_DRAWN)
                .gameId(ctx.game().getGameId())
                .privateEvent(true)
                .privateTargetUserId(ctx.attackerPlayerId())
                .payload(Map.of(
                    "playerId", ctx.attackerPlayerId(),
                    "cardIds", drawn,
                    "remainingDeck", deck.size()))
                .build());
        }
    }
}
