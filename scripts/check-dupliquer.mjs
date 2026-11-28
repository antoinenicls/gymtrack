/**
 * Dupliquer depuis la liste « Mes séances », sans passer par le mode selection.
 *
 * Deux gestes a verifier, ceux qui manquaient : le « … » d'une carte de seance
 * propose « Dupliquer » et ouvre la copie dans son editeur ; le « … » d'un
 * dossier propose « Dupliquer le dossier » et la copie arrive juste dessous,
 * avec ses seances.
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
  const tx = db.transaction(['routines', 'routineFolders'], 'readwrite');
  const folders = tx.objectStore('routineFolders');
  const routines = tx.objectStore('routines');
  folders.put({ id: 'bloc-1', name: 'Bloc 1', order: 0, createdAt: 1 });
  folders.put({ id: 'bloc-2', name: 'Bloc 2', order: 1, createdAt: 2 });
  const base = { items: [], createdAt: 1, updatedAt: 1, lastPerformedAt: null };
  routines.put({ ...base, id: 'r-push', name: 'PUSH A', folderId: 'bloc-1', order: 0 });
  routines.put({ ...base, id: 'r-pull', name: 'PULL A', folderId: 'bloc-1', order: 1 });
  routines.put({ ...base, id: 'r-legs', name: 'LEGS A', folderId: 'bloc-2' });
  await new Promise((resolve) => {
    tx.oncomplete = resolve;
  });
});

await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(900);
await page.screenshot({ path: `${OUT}/dupliquer-liste.png` });

// 1. Le menu d'une carte de seance.
await page.getByRole('button', { name: 'Options de la séance PUSH A' }).click();
await page.waitForTimeout(500);
await page.screenshot({ path: `${OUT}/dupliquer-menu-seance.png` });
await page.getByRole('button', { name: /^Dupliquer/ }).click();
await page.waitForTimeout(900);
const editeur = page.url().includes('/modifier');
const nomCopie = await page.locator('input').first().inputValue();

// 2. Le menu d'un dossier.
await page.goto(`${BASE}/#/seance`, { waitUntil: 'networkidle' });
await page.waitForTimeout(900);
await page.getByRole('button', { name: 'Options du dossier Bloc 1' }).click();
await page.waitForTimeout(500);
await page.screenshot({ path: `${OUT}/dupliquer-menu-dossier.png` });
await page.getByRole('button', { name: 'Dupliquer le dossier' }).click();
await page.waitForTimeout(900);
await page.screenshot({ path: `${OUT}/dupliquer-dossier.png`, fullPage: true });

const dossiers = await page
  .locator('button[aria-expanded] span.truncate')
  .allInnerTexts();
const copie = page.locator('section', { hasText: 'Bloc 1 (copie)' });
const seancesCopie = await copie.locator('li span.font-display').allInnerTexts();

const ok =
  editeur &&
  nomCopie === 'PUSH A (copie)' &&
  JSON.stringify(dossiers) === JSON.stringify(['Bloc 1', 'Bloc 1 (copie)', 'Bloc 2']) &&
  seancesCopie.includes('PUSH A') &&
  seancesCopie.includes('PULL A') &&
  seancesCopie.indexOf('PUSH A') < seancesCopie.indexOf('PULL A');

console.log(`editeur ouvert   ${editeur} (${page.url()})`);
console.log(`nom de la copie  ${nomCopie}`);
console.log(`dossiers         ${dossiers.join(' | ')}`);
console.log(`dans la copie    ${seancesCopie.join(' | ')}`);
console.log(ok ? 'OK' : 'ECHEC');

await browser.close();
process.exit(ok ? 0 : 1);
