import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { editCompletedMatch, matchText } from '../web/js/completed-match.js';
import { hasCleanSheet, summarize } from '../web/js/match.js';

const plan = readFileSync(new URL('../docs/plan-phase-1-live.md', import.meta.url), 'utf8');
const { matches: [live] } = JSON.parse(plan.match(/```json\r?\n([\s\S]+?)\r?\n```/)[1]);

const input = (previous) => ({
  ...live, goalkeeperAppearances: [], changes: new Map(),
  score: previous ? { own: 1, opponent: 2 } : { own: 0, opponent: 0 },
  goals: previous ? previous.events.filter(({ type }) => type === 'goal').map((event) => ({
    ...event, keeperMode: 'derived',
  })) : [],
});

test('K1–3: Pflichtangaben und Toranzahl werden auch außerhalb des Formulars geprüft', () => {
  assert.throws(() => editCompletedMatch(undefined, { ...input(), seasonId: '' }), /Spielangaben/);
  for (const side of ['own', 'opponent']) {
    for (const value of [-1, 0.5]) {
      const draft = input();
      draft.score[side] = value;
      assert.throws(() => editCompletedMatch(undefined, draft), /Ergebnis/);
    }
    for (const previous of [undefined, live]) {
      const draft = input(previous);
      if (previous) draft.score[side]--;
      else draft.goals.push({ side });
      assert.throws(() => editCompletedMatch(previous, draft), /entfallende Tor/);
      if (previous) {
        draft.goals.splice(draft.goals.findIndex((goal) => goal.side === side), 1);
        assert.throws(() => editCompletedMatch(previous, draft), /Vorhandene Tore/);
      }
    }
  }
});

test('K4: Nachgetragene Teileinsätze mit unbekannter Zeit zählen einzeln und ergeben kein Zu-null-Spiel', () => {
  const draft = input();
  draft.clock = null;
  draft.goalkeeperAppearances = ['p-mika', 'p-noa'].map((playerId) => ({
    playerId, coverage: 'partOfMatch', startElapsedMs: null, endElapsedMs: null,
  }));
  const match = editCompletedMatch(undefined, draft);
  assert.deepEqual(match.goalkeeperAppearances, draft.goalkeeperAppearances);
  assert.ok(match.goalkeeperAppearances.every(({ playerId }) => !hasCleanSheet(match, playerId)));
});

test('K2: Ein 4:2 zählt alle Tore unabhängig von Torschützen, Vorlagen und Torwart', () => {
  const draft = input();
  draft.score = { own: 4, opponent: 2 };
  draft.goals = [
    ...Array.from({ length: 3 }, () => ({ side: 'own', scorerId: 'p-mika', elapsedMs: null })),
    { side: 'own', assistId: 'p-noa', elapsedMs: null },
    { side: 'opponent', concedingGoalkeeperId: 'p-mika', elapsedMs: null },
    { side: 'opponent', elapsedMs: null },
  ];
  const { own, opponent, events } = summarize(editCompletedMatch(undefined, draft));
  assert.deepEqual([own, opponent], [4, 2]);
  assert.equal(events[3].scorerId, null);
  assert.equal(events[3].assistId, 'p-noa');
  assert.equal(events[5].concedingGoalkeeperId, null);
});

test('K6–7: Nur Tore mit bekannter Position leiten den Torwart aus der Folge ab', () => {
  const draft = input(live);
  draft.score.opponent = 3;
  draft.goals[0].keeperMode = 'explicit';
  draft.goals.push({ side: 'opponent', concedingGoalkeeperId: 'p-mika' });
  const corrected = editCompletedMatch(live, draft);
  const values = (match) => summarize(match).events.filter(({ side }) => side === 'opponent').map((event) => event.concedingGoalkeeperId);
  assert.deepEqual(values(corrected), [null, 'p-noa', 'p-mika']);
  const next = input(corrected);
  next.score.opponent = 3;
  const updated = editCompletedMatch(corrected, next);
  assert.deepEqual(values(updated), ['p-mika', 'p-noa', null]);
  assert.deepEqual(updated.events.slice(0, -1), live.events);
  assert.equal(updated.events.at(-1).positionUnknown, true);
  assert.deepEqual(updated.clock, live.clock);
});

test('K7: Ein bestätigter durchgehender Einsatz verträgt keinen widersprechenden Wechsel oder eine andere Gegentorzuordnung', () => {
  const draft = input(live);
  draft.goalkeeperAppearances = [{ playerId: 'p-mika', coverage: 'fullMatch' }];
  assert.throws(() => editCompletedMatch(live, draft), /ganze Spiel/);
  draft.changes.set('e-2', 'p-mika');
  draft.goals[0] = { ...draft.goals[0], keeperMode: 'explicit', concedingGoalkeeperId: 'p-noa' };
  assert.throws(() => editCompletedMatch(live, draft), /ganze Spiel/);
});

test('K9: WhatsApp-Kurzfassung bleibt namenlos, Vorschau mit Details zählt bekannte und unbekannte Tore', () => {
  const match = { ...live, venue: 'away', events: [
    { type: 'goal', side: 'own', sequence: 1, scorerId: 'mika', assistId: 'noa' },
    { type: 'goal', side: 'own', sequence: 2 },
  ] };
  const nameOf = (id) => ({ mika: 'Mika', noa: 'Noa' })[id];
  assert.equal(matchText(match, false, nameOf), 'Wir 2:0 FC Musterwiese\n10.10.2026 · Auswärts');
  assert.match(matchText(match, true, nameOf), /Torschützen: Mika \(1\)\nVorlagen: Noa \(1\)\nTore ohne bekannten Torschützen: 1$/);
});
