/**
 * Verifie qu'une seance terminee par erreur peut se reprendre, deux fois :
 * depuis le recapitulatif de fin, puis depuis l'historique. Et que la seance
 * reprise revient avec ses chiffres, puis se termine en UNE seule seance.
 */

import { chromium, devices } from 'playwright';

const BASE = process.env.BASE ?? 'http://localhost:5177';
const OUT = process.env.OUT ?? 'scripts/out';

// Pixel et non iPhone : sur iPhone, la feuille « Installer l’app » couvre
// l'ecran au premier lancement.
const browser = await chromium.launch();
const context = await browser.newContext({ ...devices['Pixel 5'] });
const page = await context.newPage();
await page.addInitScript(() => {
  Object.defineProperty(navigator, 'onLine', { get: () => false });
});

await page.goto(`${BASE}/#/seance`, { waitUntil: 'networkidle' });
await page.waitForTimeout(800);

await page.getByRole('button', { name: 'Démarrer une séance vide' }).click();
await page.waitForTimeout(500);
await page.getByRole('button', { name: /Ajouter des exercices/ }).click();
await page.waitForTimeout(500);
await page.locator('li button[aria-pressed]').first().click();
await page.getByRole('button', { name: /Ajouter \d+ exercices?/ }).click();
await page.waitForTimeout(500);
await page.locator('input[aria-label^="Poids"]').first().fill('82.5');
await page.locator('input[aria-label^="Répétitions"]').first().fill('7');
await page.locator('button[aria-label="Valider la série"]').first().click();
await page.waitForTimeout(400);

/* Terminer par erreur, puis reprendre depuis le recapitulatif. */
await page.getByRole('button', { name: 'Terminer' }).click();
await page.waitForTimeout(600);
await page.screenshot({ path: `${OUT}/reprendre-1-recap.png` });
await page.getByRole('button', { name: 'Reprendre la séance' }).click();
await page.waitForTimeout(600);
const poids1 = await page.locator('input[aria-label^="Poids"]').first().inputValue();
const annulerReprise = await page.getByRole('button', { name: 'Annuler la reprise' }).isVisible();
await page.screenshot({ path: `${OUT}/reprendre-2-reprise.png` });

/* Terminer, fermer le recapitulatif, reprendre depuis l'historique. */
await page.getByRole('button', { name: 'Terminer' }).click();
await page.waitForTimeout(600);
await page.getByRole('dialog').getByRole('button', { name: 'Fermer' }).click();
await page.waitForTimeout(400);
await page.goto(`${BASE}/#/historique`, { waitUntil: 'networkidle' });
await page.waitForTimeout(600);
await page.locator('a[href*="historique/"]').first().click();
await page.waitForTimeout(600);
await page.screenshot({ path: `${OUT}/reprendre-3-historique.png`, fullPage: true });
await page.getByRole('button', { name: 'Reprendre cette séance' }).click();
await page.waitForTimeout(700);
const url = page.url();
const poids2 = await page.locator('input[aria-label^="Poids"]').first().inputValue();

/* Une serie de plus, terminer : une seule seance dans l'historique. */
await page.getByRole('button', { name: /Ajouter une série/ }).first().click().catch(() => {});
await page.getByRole('button', { name: 'Terminer' }).click();
await page.waitForTimeout(600);
await page.getByRole('dialog').getByRole('button', { name: 'Fermer' }).click();
await page.goto(`${BASE}/#/historique`, { waitUntil: 'networkidle' });
await page.waitForTimeout(600);
const nbSeances = await page.locator('a[href*="historique/"]').count();

const ok = poids1 === '82,5' && annulerReprise && url.includes('/seance') && poids2 === '82,5' && nbSeances === 1;
console.log(JSON.stringify({ poids1, annulerReprise, url, poids2, nbSeances, ok }));
await browser.close();
process.exit(ok ? 0 : 1);
