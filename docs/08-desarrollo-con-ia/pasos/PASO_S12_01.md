---
id: PASO_S12_01
equipo: A
bloque: 12
dep: [PASO_S11_05]
siguiente: PASO_S12_02
context_files:
  - GLOSARIO.md
  - CONVENCIONES.md
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/shop/controller/MpPaymentController.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/shop/service/MpPaymentServiceImpl.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/shop/entity/MpPayment.java
outputs:
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/shop/dto/PaymentHistoryResponse.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/shop/service/MpPaymentService.java (modificado)
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/shop/service/MpPaymentServiceImpl.java (modificado)
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/shop/repository/MpPaymentRepository.java (modificado)
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/shop/controller/MpPaymentController.java (modificado)
---

# PASO S12.01 — Agregar endpoint GET /api/payments/history

**Grupo legacy:** 12 — Historial de compras | **Equipo:** A | **Dificultad:** 🟢 | **Tiempo:** 1–2 h

**Estado actual: Done!**

## Navegación
← **Anterior:** [PASO_S11_05](PASO_S11_05.md) — Integración Mercado Pago completa
→ **Siguiente:** [PASO_S12_02](PASO_S12_02.md) — Historial de compras en el frontend

---

## Qué construye este paso

Expone un endpoint autenticado `GET /api/payments/history` que devuelve la lista de pagos
aprobados del usuario autenticado, ordenados de más reciente a más antiguo. Cada ítem incluye
el nombre del paquete comprado, cantidad de coins, precio en ARS y fecha de compra.

---

## Trazabilidad

- HU principal: sin HU directa (feature incremental sobre EPIC-07)
- Epica: EPIC-07
- Fuente normativa: feature/payment-history

---

## Prerrequisitos

- Tabla `mp_payments` con columnas `user_id`, `status`, `coins_amount`, `price_ars`, `coin_package_id`, `created_at`
- Tabla `coin_packages` con `id` (VARCHAR) y `name`
- Bean `MpPaymentServiceImpl` autowireable con `CoinPackageRepository` ya inyectado

---

## Contratos a respetar

### Endpoint REST

| Verbo + Path | Request | Response | Códigos |
|---|---|---|---|
| `GET /api/payments/history` | — (JWT en header) | `List<PaymentHistoryResponse>` | 200, 401 |

### Clases obligatorias

| FQN | Tipo | Notas |
|---|---|---|
| `ar.edu.utn.frc.tup.piii.shop.dto.PaymentHistoryResponse` | `record` | `id`, `packageName`, `coinsAmount`, `priceArs`, `createdAt` |
| `ar.edu.utn.frc.tup.piii.shop.service.MpPaymentService` | interfaz | agregar `getPaymentHistory(Long userId)` |

### DTO `PaymentHistoryResponse`

```
record PaymentHistoryResponse(
  Long id,
  String packageName,
  long coinsAmount,
  BigDecimal priceArs,
  LocalDateTime createdAt
)
```

---

## Instrucciones para el agente

1. En `MpPaymentRepository`, agregar:
   `List<MpPayment> findByUserIdAndStatusOrderByCreatedAtDesc(Long userId, String status)`

2. Crear `PaymentHistoryResponse` como `record` Java 21 en el paquete `dto`.

3. En `MpPaymentService` (interfaz), agregar:
   `List<PaymentHistoryResponse> getPaymentHistory(Long userId)`

4. En `MpPaymentServiceImpl`, implementar `getPaymentHistory`:
   - Anotar con `@Transactional(readOnly = true)`
   - Cargar todos los paquetes con `coinPackageRepository.findAll()` y construir un mapa `id → name`
   - Llamar al repo filtrando por `status = "APPROVED"`
   - Mapear a `PaymentHistoryResponse` usando el mapa; si `coinPackageId` no está en el mapa, usar el `coinPackageId` como `packageName`

5. En `MpPaymentController`, agregar:
   ```
   GET /api/payments/history
   @PreAuthorize("isAuthenticated()")
   usa extractUserId(principal) — patrón ya existente
   ```

---

## Casos borde / errores comunes

| Síntoma | Causa | Solución |
|---|---|---|
| Paquete sin nombre en la respuesta | `coinPackageId` no existe en `coin_packages` | Usar `coinPackageId` como fallback en el mapa |
| 401 sin token | Correcto — el endpoint requiere JWT | No cambiar la seguridad |

---

## Tests obligatorios

- `MpPaymentServiceTest.getPaymentHistory_returnsApprovedPaymentsOrderedByDate` — happy path
- `MpPaymentServiceTest.getPaymentHistory_returnsEmpty_whenNoApprovedPayments` — lista vacía
- `MpPaymentControllerTest.getHistory_returns401_withoutToken` — seguridad
- `MpPaymentControllerTest.getHistory_returnsListForAuthenticatedUser` — integración

---

## Verificación automatizada

```bash
./mvnw test -Dtest=MpPaymentServiceTest,MpPaymentControllerTest
test -f BE/src/main/java/ar/edu/utn/frc/tup/piii/shop/dto/PaymentHistoryResponse.java
grep -q "getPaymentHistory" BE/src/main/java/ar/edu/utn/frc/tup/piii/shop/service/MpPaymentService.java
grep -q "getPaymentHistory" BE/src/main/java/ar/edu/utn/frc/tup/piii/shop/service/MpPaymentServiceImpl.java
grep -q "/history" BE/src/main/java/ar/edu/utn/frc/tup/piii/shop/controller/MpPaymentController.java
```

---

## Entrega al siguiente paso

- Endpoint disponible: `GET /api/payments/history` (requiere JWT)
- Respuesta: `List<PaymentHistoryResponse>` con `packageName`, `coinsAmount`, `priceArs`, `createdAt`
- Tests pasan: `./mvnw test -Dtest=MpPaymentServiceTest,MpPaymentControllerTest`

---

## Definition of Done

- [x] Todos los archivos de `outputs:` existen
- [x] `./mvnw test -Dtest=MpPaymentServiceTest,MpPaymentControllerTest` retorna BUILD SUCCESS
- [x] Sin TODOs / FIXMEs en el código entregado
- [x] Código, comentarios, logs y tests en inglés
