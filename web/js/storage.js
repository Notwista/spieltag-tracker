export const storageKey = 'spieltag-tracker';

export function loadDatabase(storage) {
  const raw = storage.getItem(storageKey);
  const data = raw === null ? { schemaVersion: 1, players: [], matches: [] } : JSON.parse(raw);
  if (data?.schemaVersion !== 1 || !Array.isArray(data.players) || !Array.isArray(data.matches)) {
    throw new Error('Unbekanntes Speicherformat.');
  }
  return { raw, data };
}

export function saveDatabase(storage, previous, data) {
  if (storage.getItem(storageKey) !== previous.raw) {
    throw new Error('Spieldaten wurden in einem anderen Tab geändert. Bitte lade die Seite neu.');
  }
  const raw = JSON.stringify(data);
  storage.setItem(storageKey, raw);
  return { raw, data };
}
