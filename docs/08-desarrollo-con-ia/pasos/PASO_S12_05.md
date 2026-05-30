---
id: PASO_S12_05
equipo: A
bloque: 12
dep: [PASO_S12_01]
siguiente: PASO_S12_06
context_files:
  - CONVENCIONES.md
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/shop/repository/WalletTransactionRepository.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/shop/service/ShopServiceImpl.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/shop/controller/UserWalletController.java
outputs:
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/shop/repository/WalletTransactionRepository.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/shop/dto/UserPaymentResponse.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/shop/service/ShopService.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/shop/service/ShopServiceImpl.java
  - BE/src/main/java/ar/edu/utn/frc/tup/piii/shop/controller/UserWalletController.java
---

# PASO S12.05 — Endpoint GET /api/users/me/payments (HU-07-06)

**Dificultad:** 🟡 | **Tiempo:** 2–3 h

**Estado actual: Done!**

## Qué construye este paso

Endpoint paginado que devuelve el historial unificado de pagos del usuario autenticado:
compras de coins con Mercado Pago (MP_PURCHASE) y compras de sobres (PACK_PURCHASE).
Cumple AC1, AC2 y AC3 de HU-07-06.

## Contratos

### Endpoint
```
GET /api/users/me/payments?page=0&size=10
Authorization: Bearer <jwt>
Response 200: Page<UserPaymentResponse>
Response 401: sin token
```

### DTO `UserPaymentResponse`
```
record UserPaymentResponse(
  Long paymentId, long amount, String currency,
  String status, LocalDateTime createdAt,
  String mpEventId, String description
)
```

### Fuente de datos
- `wallet_transactions` WHERE reason IN ('MP_PURCHASE','PACK_PURCHASE') AND user_id = ?
- Para MP_PURCHASE: enriquecer desde `mp_payments` (por refId) + `coin_packages` (por coinPackageId)
- Para PACK_PURCHASE: usar description y abs(delta) del wallet_transaction

## Definition of Done

- [x] `./mvnw test -Dtest=ShopServiceTest,UserWalletControllerTest` retorna BUILD SUCCESS
- [x] Endpoint respeta contrato HU-07-06 AC1/AC2/AC3
