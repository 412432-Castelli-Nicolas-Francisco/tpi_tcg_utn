---
id: PASO_S12_02
equipo: A
bloque: 12
dep: [PASO_S12_01]
siguiente: PASO_S12_03
context_files:
  - CONVENCIONES.md
  - FE/src/app/shared/models/shop.models.ts
outputs:
  - FE/src/app/shared/models/shop.models.ts (modificado)
---

# PASO S12.02 — Agregar interface PaymentHistory en shop.models.ts

**Dificultad:** 🟢 | **Tiempo:** 15 min

**Estado actual: Done!**

## Qué construye este paso

Agrega la interface TypeScript `PaymentHistory` al archivo de modelos del shop para tipar
la respuesta del endpoint `GET /api/payments/history`.

## Contrato

```ts
export interface PaymentHistory {
  id: number;
  packageName: string;
  coinsAmount: number;
  priceArs: number;
  createdAt: string;
}
```

## Definition of Done

- [x] Interface exportada en `shop.models.ts`
- [x] Campos coinciden con `PaymentHistoryResponse` del BE
