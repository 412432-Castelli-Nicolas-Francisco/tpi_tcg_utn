package ar.edu.utn.frc.tup.piii.game.engine.bot;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ThreadSleepBotDelayTest {

    @Test
    void delay_sleeps_for_given_millis() {
        ThreadSleepBotDelay delay = new ThreadSleepBotDelay();
        long start = System.currentTimeMillis();
        delay.delay(50);
        long elapsed = System.currentTimeMillis() - start;
        // Should have slept at least 40ms (OS scheduler variance)
        assert elapsed >= 30 : "Expected at least 30ms elapsed, got " + elapsed;
    }

    @Test
    void delay_throws_illegal_state_on_interrupt() throws InterruptedException {
        ThreadSleepBotDelay delay = new ThreadSleepBotDelay();
        Thread[] holder = new Thread[1];
        Throwable[] caught = new Throwable[1];

        Thread t = new Thread(() -> {
            holder[0] = Thread.currentThread();
            try {
                delay.delay(10_000);
            } catch (IllegalStateException e) {
                caught[0] = e;
            }
        });
        t.start();
        Thread.sleep(50);
        t.interrupt();
        t.join(2000);

        assert caught[0] != null : "Expected IllegalStateException to be thrown";
        assert caught[0].getMessage().contains("interrupted") : "Expected message to contain 'interrupted'";
    }
}
