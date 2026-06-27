---
id: PASO_S12_04
equipo: A
bloque: 12
dep: [PASO_S12_03]
siguiente: —
context_files:
  - CONVENCIONES.md
  - FE/src/app/features/shop/pages/shop/shop.component.ts
outputs:
  - FE/src/app/features/shop/pages/shop/shop.component.ts (modificado)
---

# PASO S12.04 — Sección Purchase History en ShopComponent

**Dificultad:** 🟢 | **Tiempo:** 1 h

**Estado actual: Done!**

## Qué construye este paso

Agrega la sección "Purchase History" debajo de "Buy Coins" en la página de la shop.
Muestra los pagos aprobados del usuario: nombre del paquete, coins, precio ARS y fecha.

## Contratos

- Signals: `paymentHistory = signal<PaymentHistory[]>([])`, `historyLoading = signal(true)`
- Se carga en `ngOnInit` via `shopService.getPaymentHistory()`
- Template: `@if` / `@for` (control flow nativo), `DatePipe` para fechas, `DecimalPipe` para números
- Estilo: mismo tema oscuro/dorado del componente (sin clases externas)

## Definition of Done

- [x] Sección visible en /launcher/shop debajo de "Buy Coins"
- [x] Muestra estado vacío si no hay historial
- [x] Muestra estado de carga mientras carga
- [x] Cada fila: packageName, coinsAmount, priceArs, createdAt
