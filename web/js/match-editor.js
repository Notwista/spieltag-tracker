import { button, field, node, option } from './elements.js';
import { editCompletedMatch, goalSides, validGoalCount } from './completed-match.js';
import { summarize, venueLabels } from './match.js';

function select(options, value) {
  const control = node('select', {}, ...options.map(([id, label]) => option(id, label)));
  control.value = value;
  return control;
}

function input(type, value, attributes = {}) {
  const control = node('input', { type, ...attributes });
  control.value = value ?? '';
  return control;
}

function selectedPlayer(players, value) {
  return select([['', 'Unbekannt'], ...players.map(({ id, name }) => [id, name])], value ?? '');
}

function timeInMinutes(ms) {
  return ms == null ? '' : ms / 60000;
}

function readTime(control) {
  return control.value === '' ? null : Math.round(control.valueAsNumber * 60000);
}

function goalRow(event, side, live, players, number, onRemove) {
  const own = side === 'own';
  const label = `${own ? 'Eigenes Tor' : 'Gegentor'} ${number}`;
  const row = node('fieldset', { class: 'editor-goal' }, node('legend', {}, label));
  const removed = input('checkbox', '');
  const minute = input('number', timeInMinutes(event?.elapsedMs), { min: '0', step: 'any' });
  const scorer = selectedPlayer(players, event?.scorerId);
  const assist = selectedPlayer(players, event?.assistId);
  const keeper = selectedPlayer(players, event?.concedingGoalkeeperId);
  if (live) {
    keeper.prepend(option('derived', event && !event.positionUnknown ? 'Aus Spielverlauf ableiten' : 'Zuordnung entfernen'));
    if (!event || !Object.hasOwn(event, 'concedingGoalkeeperId')) keeper.value = 'derived';
    const timeLabel = event?.elapsedMs == null ? 'Unbekannt' : `${timeInMinutes(event.elapsedMs).toFixed(2)} min`;
    row.append(node('p', {}, `Spielzeit: ${timeLabel}`));
  } else {
    row.append(field('Spielminute', minute));
  }
  if (own) row.append(field('Torschütze', scorer), field('Vorlage', assist));
  else row.append(field('Torwart', keeper));
  const hasDetails = () => minute.value !== '' || scorer.value !== '' || assist.value !== '' ||
    (keeper.value !== '' && keeper.value !== 'derived');
  if (event) {
    row.append(node('label', { class: 'check' }, removed, `${label} entfernen`));
    removed.addEventListener('change', () => {
      for (const control of [minute, scorer, assist, keeper]) control.disabled = removed.checked;
      onRemove();
    });
  } else {
    row.append(button('Torzeile entfernen', () => onRemove(row)));
  }
  return { row, event, removed, hasDetails, read: () => ({
    id: event?.id, side, removed: removed.checked, elapsedMs: readTime(minute),
    scorerId: scorer.value || null, assistId: assist.value || null,
    keeperMode: keeper.value === 'derived' ? 'derived' : 'explicit',
    concedingGoalkeeperId: keeper.value && keeper.value !== 'derived' ? keeper.value : null,
  }) };
}

function goalEditor(match, side, players, count) {
  const live = match?.source === 'live';
  const rows = [];
  let nextNumber = 1;
  const list = node('div', { class: 'editor-rows' });
  const hint = node('p', { role: 'status' });
  const originals = match?.events.filter((event) => event.type === 'goal' && event.side === side)
    .sort((a, b) => a.sequence - b.sequence) ?? [];
  function removeRow(index) {
    rows[index].row.remove();
    rows.splice(index, 1);
  }
  function syncRows() {
    const target = count.valueAsNumber;
    if (!count.validity.valid || !validGoalCount(target)) return;
    const activeCount = () => rows.filter(({ removed }) => !removed.checked).length;
    for (let index = rows.length - 1; index >= 0 && activeCount() > target; index--) {
      const entry = rows[index];
      if (!entry.event && !entry.hasDetails()) removeRow(index);
    }
    for (let active = activeCount(); active < target; active++) {
      addRow(undefined);
    }
    hint.textContent = activeCount() > target ? 'Wähle die entfallenden Tore aus, bevor du speicherst.' : '';
  }
  function addRow(event) {
    const entry = goalRow(event, side, live, players, nextNumber++, (row) => {
      if (row) {
        removeRow(rows.findIndex((entry) => entry.row === row));
        if (count.valueAsNumber > rows.filter(({ removed }) => !removed.checked).length) count.stepDown();
      }
      syncRows();
    });
    rows.push(entry);
    list.append(entry.row);
  }
  originals.forEach(addRow);
  count.addEventListener('input', syncRows);
  return { view: node('section', { class: 'editor-section' }, hint, list), read: () => rows.map((row) => row.read()) };
}

function squadEditor(match, players) {
  const completeness = select([['unknown', 'Unbekannt'], ['partial', 'Teilweise bekannt'], ['complete', 'Vollständig bekannt']],
    match?.squad.completeness ?? 'unknown');
  const previous = new Map(match?.squad.members.map((member) => [member.playerId, member]));
  const choices = players.map((player) => {
    const control = input('checkbox', player.id);
    control.checked = previous.has(player.id);
    return { player, control };
  });
  const list = node('div', {}, ...choices.map(({ player, control }) => node('label', { class: 'check' }, control,
    previous.get(player.id)?.nameAtMatch ?? player.name)));
  const update = () => { list.hidden = completeness.value === 'unknown'; };
  completeness.addEventListener('change', update);
  update();
  return { view: node('fieldset', {}, node('legend', {}, 'Spieltagkader'), field('Kaderstand', completeness), list), read: () => ({
    completeness: completeness.value,
    members: completeness.value === 'unknown' ? [] : choices.filter(({ control }) => control.checked)
      .map(({ player }) => previous.get(player.id) ?? { playerId: player.id, nameAtMatch: player.name }),
  }) };
}

function keeperEditor(match, players) {
  const live = match?.source === 'live';
  const initial = selectedPlayer(players, match?.initialGoalkeeperId);
  const changes = (match?.events ?? []).filter(({ type }) => type === 'goalkeeperChange').map((event) => ({
    event, control: selectedPlayer(players, event.goalkeeperId),
  }));
  const previous = new Map(match?.goalkeeperAppearances.map((entry) => [entry.playerId, entry]));
  const appearances = players.map(({ id, name }) => {
    const control = select([['', 'Unbestätigt'], ['unknown', 'Umfang unbekannt'], ['partOfMatch', 'Teil des Spiels'], ['fullMatch', 'Ganzes Spiel']],
      previous.get(id)?.coverage ?? '');
    return { id, view: field(`Einsatz von ${name}`, control), control };
  });
  const view = node('fieldset', {}, node('legend', {}, 'Torwarte'));
  if (live) view.append(field('Starttorwart', initial), ...changes.map(({ event, control }, index) =>
    field(`Torwartwechsel ${index + 1} (${timeInMinutes(event.elapsedMs)} min)`, control)));
  view.append(...appearances.map(({ view }) => view));
  return { view, read: () => ({
    initialGoalkeeperId: initial.value || null,
    changes: new Map(changes.map(({ event, control }) => [event.id, control.value || null])),
    goalkeeperAppearances: appearances.filter(({ control }) => control.value).map(({ id, control }) => ({
      playerId: id, coverage: control.value,
      startElapsedMs: previous.get(id)?.startElapsedMs ?? null,
      endElapsedMs: previous.get(id)?.endElapsedMs ?? null,
    })),
  }) };
}

export function matchEditor(match, players, defaultDate, onSave, onCancel, showError) {
  const result = match ? summarize(match) : { own: 0, opponent: 0 };
  const date = input('date', match?.date ?? defaultDate, { required: '' });
  const opponent = input('text', match?.opponent, { required: '', maxlength: '100' });
  const season = input('text', match?.seasonId, { required: '', maxlength: '30' });
  const venue = select(Object.entries(venueLabels), match?.venue ?? 'home');
  const duration = input('number', timeInMinutes(match?.clock?.elapsedMs), { min: '0', step: 'any' });
  const count = (value) => input('number', value, { min: '0', max: String(Math.max(999, value)), step: '1', required: '' });
  const counts = { own: count(result.own), opponent: count(result.opponent) };
  const goals = goalSides.map((side) => goalEditor(match, side, players, counts[side]));
  const squad = squadEditor(match, players);
  const keepers = keeperEditor(match, players);
  const form = node('form', { class: 'panel setup' }, node('h1', {}, match ? 'Spiel korrigieren' : 'Spiel nachtragen'),
    field('Gegner', opponent), node('div', { class: 'form-grid' }, field('Datum', date), field('Saison', season), field('Spielort', venue)),
    node('div', { class: 'form-grid' }, field('Tore für uns', counts.own), field('Gegentore', counts.opponent)));
  if (match?.source !== 'live') form.append(field('Spieldauer in Minuten', duration));
  form.append(...goals.map(({ view }) => view), squad.view, keepers.view,
    node('div', { class: 'row' }, node('button', { class: 'primary' }, 'Spiel speichern'), button('Abbrechen', onCancel)));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const elapsedMs = readTime(duration);
    let updated;
    try {
      updated = editCompletedMatch(match, {
        date: date.value, opponent: opponent.value, seasonId: season.value, venue: venue.value,
        clock: elapsedMs === null ? null : { elapsedMs, runningSince: null }, squad: squad.read(), ...keepers.read(),
        score: { own: counts.own.valueAsNumber, opponent: counts.opponent.valueAsNumber },
        goals: goals.flatMap(({ read }) => read()),
      });
    } catch (error) {
      showError(error.message);
      return;
    }
    onSave(updated);
  });
  return form;
}
