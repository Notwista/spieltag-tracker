import {
  appendEvent, canConfirmFullMatch, createMatch, elapsedTime, finishMatch, newId,
  saveGoalDetails, summarize, toggleClock, undoEvent, venueLabels,
} from './match.js';
import { loadDatabase, saveDatabase } from './storage.js';

const root = document.querySelector('#app');
const errorMessage = document.querySelector('#error');
let snapshot;
let clockMatch;
let historyId;
let rosterExpanded = false;

function showError(message) {
  errorMessage.textContent = message;
  errorMessage.hidden = false;
}

function save(data) {
  try {
    snapshot = saveDatabase(window.localStorage, snapshot, data);
  } catch (error) {
    showError(`Speichern fehlgeschlagen. ${error.message}`);
    return;
  }
  errorMessage.hidden = true;
  render();
}

function saveMatch(match) {
  const { data } = snapshot;
  const exists = data.matches.some(({ id }) => id === match.id);
  const matches = exists ? data.matches.map((entry) => entry.id === match.id ? match : entry) : [...data.matches, match];
  save({ ...data, matches });
}

function node(tag, attributes = {}, ...children) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.append(...children);
  return element;
}

function button(label, action, attributes = {}) {
  const control = node('button', { type: 'button', ...attributes }, label);
  control.addEventListener('click', action);
  return control;
}

function field(label, control) {
  return node('label', {}, node('span', {}, label), control);
}

function option(value, label) {
  return node('option', { value }, label);
}

function playerSelect(name, members, emptyLabel) {
  return node('select', { name }, option('', emptyLabel), ...members.map(
    ({ playerId, nameAtMatch }) => option(playerId, nameAtMatch),
  ));
}

function roster(data) {
  const details = node('details', { class: 'panel' }, node('summary', {}, 'Spielerstammliste'));
  details.open = rosterExpanded;
  details.addEventListener('toggle', () => { rosterExpanded = details.open; });
  const addPlayer = node('form', { class: 'row roster-form' },
    field('Neuer Spielername', node('input', { name: 'name', required: '', maxlength: '80' })),
    node('button', {}, 'Spieler hinzufügen'));
  addPlayer.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = new FormData(addPlayer).get('name').trim();
    if (name) save({ ...data, players: [...data.players, { id: newId(), name, archived: false }] });
  });
  details.append(addPlayer);
  for (const player of data.players) {
    if (player.archived) continue;
    const change = (patch) => save({ ...data, players: data.players.map(
      (entry) => entry.id === player.id ? { ...player, ...patch } : entry,
    ) });
    const form = node('form', { class: 'row roster-form' },
      field(`Name von ${player.name}`, node('input', { name: 'name', value: player.name, maxlength: '80', required: '' })),
      node('button', {}, 'Umbenennen'), button('Archivieren', () => change({ archived: true })));
    form.setAttribute('aria-label', player.name);
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const name = new FormData(form).get('name').trim();
      if (name) change({ name });
    });
    details.append(form);
  }
  return details;
}

function localDate(date) {
  const part = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${part(date.getMonth() + 1)}-${part(date.getDate())}`;
}

function setup(data, draft) {
  const today = new Date();
  const year = today.getFullYear() - (today.getMonth() < 6 ? 1 : 0);
  const season = `${year}-${String(year + 1).slice(-2)}`;
  const players = data.players.filter((player) => !player.archived);
  const selectedIds = new Set(draft?.getAll('squad'));
  const goalkeeper = playerSelect('goalkeeper', [], 'Unbekannt');
  const squad = node('fieldset', {}, node('legend', {}, 'Spieltagkader'));
  for (const player of players) {
    const selectPlayer = node('input', { type: 'checkbox', name: 'squad', value: player.id });
    selectPlayer.checked = selectedIds.has(player.id);
    squad.append(node('label', { class: 'check' }, selectPlayer, player.name));
  }
  if (!players.length) squad.append(node('p', {}, 'Spieler legst du in der Spielerstammliste an.'));

  const form = node('form', { class: 'panel setup' }, node('h1', {}, 'Spiel anlegen'),
    field('Gegner', node('input', { name: 'opponent', value: draft?.get('opponent') ?? '', required: '', maxlength: '100' })),
    node('div', { class: 'form-grid' },
      field('Datum', node('input', { type: 'date', name: 'date', value: draft?.get('date') ?? localDate(today), required: '' })),
      field('Saison', node('input', { name: 'seasonId', value: draft?.get('seasonId') ?? season, required: '', maxlength: '30' })),
      field('Spielort', node('select', { name: 'venue' }, ...Object.entries(venueLabels).map(([id, label]) => option(id, label))))),
    squad, field('Starttorwart', goalkeeper), node('button', { class: 'primary' }, 'Spiel anlegen'));
  form.elements.namedItem('venue').value = draft?.get('venue') ?? 'home';

  function selectedMembers() {
    const selected = new Set(new FormData(form).getAll('squad'));
    return players.filter(({ id }) => selected.has(id)).map(({ id, name }) => ({ playerId: id, nameAtMatch: name }));
  }

  function refreshGoalkeepers(previous) {
    const members = selectedMembers();
    const options = playerSelect('goalkeeper', members, 'Unbekannt');
    goalkeeper.replaceChildren(...options.children);
    goalkeeper.value = members.some(({ playerId }) => playerId === previous) ? previous : '';
  }
  refreshGoalkeepers(draft?.get('goalkeeper'));
  squad.addEventListener('change', () => refreshGoalkeepers(goalkeeper.value));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const values = new FormData(form);
    const opponent = values.get('opponent').trim();
    const seasonId = values.get('seasonId').trim();
    if (!opponent || !seasonId) {
      showError('Bitte gib einen Gegner und eine Saison ein.');
      return;
    }
    saveMatch(createMatch({ date: values.get('date'), opponent, seasonId, venue: values.get('venue'),
      members: selectedMembers(), initialGoalkeeperId: goalkeeper.value || null }));
  });
  return form;
}

function formatTime(ms) {
  if (ms === null) return 'Unbekannt';
  const seconds = Math.floor(ms / 1000);
  return [Math.floor(seconds / 60), seconds % 60].map((value) => String(value).padStart(2, '0')).join(':');
}

function playerName(match, id) {
  return match.squad.members.find((member) => member.playerId === id)?.nameAtMatch
    ?? snapshot.data.players.find((player) => player.id === id)?.name ?? 'Unbekannt';
}

function goalDetails(match, draft) {
  const pending = match.events.find(({ id }) => id === match.pendingGoalId);
  const scorer = playerSelect('scorer', match.squad.members, 'Unbekannt');
  const assist = playerSelect('assist', match.squad.members, 'Unbekannt');
  scorer.value = draft?.get('scorer') ?? pending.scorerId ?? '';
  assist.value = draft?.get('assist') ?? pending.assistId ?? '';
  const form = node('form', { class: 'inset', 'aria-label': 'Torschütze und Vorlage', 'data-goal-id': pending.id },
    node('h2', {}, 'Torschütze und Vorlage'),
    node('div', { class: 'form-grid' }, field('Torschütze', scorer), field('Vorlage', assist)),
    node('button', { class: 'primary' }, 'Angaben übernehmen'));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    saveMatch(saveGoalDetails(match, { scorerId: scorer.value || null, assistId: assist.value || null }));
  });
  return form;
}

function matchActions(match, goalkeeperId, goalDraft) {
  const actions = node('div', { class: 'actions' });
  const running = match.clock.runningSince !== null;
  const active = match.status === 'active';
  const record = (event) => saveMatch(appendEvent(match, event, Date.now()));
  actions.append(button(active ? running ? 'Pausieren' : 'Fortsetzen' : 'Spieluhr starten',
    () => saveMatch(toggleClock(match, Date.now())), { class: 'primary clock-action' }));
  if (!active) return actions;

  if (match.pendingGoalId) {
    actions.append(goalDetails(match, goalDraft));
  } else {
    actions.append(node('div', { class: 'form-grid' },
      button('Tor für uns', () => record({ type: 'goal', side: 'own', scorerId: null, assistId: null }), { class: 'primary goal' }),
      button('Gegentor', () => record({ type: 'goal', side: 'opponent' }), { class: 'goal' })));
    const players = match.squad.members.filter(({ playerId }) => playerId !== goalkeeperId);
    if (players.length) {
      const picker = playerSelect('goalkeeperChange', players, 'Spieler wählen');
      picker.required = true;
      const form = node('form', { class: 'row' }, field('Neuer Torwart', picker),
        node('button', {}, goalkeeperId === null ? 'Torwart wählen' : 'Torwart wechseln'));
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        record({ type: 'goalkeeperChange', goalkeeperId: picker.value });
      });
      actions.append(form);
    }
  }
  const undo = button('Rückgängig', () => saveMatch(undoEvent(match)));
  undo.disabled = !match.events.length;
  const complete = node('form', { class: 'finish' });
  const confirmation = node('input', { type: 'checkbox' });
  if (canConfirmFullMatch(match)) {
    complete.append(node('label', { class: 'check' }, confirmation, 'Torwarteinsatz über das ganze Spiel bestätigen'));
  }
  complete.append(node('div', { class: 'row' }, undo, node('button', {}, 'Spiel abschließen')));
  complete.addEventListener('submit', (event) => {
    event.preventDefault();
    saveMatch(finishMatch(match, Date.now(), confirmation.checked));
  });
  actions.append(complete);
  return actions;
}

function timeline(match, events) {
  const list = node('ol', { class: 'timeline' });
  for (const event of events) {
    let description;
    if (event.type === 'goalkeeperChange') description = `Torwartwechsel · ${playerName(match, event.goalkeeperId)}`;
    else if (event.side === 'opponent') description = `Gegentor · Torwart: ${playerName(match, event.concedingGoalkeeperId)}`;
    else description = `Tor für uns · Torschütze: ${playerName(match, event.scorerId)} · Vorlage: ${playerName(match, event.assistId)}`;
    list.append(node('li', {}, node('time', {}, formatTime(event.elapsedMs)), description));
  }
  return node('section', { class: 'panel' }, node('h2', {}, 'Spielverlauf'),
    events.length ? list : node('p', {}, 'Noch keine Ereignisse.'));
}

function matchView(match, goalDraft) {
  const summary = summarize(match);
  const finished = match.status === 'finished';
  const score = node('section', { class: 'score panel' },
    node('p', { class: 'meta' }, `${match.date} · ${match.seasonId} · ${venueLabels[match.venue]}`),
    node('h1', {}, match.opponent),
    node('p', { class: 'score-label' }, 'Wir : Gegner'),
    node('p', { class: 'score-value', 'aria-label': 'Spielstand' }, `${summary.own}:${summary.opponent}`),
    node('p', { id: 'clock', 'aria-label': 'Spielzeit' }, formatTime(elapsedTime(match.clock, Date.now()))));
  if (!finished) {
    clockMatch = match;
    score.append(node('p', { class: 'current-keeper' }, `Torwart: ${playerName(match, summary.goalkeeperId)}`),
      matchActions(match, summary.goalkeeperId, goalDraft));
  } else {
    const members = match.squad.members.map(({ nameAtMatch }) => nameAtMatch).join(', ');
    score.append(node('p', {}, `Spieltagkader: ${members || 'Keine Namen erfasst'}`),
      button('Zurück zur Spielübersicht', () => { historyId = undefined; render(); }));
  }
  root.append(score, timeline(match, summary.events));
}

function render() {
  clockMatch = undefined;
  const { data } = snapshot;
  const match = data.matches.find(({ status }) => status !== 'finished');
  const selected = data.matches.find(({ id }) => id === historyId);
  const setupForm = root.querySelector('form.setup');
  const goalForm = root.querySelector('form[data-goal-id]');
  root.replaceChildren();
  if (match || selected) {
    const goalDraft = goalForm && goalForm.dataset.goalId === match?.pendingGoalId ? new FormData(goalForm) : undefined;
    matchView(match || selected, goalDraft);
    return;
  }
  root.append(setup(data, setupForm ? new FormData(setupForm) : undefined), roster(data));
  const finished = data.matches.filter(({ status }) => status === 'finished').reverse();
  const history = node('section', { class: 'panel' }, node('h2', {}, 'Abgeschlossene Spiele'));
  for (const entry of finished) {
    const { own, opponent } = summarize(entry);
    history.append(button(`${entry.date} · ${entry.opponent} · ${venueLabels[entry.venue]} · ${own}:${opponent}`, () => {
      historyId = entry.id;
      render();
    }, { class: 'history-entry' }));
  }
  if (!finished.length) history.append(node('p', {}, 'Noch keine abgeschlossenen Spiele.'));
  root.append(history);
}

function displayClock() {
  if (clockMatch) document.querySelector('#clock').textContent = formatTime(elapsedTime(clockMatch.clock, Date.now()));
}

try {
  snapshot = loadDatabase(window.localStorage);
  render();
  window.setInterval(displayClock, 200);
  window.addEventListener('pageshow', displayClock);
  document.addEventListener('visibilitychange', displayClock);
} catch {
  showError('Die gespeicherten Spieldaten konnten nicht geladen werden. Bitte prüfe den Browserspeicher.');
}
