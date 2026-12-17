export const SITE = 'https://www.partylens.fr';
export const eventUrl = id => SITE + '/event/' + id;

// Only an event identifier crosses from a scanned invitation into the app.
export function invitation(value, manual = false) {
  const raw = String(value ?? '').trim();
  if (manual && /^[A-Za-z0-9_-]{20}$/.test(raw)) return raw;
  const match = raw.match(/^(?:https:\/\/(?:www\.)?partylens\.fr\/|partylens:\/\/)(?:event|photobooth)\/([A-Za-z0-9_-]{1,128})(?:\/gallery|\/guestbook)?\/?(?:[?#].*)?$/);
  return match?.[1] || null;
}

export function internal(url) {
  return /^https:\/\/(?:www\.)?partylens\.fr(?:\/|$)/.test(url);
}

export function sharedEvent(url) {
  if (!internal(url)) return null;
  return invitation(url) || url.match(/^https:\/\/(?:www\.)?partylens\.fr\/admin\/([A-Za-z0-9_-]+)\/(?:dashboard|galerie|live)(?:[/?#]|$)/)?.[1];
}
