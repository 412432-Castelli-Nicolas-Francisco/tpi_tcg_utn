---
id: PASO_S12_06
equipo: A
bloque: 12
dep: [PASO_S12_05]
siguiente: —
context_files:
  - CONVENCIONES.md
  - FE/src/app/shared/models/shop.models.ts
  - FE/src/app/shared/services/shop.service.ts
  - FE/src/app/features/shop/pages/shop/shop.component.ts
outputs:
  - FE/src/app/shared/models/shop.models.ts
  - FE/src/app/shared/services/shop.service.ts
  - FE/src/app/features/shop/pages/shop/shop.component.ts
---

# PASO S12.06 — Actualizar sección Purchase History en FE (HU-07-06)

**Dificultad:** 🟢 | **Tiempo:** 1 h

**Estado actual: Done!**

## Qué construye este paso

Actualiza la sección "Purchase History" del ShopComponent para consumir el nuevo endpoint
`GET /api/users/me/payments?page=0&size=10` y mostrar tanto compras de coins (ARS)
como compras de sobres (COINS), diferenciadas visualmente.

## Contratos

### Interface `PaymentHistory` (actualizada)
Refleja AC2 de HU-07-06: `paymentId, amount, currency, status, createdAt, mpEventId, description`

### Endpoint consumido
`GET /api/users/me/payments?page=0&size=10` → `{ content: PaymentHistory[] }`

### Diferenciación visual
- `currency = "ARS"` → badge verde, monto en ARS
- `currency = "COINS"` → badge amarillo, monto en coins con ícono 🪙

## Definition of Done

- [x] `ng build --configuration development` sin errores
- [x] Interface actualizada con campos del AC2
- [x] Sección muestra ambos tipos de transacción diferenciados
