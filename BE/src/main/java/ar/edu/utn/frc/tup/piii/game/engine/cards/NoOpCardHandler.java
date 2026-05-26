package ar.edu.utn.frc.tup.piii.game.engine.cards;

public final class NoOpCardHandler implements CardHandler {

    public static final NoOpCardHandler INSTANCE = new NoOpCardHandler();

    private NoOpCardHandler() {}

    @Override
    public String getCardId() {
        return "";
    }
}
