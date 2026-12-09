import { newId, summarize, venueLabels } from './match.js';

export const goalSides = ['own', 'opponent'];

export function validGoalCount(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

export function editCompletedMatch(previous, input) {
  if (previous && previous.status !== 'finished') throw new Error('Das Spiel ist noch offen.');
  const { date, opponent, seasonId, venue, squad, clock, initialGoalkeeperId, goalkeeperAppearances } = input;
  const parsedDate = new Date(`${date}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsedDate.getTime()) ||
      parsedDate.toISOString().slice(0, 10) !== date || !opponent.trim() || !seasonId.trim() || !Object.hasOwn(venueLabels, venue)) {
    throw new Error('Bitte fülle die Spielangaben vollständig aus.');
  }
  const live = previous?.source === 'live';
  if (!live && ((clock && !validGoalCount(clock.elapsedMs)) || input.goals.some(
    (goal) => !goal.removed && goal.elapsedMs != null && !validGoalCount(goal.elapsedMs),
  ))) throw new Error('Bitte gib eine gültige Spielzeit ein.');
  const originals = previous?.events ?? [];
  const edits = new Map(input.goals.filter((goal) => goal.id).map((goal) => [goal.id, goal]));
  const oldGoals = originals.filter((event) => event.type === 'goal');
  if (edits.size !== oldGoals.length || input.goals.filter((goal) => goal.id).length !== edits.size ||
      oldGoals.some((goal) => edits.get(goal.id)?.side !== goal.side) ||
      input.goals.some((goal) => !goalSides.includes(goal.side) || (!goal.id && goal.removed))) {
    throw new Error('Vorhandene Tore müssen einzeln übernommen oder zum Entfernen ausgewählt werden.');
  }
  for (const side of goalSides) {
    if (!validGoalCount(input.score[side]) || input.goals.filter((goal) => goal.side === side && !goal.removed).length !== input.score[side]) {
      throw new Error('Bitte gleiche die Torzeilen mit dem Ergebnis ab und wähle jedes entfallende Tor ausdrücklich aus.');
    }
  }

  function applyGoal(event, goal) {
    const updated = { ...event };
    if (!live) updated.elapsedMs = goal.elapsedMs;
    if (goal.side === 'own') {
      updated.scorerId = goal.scorerId ?? null;
      updated.assistId = goal.assistId ?? null;
    } else if (live && goal.keeperMode === 'derived') {
      delete updated.concedingGoalkeeperId;
    } else {
      updated.concedingGoalkeeperId = goal.concedingGoalkeeperId ?? null;
    }
    return updated;
  }

  const events = [];
  for (const event of originals) {
    if (event.type === 'goalkeeperChange') {
      const goalkeeperId = input.changes.has(event.id) ? input.changes.get(event.id) : event.goalkeeperId;
      events.push({ ...event, goalkeeperId });
    } else if (!edits.get(event.id).removed) {
      events.push(applyGoal(event, edits.get(event.id)));
    }
  }
  let nextSequence = previous?.nextSequence ?? 1;
  for (const goal of input.goals.filter(({ id }) => !id)) {
    const event = { id: newId(), sequence: nextSequence++, type: 'goal', side: goal.side, elapsedMs: null };
    if (live) event.positionUnknown = true;
    events.push(applyGoal(event, goal));
  }

  const match = {
    id: previous?.id ?? newId(), source: previous?.source ?? 'manual', status: 'finished',
    date, opponent: opponent.trim(), seasonId: seasonId.trim(), venue, squad,
    clock: live ? previous.clock : clock, initialGoalkeeperId: live ? initialGoalkeeperId : null,
    goalkeeperAppearances, pendingGoalId: null, nextSequence, events,
  };
  const full = goalkeeperAppearances.find(({ coverage }) => coverage === 'fullMatch');
  if (full && (goalkeeperAppearances.some(({ playerId }) => playerId !== full.playerId) ||
      (live && (initialGoalkeeperId !== full.playerId || events.some((event) => event.type === 'goalkeeperChange' && event.goalkeeperId !== full.playerId))) ||
      summarize(match).events.some((event) => event.type === 'goal' && event.side === 'opponent' &&
        event.concedingGoalkeeperId && event.concedingGoalkeeperId !== full.playerId))) {
    throw new Error('Der bestätigte Einsatz über das ganze Spiel passt nicht zur Torwartzuordnung. Bitte korrigiere den Einsatz.');
  }
  return match;
}

export function matchText(match, includeNames, nameOf) {
  const { own, opponent, events } = summarize(match);
  const lines = [`Wir ${own}:${opponent} ${match.opponent}`, `${match.date.split('-').reverse().join('.')} · ${venueLabels[match.venue]}`];
  if (includeNames) {
    const goals = events.filter((event) => event.type === 'goal' && event.side === 'own');
    for (const [field, label] of [['scorerId', 'Torschützen'], ['assistId', 'Vorlagen']]) {
      const counts = new Map();
      for (const goal of goals) {
        if (goal[field]) counts.set(goal[field], (counts.get(goal[field]) ?? 0) + 1);
      }
      if (counts.size) lines.push(`${label}: ${[...counts].map(([id, count]) => `${nameOf(id)} (${count})`).join(', ')}`);
    }
    const unknown = goals.filter((goal) => !goal.scorerId).length;
    if (unknown) lines.push(`Tore ohne bekannten Torschützen: ${unknown}`);
  }
  return lines.join('\n');
}
