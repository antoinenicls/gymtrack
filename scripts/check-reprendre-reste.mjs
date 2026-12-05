/**
 * Verifie qu'une seance reprise revient avec ce qui RESTAIT a faire (series
 * non validees, exercice pas commence), et montre les pastilles de type :
 * flamme echauffement, courbe degressive, marque rouge d'echec.
 */

import { chromium, devices } from 'playwright';

const BASE = process.env.BASE ?? 'http://localhost:5177';
const OUT = process.env.OUT ?? 'scripts/out';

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
await page.locator('li button[aria-pressed]').nth(0).click();
await page.locator('li button[aria-pressed]').nth(1).click();
await page.getByRole('button', { name: /Ajouter \d+ exercices?/ }).click();
await page.waitForTimeout(500);

// Premier exercice : 4 series.
const addSet = page.getByRole('button', { name: /Ajouter une série/ }).first();
for (let i = 0; i < 3; i++) {
  await addSet.click();
  await page.waitForTimeout(150);
}
const badges = () => page.locator('button[aria-label*="Toucher pour changer son type"]');

// Serie 1 : echauffement.
await badges().nth(0).click();
await page.getByRole('button', { name: /Échauffement/ }).click();
await page.waitForTimeout(250);
// Serie 2 : a l'echec.
await badges().nth(1).click();
await page.getByRole('button', { name: /À l’échec/ }).click();
await page.mouse.click(8, 120);
await page.waitForTimeout(250);
// Series 3 et 4 : une degressive a l'echec sur le dernier palier.
await badges().nth(2).click();
await page.getByRole('button', { name: /Dégressive/ }).click();
await page.waitForTimeout(250);
await badges().nth(3).click();
await page.getByRole('button', { name: /Dégressive/ }).click();
await page.waitForTimeout(250);
await badges().nth(3).click();
await page.getByRole('button', { name: /À l’échec/ }).click();
await page.mouse.click(8, 120);
await page.waitForTimeout(250);

await page.screenshot({ path: `${OUT}/pastilles-seance.png` });

// Seule la 2e serie est faite.
await page.locator('input[aria-label^="Poids"]').nth(1).fill('80');
await page.locator('input[aria-label^="Répétitions"]').nth(1).fill('8');
await page.locator('button[aria-label="Valider la série"]').nth(1).click();
await page.waitForTimeout(400);

const before = await page.locator('input[aria-label^="Poids"]').count();

await page.getByRole('button', { name: 'Terminer' }).click();
await page.waitForTimeout(600);
await page.getByRole('button', { name: 'Reprendre la séance' }).click();
await page.waitForTimeout(700);

const after = await page.locator('input[aria-label^="Poids"]').count();
const poids = await page.locator('input[aria-label^="Poids"]').nth(1).inputValue();
const valides = await page.locator('button[aria-label="Annuler la validation"]').count();
await page.screenshot({ path: `${OUT}/reprendre-reste.png` });

const ok = before === 5 && after === 5 && poids === '80' && valides === 1;
console.log(JSON.stringify({ before, after, poids, valides, ok }));
await browser.close();
process.exit(ok ? 0 : 1);
