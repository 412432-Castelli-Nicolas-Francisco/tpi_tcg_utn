---
id: PASO_S12_03
equipo: A
bloque: 12
dep: [PASO_S12_02]
siguiente: PASO_S12_04
context_files:
  - CONVENCIONES.md
  - FE/src/app/shared/services/shop.service.ts
outputs:
  - FE/src/app/shared/services/shop.service.ts (modificado)
---

# PASO S12.03 — Agregar getPaymentHistory() en ShopService

**Dificultad:** 🟢 | **Tiempo:** 15 min

**Estado actual: Done!**

## Qué construye este paso

Agrega el método `getPaymentHistory()` al `ShopService` para consumir
`GET /api/payments/history`. El JWT se adjunta automáticamente por el interceptor existente.

## Contrato

```ts
getPaymentHistory(): Observable<PaymentHistory[]> {
  return this.http.get<PaymentHistory[]>(`${this.baseUrl}/payments/history`);
}
```

## Definition of Done

- [x] Método exportado en `ShopService`
- [x] Usa `inject(HttpClient)` (patrón existente del servicio)
- [x] Tipado con `PaymentHistory` de `shop.models.ts`
