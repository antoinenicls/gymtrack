/**
 * Verifie la saisie des exercices chronometres, de bout en bout.
 *
 * Marche inclinee (duree, vitesse, pente) et gainage (duree seule) dans une
 * seance vide : on tape les chiffres comme au pouce, on relit le cadran, on
 * valide, on termine, et on relit le recapitulatif.
 */

import { chromium } from 'playwright';

const BASE = process.env.BASE ?? 'http://localhost:5177';
const OUT = process.env.OUT ?? 'scripts/out';

const browser = await chromium.launch();
// Pas un profil iPhone : l'invitation a installer l'app couvrirait l'ecran.
const context = await browser.newContext({
  viewport: { width: 375, height: 812 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
});
const page = await context.newPage();
await page.addInitScript(() => {
  Object.defineProperty(navigator, 'onLine', { get: () => false });
});

await page.goto(`${BASE}/#/seance`, { waitUntil: 'networkidle' });
await page.waitForTimeout(800);
// « Quoi de neuf » peut s'ouvrir au premier lancement.
const fermer = page.getByRole('button', { name: /C’est noté|Fermer/ }).first();
if (await fermer.isVisible().catch(() => false)) await fermer.click();

await page.getByRole('button', { name: 'Démarrer une séance vide' }).click();
await page.waitForTimeout(500);

async function ajouter(nom) {
  await page.getByRole('button', { name: /Ajouter des exercices/ }).click();
  await page.waitForTimeout(400);
  await page.getByLabel('Rechercher un exercice').fill(nom);
  await page.waitForTimeout(300);
  await page.locator('li button[aria-pressed]').first().click();
  await page.getByRole('button', { name: /Ajouter \d+ exercices?/ }).click();
  await page.waitForTimeout(500);
}

await ajouter('Marche inclinée');
await ajouter('Gainage');

const durees = page.locator('input[aria-label^="Durée série"]');
const ok = [];

// Tapis : 3, 0, 0, 0 -> 30:00.
await durees.nth(0).click();
await page.keyboard.type('3000');
ok.push(['cadran pendant la frappe', (await durees.nth(0).inputValue()) === '30:00']);
await page.locator('input[aria-label^="Vitesse"]').first().fill('5,5');
await page.locator('input[aria-label^="Inclinaison"]').first().fill('12');

// Gainage : 9, 0 -> 0:90, remis en 1:30 en sortant.
await durees.nth(1).click();
await page.keyboard.type('90');
ok.push(['90 s pendant la frappe', (await durees.nth(1).inputValue()) === '0:90']);
await page.locator('body').click({ position: { x: 5, y: 5 } });
await page.waitForTimeout(200);
ok.push(['90 s remis en 1:30', (await durees.nth(1).inputValue()) === '1:30']);

await page.screenshot({ path: `${OUT}/chrono-saisie.png`, fullPage: true });

await page.locator('button[aria-label="Valider la série"]').nth(0).click();
await page.waitForTimeout(200);
await page.locator('button[aria-label="Valider la série"]').nth(0).click();
await page.waitForTimeout(300);
await page.screenshot({ path: `${OUT}/chrono-valide.png`, fullPage: true });

await page.getByRole('button', { name: 'Terminer', exact: true }).first().click();
await page.waitForTimeout(400);
const confirmer = page.getByRole('button', { name: /Terminer la séance/ });
if (await confirmer.isVisible().catch(() => false)) await confirmer.click();
await page.waitForTimeout(800);
const texte = await page.locator('body').innerText();
ok.push(['recap tapis', texte.includes('30:00 · 5,5 km/h · 12 %')]);
ok.push(['recap gainage', texte.includes('1:30')]);
await page.screenshot({ path: `${OUT}/chrono-recap.png`, fullPage: true });

// La fois suivante : « Precedent » sur deux lignes, et un appui le reprend.
await page.getByRole('button', { name: /Enregistrer dans mes séances/ }).click();
await page.waitForTimeout(400);
await page.goto(`${BASE}/#/seance`, { waitUntil: 'networkidle' });
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(600);
await page.getByRole('button', { name: 'Démarrer une séance vide' }).click();
await page.waitForTimeout(500);
await ajouter('Marche inclinée');
await page.locator('button[aria-label^="Reprendre"]').first().click();
await page.waitForTimeout(300);
ok.push([
  'precedent repris',
  (await page.locator('input[aria-label^="Durée série"]').first().inputValue()) === '30:00' &&
    (await page.locator('input[aria-label^="Vitesse"]').first().inputValue()) === '5,5',
]);
await page.screenshot({ path: `${OUT}/chrono-precedent.png` });

// La fiche : choix du mode et statistiques au chrono.
await page.getByRole('button', { name: 'Marche inclinée' }).first().click();
await page.waitForTimeout(600);
await page.screenshot({ path: `${OUT}/chrono-fiche.png` });

// La seance enregistree : sa page, puis son editeur, avec les cibles au chrono.
const routineId = await page.evaluate(
  () =>
    new Promise((resolve) => {
      const open = indexedDB.open('gymtrack');
      open.onsuccess = () => {
        const req = open.result.transaction('routines').objectStore('routines').getAll();
        req.onsuccess = () => resolve(req.result[0]?.id ?? null);
      };
    }),
);
await page.goto(`${BASE}/#/routines/${routineId}`, { waitUntil: 'networkidle' });
await page.waitForTimeout(600);
const detail = await page.locator('body').innerText();
ok.push(['page de la seance', detail.includes('1 × 30:00 · 5,5 km/h · 12 %')]);
await page.screenshot({ path: `${OUT}/chrono-routine.png` });
await page.goto(`${BASE}/#/routines/${routineId}/modifier`, { waitUntil: 'networkidle' });
await page.waitForTimeout(600);
ok.push([
  'editeur',
  (await page.locator('input[aria-label^="Durée cible"]').first().inputValue()) === '30:00',
]);
await page.screenshot({ path: `${OUT}/chrono-editeur.png`, fullPage: true });

for (const [nom, res] of ok) console.log(res ? 'OK ' : 'KO ', nom);
await browser.close();
process.exit(ok.every(([, r]) => r) ? 0 : 1);
