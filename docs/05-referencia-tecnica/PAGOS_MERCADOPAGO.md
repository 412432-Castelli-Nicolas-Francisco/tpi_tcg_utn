# Pagos con Mercado Pago — Codemon TCG

Integración de pagos para comprar moneda virtual (con la que se compran sobres en
la tienda). Implementada en `BE/.../shop/` (`MpPaymentController`,
`MpPaymentService`, entidad `MpPayment`).

> Opera en **modo sandbox** por defecto (`MP_SANDBOX=true`). Requiere
> `MP_ACCESS_TOKEN` (token de sandbox) y `MP_BACK_URL_BASE` para las URLs de retorno.

---

## 1. Concepto

1. El usuario elige un **paquete de monedas** (coin package).
2. El backend crea una **preferencia de pago** en Mercado Pago y devuelve el punto
   de inicio del checkout.
3. El usuario paga en Mercado Pago (sandbox).
4. Mercado Pago notifica al backend por **webhook (IPN)** y/o el frontend confirma
   al volver; el backend acredita las monedas al usuario.
5. La compra queda registrada en la tabla `mp_payments`.

---

## 2. Endpoints (`/api/payments`)

| Método | Ruta | Descripción | Auth |
|---|---|---|---|
| GET | `/api/payments/coin-packages` | Lista los paquetes de monedas disponibles | JWT |
| POST | `/api/payments/preference` | Crea una preferencia de pago en Mercado Pago y devuelve el init point | JWT |
| POST | `/api/payments/webhook` | Webhook IPN de Mercado Pago — **público, sin JWT** | Pública |
| POST | `/api/payments/confirm` | Confirma un pago aprobado (acredita monedas) | JWT |
| POST | `/api/payments/confirm-pending` | Confirma un pago que quedó pendiente | JWT |
| GET | `/api/payments/history` | Historial paginado de pagos del usuario | JWT |

> El webhook debe permanecer público en `SecurityConfig` porque Mercado Pago lo
> invoca sin las credenciales del usuario.

---

## 3. Tienda (`/api/shop`)

Las monedas acreditadas se gastan en la tienda:

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/shop/packs` | Lista los sobres comprables |
| POST | `/api/shop/packs/{id}/open` | Compra y abre un sobre (consume monedas, agrega cartas a la colección) |

---

## 4. Persistencia

| Tabla | Rol |
|---|---|
| `mp_payments` | Pagos de Mercado Pago (estado, monto, paquete, referencia externa) |
| `users.virtual_currency_balance` | Saldo de moneda virtual del usuario |

---

## 5. Variables de entorno

| Variable | Uso |
|---|---|
| `MP_ACCESS_TOKEN` | Token de acceso de Mercado Pago (sandbox para pruebas) |
| `MP_SANDBOX` | `true` para usar el entorno de pruebas |
| `MP_BACK_URL_BASE` | Base de las URLs de retorno tras el checkout |

Ver plantilla en [`.env.example`](../../.env.example).
