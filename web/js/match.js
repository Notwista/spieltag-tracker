export const venueLabels = { home: 'Heim', away: 'Auswärts', neutral: 'Neutral' };

export function newId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function createMatch({ date, opponent, seasonId, venue, members, initialGoalkeeperId }) {
  return {
    id: newId(), source: 'live', status: 'ready', date, opponent, seasonId, venue,
    squad: { completeness: 'complete', members },
    clock: { elapsedMs: 0, runningSince: null },
    initialGoalkeeperId, goalkeeperAppearances: [], pendingGoalId: null,
    nextSequence: 1, events: [],
  };
}

export function elapsedTime(clock, now) {
  if (!clock) return null;
  return clock.elapsedMs + (clock.runningSince === null ? 0 : Math.max(0, now - clock.runningSince));
}

export function toggleClock(match, now) {
  if (match.status === 'finished') return match;
  const clock = match.clock.runningSince === null
    ? { ...match.clock, runningSince: now }
    : { elapsedMs: elapsedTime(match.clock, now), runningSince: null };
  return { ...match, status: 'active', clock };
}

export function appendEvent(match, event, now) {
  if (match.status !== 'active' || match.pendingGoalId !== null) return match;
  const entry = { ...event, id: newId(), sequence: match.nextSequence, elapsedMs: elapsedTime(match.clock, now) };
  const pendingGoalId = entry.type === 'goal' && entry.side === 'own' ? entry.id : null;
  return { ...match, nextSequence: match.nextSequence + 1, events: [...match.events, entry], pendingGoalId };
}

export function saveGoalDetails(match, details) {
  if (!match.pendingGoalId) return match;
  const events = match.events.map((event) => event.id === match.pendingGoalId ? { ...event, ...details } : event);
  return { ...match, events, pendingGoalId: null };
}

function orderedEvents(match) {
  return [...match.events].sort((a, b) => a.sequence - b.sequence);
}

export function undoEvent(match) {
  if (match.status !== 'active' || !match.events.length) return match;
  const ordered = orderedEvents(match);
  const removed = ordered.pop();
  return { ...match, events: ordered, pendingGoalId: match.pendingGoalId === removed.id ? null : match.pendingGoalId };
}

export function summarize(match) {
  let own = 0;
  let opponent = 0;
  let goalkeeperId = match.initialGoalkeeperId;
  const events = orderedEvents(match).map((event) => {
    if (event.type === 'goalkeeperChange') goalkeeperId = event.goalkeeperId;
    if (event.type !== 'goal') return event;
    if (event.side === 'own') {
      own += 1;
      return event;
    }
    opponent += 1;
    const derived = match.source === 'live' && !event.positionUnknown ? goalkeeperId : null;
    const assigned = Object.hasOwn(event, 'concedingGoalkeeperId') ? event.concedingGoalkeeperId : derived;
    return { ...event, concedingGoalkeeperId: assigned ?? null };
  });
  return { own, opponent, goalkeeperId, events };
}

export function canConfirmFullMatch(match) {
  const playerId = match.initialGoalkeeperId;
  return match.status === 'active' && playerId !== null &&
    match.goalkeeperAppearances.every((appearance) => appearance.playerId === playerId) &&
    match.events.every((event) => event.type !== 'goalkeeperChange' || event.goalkeeperId === playerId) &&
    match.events.every((event) => !event.concedingGoalkeeperId || event.concedingGoalkeeperId === playerId);
}

export function finishMatch(match, now, confirmed) {
  if (match.status !== 'active') return match;
  const elapsedMs = elapsedTime(match.clock, now);
  const goalkeeperAppearances = confirmed && canConfirmFullMatch(match)
    ? [{ playerId: match.initialGoalkeeperId, coverage: 'fullMatch', startElapsedMs: 0, endElapsedMs: elapsedMs }]
    : match.goalkeeperAppearances.filter(({ coverage }) => coverage !== 'fullMatch');
  return { ...match, status: 'finished', clock: { elapsedMs, runningSince: null }, pendingGoalId: null, goalkeeperAppearances };
}

export function hasCleanSheet(match, playerId) {
  return match.status === 'finished' && summarize(match).opponent === 0 && match.goalkeeperAppearances.some(
    (appearance) => appearance.playerId === playerId && appearance.coverage === 'fullMatch',
  );
}
