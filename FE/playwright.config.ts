import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  // El flujo E2E corre contra un bot PvE real (timing no determinista vía WebSocket);
  // un reintento absorbe flakiness puntual sin enmascarar fallos reproducibles.
  retries: 1,
  // 1 worker (serial): el usuario e2e es single-session — dos logins concurrentes
  // del mismo usuario se desplazan la sesión (session_displaced) y rebotan al login.
  workers: 1,
  use: {
    baseURL: 'http://localhost:8088',
    headless: true,
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
  ],
});
