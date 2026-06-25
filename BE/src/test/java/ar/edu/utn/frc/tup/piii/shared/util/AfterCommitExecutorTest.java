package ar.edu.utn.frc.tup.piii.shared.util;

import org.junit.jupiter.api.Test;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.concurrent.atomic.AtomicBoolean;

import static org.assertj.core.api.Assertions.assertThat;

class AfterCommitExecutorTest {

    @Test
    void execute_runs_immediately_when_no_transaction_active() {
        AtomicBoolean ran = new AtomicBoolean(false);
        AfterCommitExecutor executor = new AfterCommitExecutor();

        executor.execute(() -> ran.set(true));

        assertThat(ran).isTrue();
    }

    @Test
    void execute_registers_synchronization_when_transaction_is_active() {
        AtomicBoolean ran = new AtomicBoolean(false);
        AfterCommitExecutor executor = new AfterCommitExecutor();

        TransactionSynchronizationManager.initSynchronization();
        try {
            executor.execute(() -> ran.set(true));
            // Action is not yet run — it's registered for afterCommit
            assertThat(ran).isFalse();
            // Simulate the afterCommit by manually invoking all registered synchronizations
            TransactionSynchronizationManager.getSynchronizations()
                .forEach(sync -> sync.afterCommit());
            assertThat(ran).isTrue();
        } finally {
            TransactionSynchronizationManager.clearSynchronization();
        }
    }
}
