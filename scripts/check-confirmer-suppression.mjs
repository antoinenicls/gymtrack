/**
 * En seance, supprimer une serie ou retirer un exercice demande DEUX taps :
 * le premier passe le bouton au rouge plein, le second supprime.
 */

import { chromium, devices } from 'playwright';

const BASE = process.env.BASE ?? 'http://localhost:5177';
const OUT = process.env.OUT ?? 'scripts/out';

let failures = 0;
const check = (nom, ok, detail = '') => {
  if (!ok) failures++;
  console.log(`${ok ? 'OK   ' : 'ECHEC'} ${nom}${detail ? ` : ${detail}` : ''}`);
};

const browser = await chromium.launch();
const page = await (await browser.newContext({ ...devices['Pixel 5'] })).newPage();
await page.goto(`${BASE}/#/seance`, { waitUntil: 'networkidle' });
await page.waitForTimeout(800);

await page.getByRole('button', { name: 'Démarrer une séance vide' }).click();
await page.waitForTimeout(400);
await page.getByRole('button', { name: /Ajouter des exercices/ }).click();
await page.waitForTimeout(400);
await page.locator('li button[aria-pressed]').nth(0).click();
await page.getByRole('button', { name: /Ajouter \d+ exercices?/ }).click();
await page.waitForTimeout(500);
await page.getByRole('button', { name: /Ajouter une série/ }).first().click();
await page.waitForTimeout(300);

const series = () => page.locator('input[aria-label^="Poids"]').count();
check('deux series au depart', (await series()) === 2);

/* Serie : un tap arme, le second supprime. */
await page.locator('button[aria-label*="Toucher pour changer son type"]').nth(1).click();
await page.waitForTimeout(300);
await page.getByRole('button', { name: 'Supprimer la série' }).click();
await page.waitForTimeout(300);
const armee = page.getByRole('button', { name: 'Toucher encore pour supprimer' });
check('premier tap : le bouton s’arme en rouge', (await armee.count()) === 1);
check('premier tap : rien n’est supprime', (await series()) === 2);
await page.screenshot({ path: `${OUT}/confirmer-serie.png` });
await armee.click();
await page.waitForTimeout(400);
check('second tap : la serie est supprimee', (await series()) === 1);

/* Exercice : pareil. */
await page.getByRole('button', { name: 'Options de l’exercice' }).first().click();
await page.waitForTimeout(500);
await page.getByRole('button', { name: 'Retirer de la séance' }).click();
await page.waitForTimeout(300);
const retirer = page.getByRole('button', { name: 'Toucher encore pour retirer' });
check('premier tap : retirer s’arme en rouge', (await retirer.count()) === 1);
check('premier tap : l’exercice reste', (await series()) === 1);
await page.screenshot({ path: `${OUT}/confirmer-exercice.png` });
await retirer.click();
await page.waitForTimeout(400);
check('second tap : l’exercice est retire', (await series()) === 0);

await browser.close();
process.exit(failures > 0 ? 1 : 0);
