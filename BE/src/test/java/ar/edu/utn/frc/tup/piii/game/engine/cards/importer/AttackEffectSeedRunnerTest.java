package ar.edu.utn.frc.tup.piii.game.engine.cards.importer;

import ar.edu.utn.frc.tup.piii.cards.entity.Card;
import ar.edu.utn.frc.tup.piii.cards.repository.CardRepository;
import ar.edu.utn.frc.tup.piii.game.persistence.AttackEffectRepository;
import ar.edu.utn.frc.tup.piii.game.persistence.entity.AttackEffect;
import ar.edu.utn.frc.tup.piii.shared.seed.AttackEffectSeedRunner;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class AttackEffectSeedRunnerTest {

    @Test
    void run_skips_when_attack_effects_already_exist() {
        // Given
        CardRepository cardRepository = mock(CardRepository.class);
        AttackEffectRepository attackEffectRepository = mock(AttackEffectRepository.class);
        AttackEffectSeedRunner runner = new AttackEffectSeedRunner(
            cardRepository,
            attackEffectRepository,
            new ObjectMapper()
        );
        when(attackEffectRepository.count()).thenReturn(1L);

        // When
        runner.run();

        // Then
        verify(cardRepository, never()).findAll();
        verify(attackEffectRepository, never()).saveAll(org.mockito.ArgumentMatchers.anyList());
    }

    @Test
    void run_parses_real_card_attacks_and_saves_effects() throws Exception {
        // Given
        ObjectMapper objectMapper = new ObjectMapper();
        CardRepository cardRepository = mock(CardRepository.class);
        AttackEffectRepository attackEffectRepository = mock(AttackEffectRepository.class);
        AttackEffectSeedRunner runner = new AttackEffectSeedRunner(
            cardRepository,
            attackEffectRepository,
            objectMapper
        );
        Card card = Card.builder()
            .id("xy1-2")
            .attacks(objectMapper.readTree("""
                [{"name":"Crisis Vine","text":"Your opponent's Active Pokemon is now Paralyzed and Poisoned."}]
                """))
            .build();

        when(attackEffectRepository.count()).thenReturn(0L);
        when(cardRepository.findAll()).thenReturn(List.of(card));

        // When
        runner.run();

        // Then
        ArgumentCaptor<Iterable<AttackEffect>> captor = ArgumentCaptor.forClass(Iterable.class);
        verify(attackEffectRepository).saveAll(captor.capture());
        List<AttackEffect> savedEffects = stream(captor.getValue());
        assertThat(savedEffects)
            .extracting(AttackEffect::getEffectType)
            .contains("APPLY_PARALYZED", "APPLY_POISONED");
        assertThat(savedEffects)
            .allSatisfy(effect -> {
                assertThat(effect.getCardId()).isEqualTo("xy1-2");
                assertThat(effect.getAttackName()).isEqualTo("Crisis Vine");
                assertThat(effect.getParams()).isNotNull();
            });
    }

    private List<AttackEffect> stream(Iterable<AttackEffect> effects) {
        return java.util.stream.StreamSupport.stream(effects.spliterator(), false).toList();
    }
}
