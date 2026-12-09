import { expect, test } from '@playwright/test';
import { storageKey } from '../web/js/storage.js';

const name = 'FC Musterwiese';
const fixedTime = (second) => new Date(Date.UTC(2026, 9, 10, 12, 0, second));
const clock = (page) => page.locator('#clock');
const score = (page) => page.locator('[aria-label="Spielstand"]');
const readDatabase = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), storageKey);

async function seedRoster(page) {
  await page.addInitScript((key) => {
    if (localStorage.getItem(key) !== null) return;
    localStorage.setItem(key, JSON.stringify({ schemaVersion: 1, matches: [], players: [
      { id: 'mika', name: 'Mika', archived: false }, { id: 'noa', name: 'Noa', archived: false },
    ] }));
  }, storageKey);
}

async function createMatch(page, { venue = 'home', keeper = 'Mika', date } = {}) {
  await page.getByLabel('Gegner').fill(name);
  if (date) await page.getByLabel('Datum').fill(date);
  await page.getByLabel('Saison').fill('2026-27');
  await page.getByLabel('Spielort').selectOption(venue);
  await page.getByRole('checkbox', { name: 'Mika', exact: true }).check();
  await page.getByRole('checkbox', { name: 'Noa', exact: true }).check();
  if (keeper) await page.getByLabel('Starttorwart').selectOption({ label: keeper });
  await page.getByRole('button', { name: 'Spiel anlegen' }).click();
  return (await readDatabase(page)).matches.at(-1);
}

async function start(page, options) {
  await seedRoster(page);
  await page.goto('/');
  const match = await createMatch(page, options);
  await page.getByRole('button', { name: 'Spieluhr starten' }).click();
  return match;
}

function hit(page, name) {
  return page.getByRole('button', { name, exact: true }).click();
}

async function changeKeeper(page, button, label = 'Noa') {
  await page.getByLabel('Neuer Torwart').selectOption({ label });
  await hit(page, button);
}

async function interceptWrites(page) {
  await page.addInitScript(() => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (window.failMatchWrite && key === 'spieltag-tracker') throw new DOMException('Testfehler', 'QuotaExceededError');
      return setItem.call(this, key, value);
    };
  });
}

test('K1: Stammliste pflegen und Kader mit Saison, Spielort und Starttorwart wieder laden', async ({ page }) => {
  await page.goto('/');
  await page.getByText('Spielerstammliste', { exact: true }).click();
  for (const player of ['Mika', 'Noa', 'Sam']) {
    await page.getByLabel('Neuer Spielername').fill(player);
    await hit(page, 'Spieler hinzufügen');
  }
  const date = '2026-10-10';
  for (const [venue, venueLabel] of [
    ['home', 'Heim'], ['away', 'Auswärts'], ['neutral', 'Neutral'],
  ]) {
    const match = await createMatch(page, { venue, date });
    await page.reload();
    const data = await readDatabase(page);
    expect(data.matches.at(-1)).toEqual(match);
    expect(match.seasonId).toBe('2026-27');
    expect(match.venue).toBe(venue);
    expect(match.squad.members.map(({ nameAtMatch }) => nameAtMatch)).toEqual(['Mika', 'Noa']);
    expect(match.initialGoalkeeperId).toBe(data.players[0].id);
    await hit(page, 'Spieluhr starten');
    await hit(page, 'Tor für uns');
    await expect(page.getByRole('combobox', { name: 'Torschütze', exact: true }).locator('option')).toHaveText(['Unbekannt', 'Mika', 'Noa']);
    await hit(page, 'Spiel abschließen');
    await page.reload();
    await hit(page, `${date} · ${name} · ${venueLabel} · 1:0`);
    await expect(page.getByText('Wir : Gegner', { exact: true })).toBeVisible();
    await expect(score(page)).toHaveText('1:0');
    await expect(page.getByText(`${match.date} · ${match.seasonId} · ${venueLabel}`, { exact: true })).toBeVisible();
    await hit(page, 'Zurück zur Spielübersicht');
  }
  for (const venueLabel of ['Heim', 'Auswärts', 'Neutral']) {
    await expect(page.getByRole('button', { name: `${date} · ${name} · ${venueLabel} · 1:0`, exact: true })).toBeVisible();
  }
  const before = await readDatabase(page);
  if (!(await page.locator('details').evaluate((details) => details.open))) {
    await page.getByText('Spielerstammliste', { exact: true }).click();
  }
  await page.getByLabel('Name von Mika', { exact: true }).fill('Mika Neu');
  await page.getByRole('form', { name: 'Mika', exact: true }).getByRole('button', { name: 'Umbenennen' }).click();
  await page.getByRole('form', { name: 'Noa', exact: true }).getByRole('button', { name: 'Archivieren' }).click();
  const after = await readDatabase(page);
  expect(after.matches).toEqual(before.matches);
  expect(after.players[0]).toMatchObject({ id: before.players[0].id, name: 'Mika Neu' });
  expect(after.players[1]).toMatchObject({ id: before.players[1].id, archived: true });
  await expect(page.getByRole('checkbox', { name: 'Noa' })).toHaveCount(0);
});

test('Spielanlage behält Eingaben und Auswahlen beim Hinzufügen eines Spielers', async ({ page }) => {
  await seedRoster(page);
  await page.goto('/');
  await page.getByLabel('Gegner').fill('SV Beispielhausen');
  await page.getByLabel('Datum').fill('2026-10-17');
  await page.getByLabel('Saison').fill('2025-26');
  await page.getByLabel('Spielort').selectOption('away');
  await page.getByRole('checkbox', { name: 'Mika', exact: true }).check();
  await page.getByRole('checkbox', { name: 'Noa', exact: true }).check();
  await page.getByLabel('Starttorwart').selectOption('noa');

  await page.getByText('Spielerstammliste', { exact: true }).click();
  await page.getByLabel('Neuer Spielername').fill('Sam');
  await hit(page, 'Spieler hinzufügen');

  await expect(page.getByLabel('Gegner')).toHaveValue('SV Beispielhausen');
  await expect(page.getByLabel('Datum')).toHaveValue('2026-10-17');
  await expect(page.getByLabel('Saison')).toHaveValue('2025-26');
  await expect(page.getByLabel('Spielort')).toHaveValue('away');
  await expect(page.getByRole('checkbox', { name: 'Mika', exact: true })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Noa', exact: true })).toBeChecked();
  await expect(page.getByLabel('Starttorwart')).toHaveValue('noa');
  const newPlayer = page.getByRole('checkbox', { name: 'Sam', exact: true });
  await expect(newPlayer).not.toBeChecked();
  await newPlayer.check();
  await hit(page, 'Spiel anlegen');

  const { matches: [match] } = await readDatabase(page);
  expect(match).toMatchObject({ opponent: 'SV Beispielhausen', date: '2026-10-17', seasonId: '2025-26',
    venue: 'away', initialGoalkeeperId: 'noa' });
  expect(match.squad.members.map(({ nameAtMatch }) => nameAtMatch)).toEqual(['Mika', 'Noa', 'Sam']);
});

test('Bereits gespeicherte Spieler bleiben ohne Zugriff auf eine Startlistendatei verfügbar', async ({ page }) => {
  await seedRoster(page);
  const rosterRequests = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/local-roster.js') rosterRequests.push(request.url());
  });
  await page.goto('/');
  await page.reload();
  await expect(page.getByRole('checkbox', { name: 'Mika', exact: true })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Noa', exact: true })).toBeVisible();
  expect((await readDatabase(page)).players.map(({ name }) => name)).toEqual(['Mika', 'Noa']);
  expect(rosterRequests).toEqual([]);
});

test('K2: Laufende und pausierte Uhr bleiben nach Reload korrekt', async ({ page }) => {
  await page.clock.setFixedTime(fixedTime(0));
  const match = await start(page);
  await page.clock.setFixedTime(fixedTime(17));
  await page.reload();
  await expect(clock(page)).toHaveText('00:17');
  await expect(page.getByRole('button', { name: 'Pausieren' })).toBeVisible();
  await page.clock.setFixedTime(fixedTime(20));
  await hit(page, 'Pausieren');
  await page.clock.setFixedTime(fixedTime(35));
  await page.reload();
  await expect(clock(page)).toHaveText('00:20');
  await page.clock.setFixedTime(fixedTime(40));
  await hit(page, 'Fortsetzen');
  await page.clock.setFixedTime(fixedTime(45));
  await expect(clock(page)).toHaveText('00:25');
  expect((await readDatabase(page)).matches[0].id).toBe(match.id);
});

for (const [scorer, assist] of [[null, null], ['mika', null], [null, 'noa']]) {
  test(`K4: Tor überlebt Neuladen während der Auswahl (${scorer}, ${assist})`, async ({ page }) => {
    await start(page);
    await hit(page, 'Tor für uns');
    await expect(score(page)).toHaveText('1:0');
    const before = (await readDatabase(page)).matches[0];
    await page.reload();
    await expect(score(page)).toHaveText('1:0');
    await expect(page.getByRole('heading', { name: 'Torschütze und Vorlage' })).toBeVisible();
    expect((await readDatabase(page)).matches[0]).toEqual(before);
    if (scorer) await page.getByRole('combobox', { name: 'Torschütze', exact: true }).selectOption(scorer);
    if (assist) await page.getByRole('combobox', { name: 'Vorlage', exact: true }).selectOption(assist);
    await hit(page, 'Angaben übernehmen');
    await page.reload();
    const updated = (await readDatabase(page)).matches[0];
    expect(updated.events).toEqual([{ ...before.events[0], scorerId: scorer, assistId: assist }]);
    expect(updated.pendingGoalId).toBeNull();
    await expect(score(page)).toHaveText('1:0');
  });
}

test('Pausieren erhält Torschütze und Vorlage für dasselbe offene Tor', async ({ page }) => {
  await start(page);
  await hit(page, 'Tor für uns');
  const before = (await readDatabase(page)).matches[0];
  const scorer = page.getByRole('combobox', { name: 'Torschütze', exact: true });
  const assist = page.getByRole('combobox', { name: 'Vorlage', exact: true });
  await scorer.selectOption('mika');
  await assist.selectOption('noa');

  await hit(page, 'Pausieren');
  await expect(page.getByRole('button', { name: 'Fortsetzen' })).toBeVisible();
  await expect(scorer).toHaveValue('mika');
  await expect(assist).toHaveValue('noa');
  const paused = (await readDatabase(page)).matches[0];
  expect(paused.pendingGoalId).toBe(before.events[0].id);
  expect(paused.events).toEqual(before.events);

  await hit(page, 'Angaben übernehmen');
  await page.reload();
  const updated = (await readDatabase(page)).matches[0];
  expect(updated.events).toEqual([{ ...before.events[0], scorerId: 'mika', assistId: 'noa' }]);
  expect(updated.pendingGoalId).toBeNull();
  await expect(score(page)).toHaveText('1:0');
});

test('Torwartbestätigung bleibt beim Pausieren und Fortsetzen bis zum Abschluss ausgewählt', async ({ page }) => {
  await start(page);
  const confirmation = page.getByRole('checkbox', { name: 'Torwarteinsatz über das ganze Spiel bestätigen' });
  await confirmation.check();
  expect((await readDatabase(page)).matches[0].goalkeeperAppearances).toEqual([]);
  await hit(page, 'Pausieren');
  await expect(confirmation).toBeChecked();
  await hit(page, 'Fortsetzen');
  await expect(confirmation).toBeChecked();
  await hit(page, 'Spiel abschließen');
  expect((await readDatabase(page)).matches[0].goalkeeperAppearances).toEqual([
    expect.objectContaining({ playerId: 'mika', coverage: 'fullMatch' }),
  ]);
});

test('Gespeicherte Torwartbestätigung und offene Abwahl bleiben über Uhrwechsel erhalten', async ({ page }) => {
  await start(page);
  const saved = [{ playerId: 'mika', coverage: 'fullMatch', startElapsedMs: 0, endElapsedMs: null }];
  await page.evaluate(({ key, saved }) => {
    const data = JSON.parse(localStorage.getItem(key));
    data.matches[0].goalkeeperAppearances = saved;
    localStorage.setItem(key, JSON.stringify(data));
  }, { key: storageKey, saved });
  await page.reload();
  const confirmation = page.getByRole('checkbox', { name: 'Torwarteinsatz über das ganze Spiel bestätigen' });
  await expect(confirmation).toBeChecked();
  await hit(page, 'Pausieren');
  await expect(confirmation).toBeChecked();
  await hit(page, 'Fortsetzen');
  await expect(confirmation).toBeChecked();
  await confirmation.uncheck();
  await hit(page, 'Pausieren');
  await hit(page, 'Fortsetzen');
  await expect(confirmation).not.toBeChecked();
  expect((await readDatabase(page)).matches[0].goalkeeperAppearances).toEqual(saved);
  await hit(page, 'Spiel abschließen');
  expect((await readDatabase(page)).matches[0].goalkeeperAppearances).toEqual([]);
});

test('K5/K6: Start ohne Torwart, nachträgliche Wahl und Rückgängig nach Reload', async ({ page }) => {
  await page.clock.setFixedTime(fixedTime(0));
  await start(page, { keeper: null });
  await page.clock.setFixedTime(fixedTime(300));
  await hit(page, 'Pausieren');
  await hit(page, 'Gegentor');
  await changeKeeper(page, 'Torwart wählen');
  await hit(page, 'Gegentor');
  await expect(score(page)).toHaveText('0:2');
  const timeline = page.getByRole('listitem');
  await expect(timeline).toHaveText(['05:00Gegentor · Torwart: Unbekannt', '05:00Torwartwechsel · Noa', '05:00Gegentor · Torwart: Noa']);
  await hit(page, 'Rückgängig');
  await expect(score(page)).toHaveText('0:1');
  await expect(page.locator('.current-keeper')).toHaveText('Torwart: Noa');
  await hit(page, 'Rückgängig');
  await page.reload();
  await expect(score(page)).toHaveText('0:1');
  await expect(page.locator('.current-keeper')).toHaveText('Torwart: Unbekannt');
  await hit(page, 'Rückgängig');
  await expect(score(page)).toHaveText('0:0');
  await hit(page, 'Tor für uns');
  await hit(page, 'Rückgängig');
  await page.reload();
  await expect(score(page)).toHaveText('0:0');
  expect((await readDatabase(page)).matches[0].pendingGoalId).toBeNull();
});

test('K7: Ein Abschluss mit gleicher ID und lesender Ansicht', async ({ page }) => {
  await page.clock.setFixedTime(fixedTime(0));
  const open = await start(page);
  await hit(page, 'Gegentor');
  await changeKeeper(page, 'Torwart wechseln');
  await page.clock.setFixedTime(fixedTime(30));
  await hit(page, 'Spiel abschließen');
  await page.reload();
  await page.reload();
  const data = await readDatabase(page);
  expect(data.matches).toHaveLength(1);
  expect(data.matches[0]).toMatchObject({ id: open.id, status: 'finished', squad: open.squad,
    clock: { elapsedMs: 30000, runningSince: null }, events: [{ type: 'goal' }, { type: 'goalkeeperChange' }] });
  await hit(page, `${open.date} · ${name} · Heim · 0:1`);
  await expect(score(page)).toHaveText('0:1');
  await expect(clock(page)).toHaveText('00:30');
  await expect(page.getByRole('button', { name: 'Spiel abschließen' })).toHaveCount(0);
  await hit(page, 'Zurück zur Spielübersicht');
  const next = await createMatch(page);
  expect(next.id).not.toBe(open.id);
  expect((await readDatabase(page)).matches[0]).toEqual(data.matches[0]);
});

test('K7: Fehlgeschlagener Abschluss erhält den vollständigen Entwurf bis zum erneuten Abschluss', async ({ page }) => {
  await interceptWrites(page);
  const open = await start(page);
  await changeKeeper(page, 'Torwart wechseln');
  await hit(page, 'Tor für uns');
  const before = await readDatabase(page);
  await page.evaluate(() => { window.failMatchWrite = true; });
  await hit(page, 'Spiel abschließen');
  await expect(page.getByRole('alert')).toContainText('Speichern fehlgeschlagen');
  await expect(page.getByRole('heading', { name: 'Torschütze und Vorlage' })).toBeVisible();
  expect(await readDatabase(page)).toEqual(before);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Torschütze und Vorlage' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pausieren' })).toBeVisible();
  expect(await readDatabase(page)).toEqual(before);
  await hit(page, 'Spiel abschließen');
  await page.reload();
  const { matches } = await readDatabase(page);
  expect(matches).toHaveLength(1);
  expect(matches[0]).toMatchObject({ id: open.id, status: 'finished', pendingGoalId: null,
    events: before.matches[0].events, squad: before.matches[0].squad });
  await expect(page.getByRole('heading', { name: 'Abgeschlossene Spiele' })).toBeVisible();
});

test('K9: Fehler beim Speichern eines Tors zählt das Tor erst nach erfolgreicher Wiederholung', async ({ page }) => {
  await interceptWrites(page);
  await start(page);
  const before = await readDatabase(page);
  await page.evaluate(() => { window.failMatchWrite = true; });
  await hit(page, 'Tor für uns');
  await expect(page.getByRole('alert')).toContainText('Speichern fehlgeschlagen');
  await expect(score(page)).toHaveText('0:0');
  expect(await readDatabase(page)).toEqual(before);
  await page.evaluate(() => { window.failMatchWrite = false; });
  await hit(page, 'Tor für uns');
  await expect(score(page)).toHaveText('1:0');
  const { events, pendingGoalId } = (await readDatabase(page)).matches[0];
  expect(events).toHaveLength(1);
  expect(pendingGoalId).toBe(events[0].id);
});
