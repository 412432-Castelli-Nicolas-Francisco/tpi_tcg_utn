package ar.edu.utn.frc.tup.piii.game.engine.bot;

public class ThreadSleepBotDelay implements BotDelay {

    @Override
    public void delay(long millis) {
        try {
            Thread.sleep(millis);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Bot delay interrupted", e);
        }
    }
}
