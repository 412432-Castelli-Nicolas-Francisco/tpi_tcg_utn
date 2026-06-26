import { test, expect, Page } from '@playwright/test';

/**
 * E2E del flujo básico exigido por la consigna (RNF-03):
 *   1. Crear un mazo (Deck Builder: autofill 60 cartas + guardar).
 *   2. Unirse a una partida (modo PvE contra bot → /game/:id).
 *   3. Ejecutar un turno (setup del Pokémon Activo + finalizar turno).
 *
 * Se usa el modo PvE (vs bot) para poder completar una partida con una sola
 * sesión, ya que PvP requiere un segundo cliente.
 */

const E2E_USER = 'e2e@codemon.local';
const E2E_PASS = 'master1234';

async function login(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.locator('#usernameOrEmail')).toBeVisible({ timeout: 15_000 });
  await page.fill('#usernameOrEmail', E2E_USER);
  await page.fill('#loginPassword', E2E_PASS);
  await page.click('button.submit-btn[type="submit"]');
  await page.waitForURL('**/launcher/**', { timeout: 15_000 });
}

test('flujo completo: crear mazo, unirse a partida PvE y ejecutar un turno', async ({ page }) => {
  test.setTimeout(180_000); // crear mazo + setup de partida + bot puede tardar

  await login(page);

  // ---------- 1) CREAR MAZO ----------
  await page.goto('/launcher/decks');
  await page.locator('.new-deck-card').click();
  await page.waitForURL('**/decks/builder', { timeout: 15_000 });

  const deckName = `E2E Deck ${Date.now()}`;
  await page.fill('input.deck-name-input', deckName);

  // El autofill toma cartas de la colección del jugador, que se carga async:
  // esperar a que el pool tenga cartas antes de rellenar.
  await expect(page.locator('.builder-card').first()).toBeVisible({ timeout: 20_000 });

  const autoFill = page.locator('button.builder-autofill-btn');
  const saveBtn = page.locator('button.builder-save-btn');

  // Autofill hasta que el mazo sea válido (60 cartas). Se reintenta por si la
  // colección terminó de cargar después del primer click.
  await expect(async () => {
    if (await autoFill.isEnabled()) await autoFill.click();
    await expect(saveBtn).toBeEnabled({ timeout: 2_000 });
  }).toPass({ timeout: 20_000 });

  await saveBtn.click();

  // Vuelve al listado y el mazo recién creado aparece.
  await page.waitForURL('**/launcher/decks', { timeout: 15_000 });
  await expect(page.getByText(deckName, { exact: false }).first()).toBeVisible({ timeout: 15_000 });

  // ---------- 2) UNIRSE A PARTIDA (PvE) ----------
  await page.goto('/launcher/play');
  const pveCard = page.locator('.mode-card--pve');
  await expect(pveCard).toBeVisible({ timeout: 10_000 });
  await pveCard.click();

  // El botón de jugar inicia la partida vs bot y navega a /game/:id.
  const playBtn = page.locator('app-pve-mode button').filter({ hasText: /play|jugar|battle|comenzar/i }).last();
  await expect(playBtn).toBeVisible({ timeout: 10_000 });
  await playBtn.click();

  await page.waitForURL(/\/game\/[^/]+$/, { timeout: 30_000 });
  await expect(page).toHaveURL(/\/game\//);

  // ---------- 3) EJECUTAR UN TURNO ----------
  // Flujo PvE: "Comenzar batalla" → SETUP (colocar un Básico como Activo y
  // confirmar) → (elegir primer jugador) → Finalizar turno.
  const startBattle = page.getByRole('button', { name: /comenzar batalla/i });
  await expect(startBattle).toBeVisible({ timeout: 30_000 });
  await startBattle.click();

  const confirmSetup = page.locator('.overlay--setup button.btn-primary');
  const goFirst = page.getByRole('button', { name: /ir primero/i });
  const endTurn = page.locator('button.btn-hex');

  // SETUP: el overlay pide elegir un Activo. El botón Confirmar sólo aparece una
  // vez colocado el Activo. Al seleccionar una carta Básica aparece su botón de
  // acción "Activo", que llena el slot Activo.
  await expect(page.locator('.overlay--setup')).toBeVisible({ timeout: 30_000 });
  const basicCard = page.locator('.hand-card[aria-label*="Colocar Pokemon Básico"]').first();
  await expect(basicCard).toBeVisible({ timeout: 15_000 });

  // Colocar el Activo: seleccionar la carta (toggle) hace aparecer su botón de
  // acción "Activo". Clickear la carta dos veces la deselecciona, por eso se
  // selecciona una sola vez y luego se actúa sobre el botón ya visible.
  await basicCard.click(); // selecciona → renderiza los botones de acción
  const placeActive = basicCard.locator('button.hand-action').first();
  await expect(placeActive).toBeVisible({ timeout: 8_000 });
  await placeActive.click(); // "Activo" → PLACE_ACTIVE

  // hasActive se confirma vía WebSocket; el botón Confirmar aparece y se habilita.
  await expect(confirmSetup).toBeEnabled({ timeout: 25_000 });
  await confirmSetup.click();

  // Tras confirmar puede aparecer la elección de primer jugador (si ganamos la
  // moneda) y luego el turno del bot. Esperar a poder finalizar nuestro turno.
  await expect(async () => {
    if (await endTurn.isEnabled().catch(() => false)) return; // ya es nuestro turno
    if ((await goFirst.count()) === 1
      && (await goFirst.isVisible().catch(() => false))
      && (await goFirst.isEnabled().catch(() => false))) {
      await goFirst.click();
    }
    await expect(endTurn).toBeEnabled({ timeout: 1_000 });
  }).toPass({ timeout: 60_000 });

  // Ejecutar el turno: finalizarlo.
  await endTurn.click();

  // El turno se ejecutó: el botón de finalizar turno deja de estar accionable
  // (se oculta o se deshabilita al pasar el control al oponente / cambiar de fase).
  await expect(async () => {
    const actionable =
      (await endTurn.isVisible().catch(() => false)) &&
      (await endTurn.isEnabled().catch(() => false));
    expect(actionable).toBe(false);
  }).toPass({ timeout: 20_000 });
});
