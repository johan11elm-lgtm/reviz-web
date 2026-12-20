import { defineConfig, devices } from '@playwright/test'

// Les e2e tournent sur un serveur Vite DÉDIÉ (port 5199) branché sur
// l'Emulator Suite Firebase (auth + firestore, projet demo-reviz hors-ligne) :
// jamais sur le dev server 5173 qui pointe vers le vrai Firebase.
// L'appel IA (/api/analyse) est mocké par Playwright dans les specs.
// Java (émulateur Firestore) : installé via `brew install openjdk` (keg-only,
// d'où le PATH explicite ci-dessous).
// E2E_PORT : un port Vite par run, pour que deux runs (deux worktrees ou deux
// sessions) ne réutilisent pas le serveur de l'autre. 5199 par défaut.
const PORT = Number(process.env.E2E_PORT) || 5199

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false, // l'état de l'émulateur (comptes) est partagé entre specs
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  // En CI : « list » écrit une ligne par test dans le journal (sans elle, un
  // lancement coupé par le délai ne dit pas où il en était), « github » annote
  // la PR, « html » alimente le rapport téléversé en cas d'échec.
  reporter: process.env.CI
    ? [['list'], ['github'], ['html', { open: 'never' }]]
    : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'on-first-retry',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: [
    {
      // Le script nettoie les émulateurs orphelins avant de démarrer
      // (le process java de Firestore peut survivre à l'arrêt de Playwright).
      // En local on réutilise un serveur déjà en place (sinon Playwright
      // échoue avant même de lancer le script de nettoyage) ; en CI, strict.
      command: 'bash scripts/e2e-emulators.sh',
      url: 'http://127.0.0.1:9099',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      command: `VITE_FIREBASE_EMULATOR=1 VITE_ANTHROPIC_API_KEY= npx vite --port ${PORT} --strictPort`,
      url: `http://localhost:${PORT}`,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
  ],
})
