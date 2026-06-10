package ar.edu.utn.frc.tup.piii.auth.service;

import ar.edu.utn.frc.tup.piii.auth.entity.LoginEvent;
import ar.edu.utn.frc.tup.piii.auth.entity.User;
import ar.edu.utn.frc.tup.piii.auth.repository.LoginEventRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Service
@RequiredArgsConstructor
public class LoginEventService {

    public static final String METHOD_PASSWORD = "password";
    public static final String METHOD_GOOGLE   = "google";
    public static final String METHOD_GITHUB   = "github";

    private final LoginEventRepository loginEventRepository;

    @Transactional
    public void record(User user, String ipAddress, String loginMethod, String userAgent, String acceptLanguage) {
        loginEventRepository.save(LoginEvent.builder()
                .user(user)
                .ipAddress(ipAddress)
                .loginMethod(loginMethod)
                .userAgent(userAgent)
                .acceptLanguage(acceptLanguage != null && acceptLanguage.length() > 100
                        ? acceptLanguage.substring(0, 100) : acceptLanguage)
                .build());
        log.info("Login event recorded for user id={} method={} ip={}", user.getId(), loginMethod, ipAddress);
    }
}
