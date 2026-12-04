import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { appendEvent, createMatch, finishMatch, hasCleanSheet, summarize, toggleClock, undoEvent } from '../web/js/match.js';
import { loadDatabase, saveDatabase, storageKey } from '../web/js/storage.js';

const plan = readFileSync(new URL('../docs/plan-phase-1-live.md', import.meta.url), 'utf8');
const example = JSON.parse(plan.match(/```json\r?\n([\s\S]+?)\r?\n```/)[1]);

test('K1: Die gewählten Spieltagsnamen werden als eigener Stand gespeichert', () => {
  const players = [{ id: 'mika', name: 'Mika', archived: false }];
  const match = createMatch({ date: '2026-10-10', opponent: 'FC Musterwiese', seasonId: '2026-27',
    venue: 'home', members: players.map(({ id, name }) => ({ playerId: id, nameAtMatch: name })), initialGoalkeeperId: 'mika' });
  players[0].name = 'Mika Neu';
  players[0].archived = true;
  assert.deepEqual(match.squad, { completeness: 'complete', members: [{ playerId: 'mika', nameAtMatch: 'Mika' }] });
});

for (const initialGoalkeeperId of ['mika', null]) {
  for (const step of [0, 100]) {
    test(`K5/K6: Torwart ${initialGoalkeeperId ?? 'unbekannt'}, ${step} ms Abstand und Rückgängig`, () => {
      let match = toggleClock(createMatch({ initialGoalkeeperId }), 0);
      match = appendEvent(match, { type: 'goal', side: 'opponent' }, 300000);
      match = appendEvent(match, { type: 'goalkeeperChange', goalkeeperId: 'noa' }, 300000 + step);
      match = appendEvent(match, { type: 'goal', side: 'opponent' }, 300000 + step * 2);
      const { own, opponent, goalkeeperId, events } = summarize({ ...match, events: [...match.events].reverse() });
      assert.deepEqual([own, opponent, goalkeeperId], [0, 2, 'noa']);
      const goals = events.filter(({ type }) => type === 'goal');
      assert.deepEqual(goals.map(({ concedingGoalkeeperId }) => concedingGoalkeeperId), [initialGoalkeeperId, 'noa']);
      assert.ok(goals.every(({ elapsedMs }) => Math.floor(elapsedMs / 1000) === 300));
      match = undoEvent(match);
      assert.equal(summarize(match).opponent, 1);
      assert.equal(summarize(match).goalkeeperId, 'noa');
      match = undoEvent(match);
      assert.equal(summarize(match).opponent, 1);
      assert.equal(summarize(match).goalkeeperId, initialGoalkeeperId);
      match = undoEvent(match);
      assert.equal(summarize(match).opponent, 0);
      assert.equal(match.nextSequence, 4);
    });
  }
}

test('K8: Alle Planbeispiele sind lesbar und bilden Kader und Spielstand ab', () => {
  const { data } = loadDatabase({ getItem: () => JSON.stringify(example) });
  assert.deepEqual(data.matches.map(({ squad }) => squad.completeness), ['complete', 'unknown', 'partial']);
  assert.deepEqual(data.matches.map(({ squad }) => squad.members.length), [3, 0, 2]);
  assert.deepEqual(data.matches.map((match) => {
    const { own, opponent } = summarize(match);
    return [own, opponent];
  }), [[1, 2], [1, 0], [0, 0]]);
  const [, win] = data.matches;
  assert.equal(win.clock, null);
  assert.equal(hasCleanSheet(win, 'p-mika'), true);
  assert.equal(hasCleanSheet({ ...win, goalkeeperAppearances: [] }, 'p-mika'), false);

  const conceded = { type: 'goal', side: 'opponent', elapsedMs: null };
  const manual = { ...win, initialGoalkeeperId: 'p-noa', events: [
    { ...conceded, sequence: 1, concedingGoalkeeperId: 'p-mika' },
    { ...conceded, sequence: 2, concedingGoalkeeperId: null },
  ] };
  assert.deepEqual(summarize(manual).events.map(({ concedingGoalkeeperId }) => concedingGoalkeeperId), ['p-mika', null]);
  assert.equal(hasCleanSheet(manual, 'p-mika'), false);
});

test('K10: Zwei bestätigte Teileinsätze ohne Zeitwerte ergeben kein Zu-null-Spiel', () => {
  const [, , draw] = example.matches;
  assert.equal(draw.squad.completeness, 'partial');
  assert.equal(draw.clock, null);
  assert.deepEqual(draw.goalkeeperAppearances, ['p-mika', 'p-noa'].map((playerId) => ({
    playerId, coverage: 'partOfMatch', startElapsedMs: null, endElapsedMs: null,
  })));
  for (const { playerId } of draw.goalkeeperAppearances) assert.equal(hasCleanSheet(draw, playerId), false);
});

test('Ein vollständig bestätigter Live-Einsatz bleibt nach dem Abschluss gespeichert', () => {
  const open = toggleClock(createMatch({ initialGoalkeeperId: 'mika' }), 1000);
  const finished = finishMatch(open, 3000, true);
  assert.deepEqual(finished.goalkeeperAppearances, [
    { playerId: 'mika', coverage: 'fullMatch', startElapsedMs: 0, endElapsedMs: 2000 },
  ]);
  assert.equal(hasCleanSheet(finished, 'mika'), true);
});

test('Ein veralteter Tab überschreibt den neueren gespeicherten Stand nicht', () => {
  const values = new Map();
  const storage = { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  const stale = loadDatabase(storage);
  saveDatabase(storage, stale, example);
  assert.throws(() => saveDatabase(storage, stale, stale.data), /anderen Tab/);
  assert.equal(values.get(storageKey), JSON.stringify(example));
});
