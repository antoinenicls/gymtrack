/**
 * Supprimer une seance en deux taps, depuis ses trois points d'acces.
 *
 * Le menu « … » de sa carte, sa page, et son editeur. Partout : un premier tap
 * arme le bouton (rouge plein) SANS rien supprimer, le second supprime. Et un
 * bouton arme puis laisse de cote se desarme tout seul.
 */

import { chromium } from 'playwright';

const BASE = process.env.BASE ?? 'http://localhost:5177';
const OUT = process.env.OUT ?? 'scripts/out';

const browser = await chromium.launch();
// Ecran etroit SANS user agent iPhone : sur iOS, l'invitation a installer
// l'app s'ouvre au chargement et recouvre la liste.
const context = await browser.newContext({
  viewport: { width: 320, height: 640 },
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

await page.evaluate(async () => {
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open('gymtrack');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  const tx = db.transaction(['routines', 'settings'], 'readwrite');
  const routines = tx.objectStore('routines');
  const base = { folderId: null, items: [], createdAt: 1, updatedAt: 1, lastPerformedAt: null };
  routines.put({ ...base, id: 'r-menu', name: 'MENU A', order: 0 });
  routines.put({ ...base, id: 'r-page', name: 'PAGE B', order: 1 });
  routines.put({ ...base, id: 'r-edit', name: 'EDIT C', order: 2 });
  await new Promise((resolve) => {
    tx.oncomplete = resolve;
  });
});

const existe = (nom) => page.getByText(nom, { exact: true }).count().then((n) => n > 0);
const resultats = [];
const note = (nom, ok) => {
  resultats.push(ok);
  console.log(`${ok ? 'ok   ' : 'ECHEC'} ${nom}`);
};
const arme = (bouton) =>
  bouton.evaluate((el) => el.className.includes('bg-red-600'));

// 1. Menu « … » de la carte.
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(900);
await page.getByRole('button', { name: 'Options de la séance MENU A' }).click();
await page.waitForTimeout(500);
let bouton = page.getByRole('button', { name: 'Supprimer la séance' });
await bouton.click();
await page.waitForTimeout(300);
bouton = page.getByRole('button', { name: 'Toucher pour confirmer' });
note('menu : un tap arme le bouton', (await bouton.count()) === 1 && (await arme(bouton)));
await page.screenshot({ path: `${OUT}/supprimer-menu-arme.png` });

// Desarmement automatique.
await page.waitForTimeout(4500);
note(
  'menu : se desarme tout seul',
  (await page.getByRole('button', { name: 'Supprimer la séance' }).count()) === 1,
);
await page.getByRole('button', { name: 'Supprimer la séance' }).click();
await page.waitForTimeout(200);
await page.getByRole('button', { name: 'Toucher pour confirmer' }).click();
await page.waitForTimeout(900);
note('menu : le second tap supprime', !(await existe('MENU A')) && (await existe('PAGE B')));

// 2. Page de la seance.
await page.getByText('PAGE B', { exact: true }).click();
await page.waitForTimeout(800);
await page.getByRole('button', { name: 'Supprimer cette séance' }).click();
await page.waitForTimeout(300);
note('page : un tap ne supprime pas', page.url().includes('/routines/r-page'));
await page.screenshot({ path: `${OUT}/supprimer-page-arme.png`, fullPage: true });
await page.getByRole('button', { name: 'Toucher pour confirmer' }).click();
await page.waitForTimeout(900);
note('page : le second tap supprime', !(await existe('PAGE B')) && page.url().endsWith('/seance'));

// 3. Editeur.
await page.goto(`${BASE}/#/routines/r-edit/modifier`, { waitUntil: 'networkidle' });
await page.waitForTimeout(800);
await page.getByRole('button', { name: 'Supprimer la séance' }).click();
await page.waitForTimeout(300);
note('editeur : un tap ne supprime pas', page.url().includes('/modifier'));
await page.screenshot({ path: `${OUT}/supprimer-editeur-arme.png` });
await page.getByRole('button', { name: 'Toucher pour confirmer' }).click();
await page.waitForTimeout(900);
note('editeur : le second tap supprime', !(await existe('EDIT C')) && page.url().endsWith('/seance'));

const ok = resultats.every(Boolean);
console.log(ok ? 'OK' : 'ECHEC');

await browser.close();
process.exit(ok ? 0 : 1);
