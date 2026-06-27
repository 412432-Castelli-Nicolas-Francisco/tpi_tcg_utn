# Seguridad y Autenticación — Codemon TCG

Documento técnico de los mecanismos de seguridad del proyecto (RNF-05). Describe
el flujo de autenticación real implementado en `BE/.../auth/`.

---

## 1. Visión general

| Mecanismo | Implementación |
|---|---|
| Login con contraseña | `AuthService.login` · BCrypt (`passwordEncoder`) |
| Tokens | JWT de acceso (corta duración) + refresh token (larga duración) |
| 2FA por email | `TwoFactorService` — código enviado por email |
| Step-up 2FA por IP nueva | `TrustedIp` (IPs de confianza por 7 días) |
| Sesión única | Desplazamiento de sesiones previas (`SessionDisplacedException`) |
| Logout seguro | Revocación de refresh + blacklist de JWT (`JwtBlacklistService`) |
| Login social | OAuth2 Google / GitHub (`OAuth2SuccessHandler`) |
| Verificación de email | `EmailVerificationService` |
| Reset de contraseña | `PasswordResetService` |

Filtro de seguridad: `JwtAuthenticationFilter` valida el access token en cada
request; las rutas públicas se definen en `SecurityConfig` (`/api/auth/**`,
`/api/cards/**`, swagger, webhook de pagos, etc.).

---

## 2. Login con contraseña

`POST /api/auth/login` con `{ usernameOrEmail, password, rememberMe }`.

Flujo (`AuthService.login`):

1. Resuelve el usuario por **email** (si contiene `@`) o **username**.
2. Si la cuenta es solo social (sin `passwordHash`) → error pidiendo login con Google/GitHub.
3. Valida la contraseña con BCrypt. Credenciales inválidas → `400/401`.
4. Exige **email verificado** (`EmailNotVerifiedException` si no).
5. Evalúa si requiere segundo factor (ver §4).
6. Si no requiere 2FA: marca la IP como confiable, registra el evento de login,
   **desplaza sesiones previas** (§5) y emite tokens.

Respuestas posibles:
- `LoginResponse.tokens(...)` → `{ accessToken, refreshToken, expiresIn }`.
- `LoginResponse.challenge(token)` → requiere completar 2FA (`POST /api/auth/2fa/verify`).

---

## 3. JWT + Refresh tokens

- **Access token (JWT):** lo genera `JwtTokenProvider`; vida corta
  (`JWT_EXPIRY_MS`, por defecto 15 min). Lleva un `jti` (id único) usado para la
  blacklist. Se envía en `Authorization: Bearer <accessToken>`.
- **Refresh token:** opaco, se guarda **hasheado** (`AuthTokenService.hashToken`)
  en la tabla `refresh_tokens`; vida larga (`REFRESH_TOKEN_EXPIRY_MS`, 7 días).

`POST /api/auth/refresh` (`AuthService.refresh`):
- Busca el refresh por hash; si está **revocado por desplazamiento** lanza
  `SessionDisplacedException`; si está revocado/expirado, error.
- Si es válido, emite un nuevo access token y actualiza el `accessJti` asociado.

---

## 4. Step-up 2FA por IP nueva ("IPs seguras")

El segundo factor se exige cuando (`AuthService.login`, línea clave):

```java
if (user.isTwoFactorEnabled() || (!ipTrusted && !skipUntrustedIp2fa)) {
    // → emite challenge 2FA por email
}
```

Es decir, se pide código 2FA si:
- el usuario tiene 2FA **siempre activo**, **o**
- el login viene de una **IP no confiable** (step-up adaptativo).

**IPs de confianza (`TrustedIp`):** cada login/registro/verificación exitoso marca
la IP del cliente como confiable por **7 días** (`TRUSTED_IP_DAYS`), renovando el
vencimiento en cada uso (`saveTrustedIp`). Desde una IP ya confiable no se vuelve a
pedir 2FA hasta que expire.

**Bypass de test:** la propiedad `codemon.auth.skip-untrusted-ip-2fa` (solo `true`
en el perfil `e2e`) relaja el step-up por IP nueva para los tests automatizados.
En cualquier otro perfil el step-up está activo.

Verificación: `POST /api/auth/2fa/verify` con `{ token, code }` →
`AuthService.verify2FA` valida el código, confía la IP, registra el evento,
desplaza sesiones previas y emite tokens.

---

## 5. Sesión única (no dos sesiones a la vez)

Codemon es **single-session**: una nueva autenticación exitosa invalida cualquier
sesión activa previa del mismo usuario (en otra pestaña, navegador u otra PC).

`AuthService.displaceExistingSessions` (se llama en `login` y `verify2FA`):

```java
for (RefreshToken token : active) {
    token.setRevokedAt(now);
    token.setRevocationReason(REASON_DISPLACED);   // "DISPLACED"
    jwtBlacklistService.blacklist(token.getAccessJti(), ...);  // invalida el access viejo
}
```

Consecuencia: la sesión vieja deja de poder refrescar; al intentar
`POST /api/auth/refresh` recibe `SessionDisplacedException` y el frontend la
redirige a `/auth/login?reason=session_displaced`.

> ℹ️ Esto **no es un bug**: es el comportamiento de seguridad deseado. Por eso los
> tests E2E corren con `workers: 1` (ver [TESTING_Y_COBERTURA.md](TESTING_Y_COBERTURA.md)),
> para que dos logins concurrentes del mismo usuario no se desplacen entre sí.

---

## 6. Logout

`POST /api/auth/logout` (`AuthService.logout`):
- Revoca el refresh token (marca `revokedAt`).
- Si el access token sigue vigente, lo **blacklistea por su `jti`** durante el
  tiempo restante de vida (`JwtBlacklistService`, respaldado en Redis), evitando
  su reutilización hasta que expire naturalmente.

---

## 7. Login social (OAuth2 Google / GitHub)

Configurado en `application.yml` (`spring.security.oauth2.client.registration`):
`google` y `github`, con `client-id`/`client-secret` por variables de entorno
(`OAUTH_GOOGLE_CLIENT_ID`, `OAUTH_GOOGLE_SECRET`, etc.).

Flujo (`OAuth2SuccessHandler`):
1. El usuario se autentica con el proveedor.
2. Al volver, el handler emite tokens (`issueTokensAndTrustIp`) y confía la IP.
3. Redirige al frontend: `{frontendUrl}/auth/callback?token=<accessToken>`.

Las cuentas creadas por login social no tienen `passwordHash`; por eso el login con
contraseña las rechaza pidiendo usar el proveedor social.

---

## 8. Verificación de email y reset de contraseña

| Acción | Endpoint | Servicio |
|---|---|---|
| Verificar email | `POST /api/auth/verify-email` | `EmailVerificationService` |
| Reenviar verificación | `POST /api/auth/resend-verification` | `EmailVerificationService` |
| Solicitar/confirmar reset de contraseña | `/api/auth/password-reset*` | `PasswordResetService` |

El email se envía vía `EmailService` (SMTP configurado con `EMAIL_*`).

---

## 9. Tablas involucradas

| Tabla | Rol |
|---|---|
| `users` | Cuentas, `password_hash`, `two_factor_enabled`, `email_verified` |
| `refresh_tokens` | Refresh hasheados, `revoked_at`, `revocation_reason`, `access_jti` |
| `trusted_ips` | IPs de confianza por usuario, `expires_at`, `last_used_at` |
| `login_events` | Auditoría de logins (IP, user-agent, `accept-language`, método) |

La blacklist de JWT (`jti`) se mantiene en **Redis** con TTL = vida restante del token.
