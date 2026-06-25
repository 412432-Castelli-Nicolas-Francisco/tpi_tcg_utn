package ar.edu.utn.frc.tup.piii.auth.service;

import ar.edu.utn.frc.tup.piii.auth.entity.LoginEvent;
import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.LoginEventRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class LoginEventServiceTest {

    @Mock
    private LoginEventRepository loginEventRepository;

    @Test
    void record_saves_login_event_with_all_fields() {
        User user = User.builder().id(1L).username("ash").build();
        when(loginEventRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        LoginEventService service = new LoginEventService(loginEventRepository);
        service.record(user, "1.2.3.4", LoginEventService.METHOD_PASSWORD, "Chrome/100", "en-US");

        ArgumentCaptor<LoginEvent> captor = ArgumentCaptor.forClass(LoginEvent.class);
        verify(loginEventRepository).save(captor.capture());
        LoginEvent event = captor.getValue();
        assertThat(event.getIpAddress()).isEqualTo("1.2.3.4");
        assertThat(event.getLoginMethod()).isEqualTo("password");
        assertThat(event.getAcceptLanguage()).isEqualTo("en-US");
    }

    @Test
    void record_truncates_accept_language_longer_than_100_chars() {
        User user = User.builder().id(1L).username("ash").build();
        when(loginEventRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        String longLanguage = "a".repeat(150);

        LoginEventService service = new LoginEventService(loginEventRepository);
        service.record(user, "1.2.3.4", LoginEventService.METHOD_GOOGLE, "agent", longLanguage);

        ArgumentCaptor<LoginEvent> captor = ArgumentCaptor.forClass(LoginEvent.class);
        verify(loginEventRepository).save(captor.capture());
        assertThat(captor.getValue().getAcceptLanguage()).hasSize(100);
    }

    @Test
    void record_allows_null_accept_language() {
        User user = User.builder().id(2L).username("misty").build();
        when(loginEventRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        LoginEventService service = new LoginEventService(loginEventRepository);
        service.record(user, "5.5.5.5", LoginEventService.METHOD_GITHUB, "Firefox/90", null);

        ArgumentCaptor<LoginEvent> captor = ArgumentCaptor.forClass(LoginEvent.class);
        verify(loginEventRepository).save(captor.capture());
        assertThat(captor.getValue().getAcceptLanguage()).isNull();
    }
}
