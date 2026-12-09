import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const plan = readFileSync(new URL('../docs/plan-phase-1-live.md', import.meta.url), 'utf8');
const example = JSON.parse(plan.match(/```json\r?\n([\s\S]+?)\r?\n```/)[1]);
const opponent = 'SV Spielprobe';
const hit = (page, name) => page.getByRole('button', { name, exact: true }).click();
const group = (page, name) => page.getByRole('group', { name, exact: true });
const select = (within, name) => within.getByRole('combobox', { name, exact: true });
const read = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('spieltag-tracker')));
async function score(page, own, other) {
  await page.getByLabel('Tore für uns').fill(String(own));
  await page.getByLabel('Gegentore', { exact: true }).fill(String(other));
}

async function seed(page, matches = [], url = '/') {
  await page.addInitScript((data) => {
    if (localStorage.getItem('spieltag-tracker') === null) localStorage.setItem('spieltag-tracker', JSON.stringify(data));
  }, { ...example, matches });
  await page.goto(url);
}

async function openManual(page) {
  await hit(page, 'Spiel nachtragen');
  await page.getByLabel('Gegner').fill(opponent);
  await page.getByLabel('Datum').fill('2026-10-25');
  await page.getByLabel('Saison').fill('2026-27');
  await select(page, 'Spielort').selectOption('away');
}

async function openHistory(page, label) {
  await hit(page, label);
  await hit(page, 'Korrigieren');
}

async function save(page) {
  await hit(page, 'Spiel speichern');
  await expect(page.getByRole('button', { name: 'Korrigieren' })).toBeVisible();
}

test('K1: Pflichtfelder, 0:0 ohne Details und Wiederöffnen nach Reload', async ({ page }) => {
  await seed(page);
  await hit(page, 'Spiel nachtragen');
  await hit(page, 'Spiel speichern');
  expect((await read(page)).matches).toHaveLength(0);
  await hit(page, 'Abbrechen');
  await openManual(page);
  await score(page, -1, 0.5);
  await hit(page, 'Spiel speichern');
  expect((await read(page)).matches).toHaveLength(0);
  await score(page, 0, 0);
  await save(page);
  const { matches: [match] } = await read(page);
  expect(match).toMatchObject({ opponent, date: '2026-10-25', seasonId: '2026-27', venue: 'away', source: 'manual',
    status: 'finished', clock: null, squad: { completeness: 'unknown', members: [] }, events: [] });
  await page.reload();
  await hit(page, `2026-10-25 · ${opponent} · Auswärts · 0:0`);
  expect((await read(page)).matches).toEqual([match]);
});

test('K2/K3: 4:2 mit fehlenden Details und ausdrücklicher Auswahl auch leerer Tore', async ({ page }) => {
  await seed(page);
  await openManual(page);
  await score(page, 4, 2);
  for (let i = 1; i <= 3; i++) await select(group(page, `Eigenes Tor ${i}`), 'Torschütze').selectOption('p-mika');
  await select(group(page, 'Eigenes Tor 4'), 'Vorlage').selectOption('p-noa');
  await select(group(page, 'Gegentor 1'), 'Torwart').selectOption('p-mika');
  await expect(group(page, 'Eigenes Tor 5')).toHaveCount(0);
  await expect(group(page, 'Gegentor 3')).toHaveCount(0);
  await save(page);
  const before = (await read(page)).matches[0];
  expect(before.events).toHaveLength(6);
  expect(before.events.slice(0, 4).map(({ scorerId }) => scorerId)).toEqual(['p-mika', 'p-mika', 'p-mika', null]);
  expect(before.events[3].assistId).toBe('p-noa');
  expect(before.events.slice(4).map(({ concedingGoalkeeperId }) => concedingGoalkeeperId)).toEqual(['p-mika', null]);
  await page.reload();
  await openHistory(page, `2026-10-25 · ${opponent} · Auswärts · 4:2`);
  expect((await read(page)).matches[0]).toEqual(before);
  await score(page, 3, 1);
  await hit(page, 'Spiel speichern');
  await expect(page.getByRole('alert')).toContainText('ausdrücklich');
  await page.getByRole('checkbox', { name: 'Gegentor 2 entfernen' }).check();
  await hit(page, 'Spiel speichern');
  expect((await read(page)).matches[0]).toEqual(before);
  await hit(page, 'Abbrechen');
  expect((await read(page)).matches[0]).toEqual(before);
  await hit(page, 'Korrigieren');
  await score(page, 3, 1);
  await page.getByRole('checkbox', { name: 'Eigenes Tor 4 entfernen' }).check();
  await page.getByRole('checkbox', { name: 'Gegentor 2 entfernen' }).check();
  await save(page);
  expect((await read(page)).matches[0].events).toEqual(before.events.filter((_, index) => ![3, 5].includes(index)));
});

test('K3: Ungültige Minuten blockieren nur Tore, die im Spiel verbleiben', async ({ page }) => {
  const original = example.matches[1];
  await seed(page, [original]);
  await openHistory(page, '2026-10-17 · SV Beispielhausen · Auswärts · 1:0');
  const minute = group(page, 'Eigenes Tor 1').getByLabel('Spielminute');
  await minute.fill('-1');
  await hit(page, 'Spiel speichern');
  await expect(minute).toBeFocused();
  expect(await minute.evaluate((input) => input.validity.rangeUnderflow)).toBe(true);
  expect((await read(page)).matches[0]).toEqual(original);
  await score(page, 0, 0);
  await page.getByRole('checkbox', { name: 'Eigenes Tor 1 entfernen' }).check();
  await expect(minute).toBeDisabled();
  await save(page);
  await page.reload();
  await hit(page, '2026-10-17 · SV Beispielhausen · Auswärts · 0:0');
  expect((await read(page)).matches[0]).toMatchObject({ id: original.id, events: [] });
});

test('K4: 0:0 mit Teilkader und zwei Torwarten ohne Zeitangaben', async ({ page }) => {
  await seed(page);
  await openManual(page);
  await select(page, 'Kaderstand').selectOption('partial');
  await page.getByRole('checkbox', { name: 'Mika', exact: true }).check();
  for (const name of ['Mika', 'Noa']) await select(page, `Einsatz von ${name}`).selectOption('partOfMatch');
  await save(page);
  await page.reload();
  await hit(page, `2026-10-25 · ${opponent} · Auswärts · 0:0`);
  await expect(page.getByText('Bestätigte Torwarteinsätze: Mika (Teil des Spiels), Noa (Teil des Spiels)')).toBeVisible();
  const match = (await read(page)).matches[0];
  expect(match.goalkeeperAppearances).toEqual(['p-mika', 'p-noa'].map((playerId) => ({
    playerId, coverage: 'partOfMatch', startElapsedMs: null, endElapsedMs: null,
  })));
  expect(match.squad.completeness).toBe('partial');
  expect(match.events).toEqual([]);
});

test('K5/K8: Korrektur und Löschen speichern erst nach erfolgreichem Schreibvorgang', async ({ page }) => {
  await page.addInitScript(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (window.failWrite && key === 'spieltag-tracker') throw new Error('Testfehler');
      return write.call(this, key, value);
    };
  });
  const original = example.matches[1];
  const other = { ...original, id: 'm-copy' };
  await seed(page, [other, original]);
  const duplicate = '2026-10-17 · SV Beispielhausen · Auswärts · 1:0';
  await page.getByRole('button', { name: duplicate, exact: true }).first().click();
  await hit(page, 'Korrigieren');
  await page.getByLabel('Gegner').fill(opponent);
  await page.getByLabel('Datum').fill('2026-10-25');
  await page.getByLabel('Saison').fill('2025-26');
  await select(page, 'Spielort').selectOption('neutral');
  await page.getByLabel('Spieldauer in Minuten').fill('55');
  await group(page, 'Eigenes Tor 1').getByLabel('Spielminute').fill('0');
  await select(group(page, 'Eigenes Tor 1'), 'Torschütze').selectOption('p-noa');
  await page.evaluate(() => { window.failWrite = true; });
  await hit(page, 'Spiel speichern');
  await expect(page.getByRole('alert')).toContainText('Speichern fehlgeschlagen');
  await expect(page.getByLabel('Gegner')).toHaveValue(opponent);
  expect((await read(page)).matches).toEqual([other, original]);
  await page.evaluate(() => { window.failWrite = false; });
  await save(page);
  await page.reload();
  await hit(page, `2026-10-25 · ${opponent} · Neutral · 1:0`);
  const corrected = (await read(page)).matches[1];
  expect(corrected).toMatchObject({ id: original.id, opponent, date: '2026-10-25', seasonId: '2025-26', venue: 'neutral',
    clock: { elapsedMs: 3300000, runningSince: null }, events: [{ id: original.events[0].id, elapsedMs: 0, scorerId: 'p-noa' }] });
  await hit(page, 'Korrigieren');
  await page.getByLabel('Gegner').fill(original.opponent);
  await page.getByLabel('Datum').fill(original.date);
  await select(page, 'Spielort').selectOption(original.venue);
  await save(page);
  page.once('dialog', (dialog) => dialog.dismiss());
  await hit(page, 'Löschen');
  expect((await read(page)).matches).toHaveLength(2);
  await page.evaluate(() => { window.failWrite = true; });
  page.once('dialog', (dialog) => dialog.accept());
  await hit(page, 'Löschen');
  await expect(page.getByRole('alert')).toContainText('Speichern fehlgeschlagen');
  expect((await read(page)).matches).toHaveLength(2);
  await page.evaluate(() => { window.failWrite = false; });
  page.once('dialog', (dialog) => dialog.accept());
  await hit(page, 'Löschen');
  await page.reload();
  expect((await read(page)).matches).toEqual([other]);
  await expect(page.getByRole('button', { name: duplicate, exact: true })).toHaveCount(1);
});

test('K6: Live-Ergebnis 1:2 wird zu 2:1 ohne Änderung der übrig gebliebenen Ereignisse', async ({ page }) => {
  const original = example.matches[0];
  await seed(page, [original]);
  await openHistory(page, '2026-10-10 · FC Musterwiese · Heim · 1:2');
  await score(page, 2, 1);
  await page.getByRole('checkbox', { name: 'Gegentor 1 entfernen' }).check();
  await save(page);
  await page.reload();
  await hit(page, '2026-10-10 · FC Musterwiese · Heim · 2:1');
  const updated = (await read(page)).matches[0];
  expect(updated.id).toBe(original.id);
  expect(updated.clock).toEqual(original.clock);
  expect(updated.events.slice(0, -1)).toEqual(original.events.slice(1));
  expect(updated.events.at(-1)).toMatchObject({ sequence: 5, elapsedMs: null, positionUnknown: true });
});

test('K7: Manuelle Zuordnung entfernen leitet nur bei bekannter Position wieder ab', async ({ page }) => {
  const label = (goals) => `2026-10-10 · FC Musterwiese · Heim · 1:${goals}`;
  await seed(page, [example.matches[0]]);
  await openHistory(page, label(2));
  await score(page, 1, 3);
  await select(group(page, 'Gegentor 1'), 'Torwart').selectOption('');
  await select(group(page, 'Gegentor 3'), 'Torwart').selectOption('p-mika');
  await save(page);
  await page.reload();
  await hit(page, label(3));
  await expect(page.getByRole('listitem').filter({ hasText: 'Gegentor · Torwart: Unbekannt (manuell)' })).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: 'Gegentor · Torwart: Mika (manuell)' })).toBeVisible();
  await hit(page, 'Korrigieren');
  await select(group(page, 'Gegentor 1'), 'Torwart').selectOption({ label: 'Aus Spielverlauf ableiten' });
  await select(group(page, 'Gegentor 3'), 'Torwart').selectOption({ label: 'Zuordnung entfernen' });
  await page.getByRole('combobox', { name: /^Torwartwechsel 1/ }).selectOption('p-sam');
  await save(page);
  await page.reload();
  await hit(page, label(3));
  const goals = page.getByRole('listitem').filter({ hasText: 'Gegentor' });
  await expect(goals).toHaveText(['05:00Gegentor · Torwart: Mika', '05:00Gegentor · Torwart: Sam', 'UnbekanntGegentor · Torwart: Unbekannt']);
  const last = (await read(page)).matches[0].events.at(-1);
  expect(last).toMatchObject({ positionUnknown: true, elapsedMs: null });
  expect(last).not.toHaveProperty('concedingGoalkeeperId');
});

async function openCopyPreview(page, url) {
  const original = example.matches[1];
  const match = { ...original, events: [{ ...original.events[0], scorerId: 'p-mika', assistId: 'p-noa' }] };
  await seed(page, [match], url);
  await hit(page, '2026-10-17 · SV Beispielhausen · Auswärts · 1:0');
  return page.getByLabel('WhatsApp-Vorschau');
}

const shortText = 'Wir 1:0 SV Beispielhausen\n17.10.2026 · Auswärts';
const detailedText = `${shortText}\nTorschützen: Mika (1)\nVorlagen: Noa (1)`;

test('K9: Direkte WhatsApp-Kopie über die echte Chromium-Zwischenablage', async ({ context, page, baseURL }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: baseURL });
  const preview = await openCopyPreview(page);
  expect(await preview.textContent()).toBe(shortText);
  for (const withNames of [false, true]) {
    if (withNames) await page.getByRole('checkbox', { name: 'Torschützen und Vorlagen anzeigen' }).check();
    await hit(page, 'Text kopieren');
    await expect(page.getByRole('status')).toHaveText('Text kopiert.');
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied.replaceAll('\r\n', '\n')).toBe(withNames ? detailedText : shortText);
    expect(copied.replaceAll('\r\n', '\n')).toBe(await preview.textContent());
  }
});

test('K9: Eine verzögerte Kopie sperrt ihre Vorschaufassung und der Wechsel löscht die Meldung', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: (text) => new Promise((resolve) => {
      window.finishCopy = () => { window.copiedText = text; resolve(); };
    }) } });
  });
  const preview = await openCopyPreview(page);
  const toggle = page.getByRole('checkbox', { name: 'Torschützen und Vorlagen anzeigen' });
  await toggle.check();
  await hit(page, 'Text kopieren');
  await expect(toggle).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Text kopieren' })).toBeDisabled();
  await toggle.evaluate((input) => input.click());
  expect(await preview.textContent()).toBe(detailedText);
  await expect(page.getByRole('status')).toBeEmpty();
  await page.evaluate(() => window.finishCopy());
  await expect(page.getByRole('status')).toHaveText('Text kopiert.');
  expect(await page.evaluate(() => window.copiedText)).toBe(await preview.textContent());
  await toggle.uncheck();
  expect(await preview.textContent()).toBe(shortText);
  await expect(page.getByRole('status')).toBeEmpty();
});

async function expectManualCopy(page, preview) {
  await hit(page, 'Text kopieren');
  await expect(page.getByRole('status')).toHaveText('Text in der Vorschau markieren und im Auswahlmenü „Kopieren“ antippen.');
  await expect(preview).toBeVisible();
  await expect(preview).toHaveClass(/copy-preview-manual/);
  expect(await preview.evaluate((element) => getComputedStyle(element).userSelect)).toBe('text');
  await hit(page, 'Ganzen Text markieren');
  expect(await page.evaluate(() => window.getSelection().toString())).toBe(await preview.textContent());
}

test('K9: Ein erneutes Öffnen der Detailansicht wartet auf die vorherige Kopie', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: (text) => new Promise((resolve) => {
      window.finishCopy = () => { window.copiedText = text; resolve(); };
    }) } });
  });
  const preview = await openCopyPreview(page);
  await page.getByRole('checkbox', { name: 'Torschützen und Vorlagen anzeigen' }).check();
  await hit(page, 'Text kopieren');
  await hit(page, 'Zurück zur Spielübersicht');
  await hit(page, '2026-10-17 · SV Beispielhausen · Auswärts · 1:0');
  const copy = page.getByRole('button', { name: 'Text kopieren' });
  expect(await preview.textContent()).toBe(shortText);
  await expect(copy).toBeDisabled();
  await page.evaluate(() => window.finishCopy());
  await expect(copy).toBeEnabled();
  await expect(page.getByRole('status')).toBeEmpty();
  expect(await page.evaluate(() => window.copiedText)).toBe(detailedText);
  await hit(page, 'Text kopieren');
  await page.evaluate(() => window.finishCopy());
  await expect(page.getByRole('status')).toHaveText('Text kopiert.');
  expect(await page.evaluate(() => window.copiedText)).toBe(shortText);
});

async function openHttpCopyPreview(page, baseURL) {
  const insecure = 'http://spieltag-heimnetz.test';
  await page.route(`${insecure}/**`, async (route) => {
    const response = await route.fetch({ url: new URL(new URL(route.request().url()).pathname, baseURL).href });
    await route.fulfill({ response });
  });
  const preview = await openCopyPreview(page, insecure);
  expect(await page.evaluate(() => [window.isSecureContext, typeof navigator.clipboard])).toEqual([false, 'undefined']);
  return preview;
}

test('K9: Der Kopierbutton schreibt auch auf einer HTTP-Seite ohne Clipboard-API in die Zwischenablage', async ({ page, baseURL }) => {
  const preview = await openHttpCopyPreview(page, baseURL);
  await page.evaluate(() => {
    const pasteTarget = document.createElement('textarea');
    pasteTarget.setAttribute('aria-label', 'Einfügeprobe');
    document.body.append(pasteTarget);
  });
  const pasteTarget = page.getByRole('textbox', { name: 'Einfügeprobe' });
  for (const withNames of [false, true]) {
    if (withNames) await page.getByRole('checkbox', { name: 'Torschützen und Vorlagen anzeigen' }).check();
    await hit(page, 'Text kopieren');
    await expect(page.getByRole('status')).toHaveText('Text kopiert.');
    await pasteTarget.fill('');
    await pasteTarget.press('ControlOrMeta+V');
    await expect(pasteTarget).toHaveValue(await preview.textContent());
  }
});

test('K9: Lokale HTTP-Vorschau ohne erlaubten Kopierzugriff zeigt den ganzen Text zum Markieren', async ({ page, baseURL }) => {
  await page.addInitScript(() => { document.execCommand = () => false; });
  const preview = await openHttpCopyPreview(page, baseURL);
  expect(await preview.textContent()).toBe(shortText);
  await expectManualCopy(page, preview);
  await page.getByRole('checkbox', { name: 'Torschützen und Vorlagen anzeigen' }).check();
  expect(await preview.textContent()).toBe(detailedText);
  await expectManualCopy(page, preview);
});

test('K9: Ein abgelehnter Kopierzugriff meldet keinen Erfolg und bietet den Ersatzweg an', async ({ page }) => {
  await page.addInitScript(() => {
    document.execCommand = () => false;
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => new Promise((resolve, reject) => {
      window.rejectCopy = reject;
    }) } });
  });
  const preview = await openCopyPreview(page);
  await hit(page, 'Text kopieren');
  await expect(page.getByRole('status')).toBeEmpty();
  await page.evaluate(() => window.rejectCopy(new Error('Testfehler')));
  await expect(page.getByRole('status')).toContainText('Kopieren');
  await hit(page, 'Ganzen Text markieren');
  expect(await page.evaluate(() => window.getSelection().toString())).toBe(await preview.textContent());
});
