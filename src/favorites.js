/* Favourite rooms ("heart" on a room card), per room type.
   Logged in: saved on the server (backend: booking/favorites.py), so they follow the guest to any device.
   Visitor: kept in this browser; after login they are sent to the server and the local list is cleared. */
import { api } from './api.js';
import { getAuth, subscribeAuth } from './auth.js';

const LOCAL_KEY = 'juniper-court-favorites';
let ids = readLocal();
let owner = null;               // account_id whose favourites are loaded, null = visitor
const listeners = new Set();

function readLocal() {
  try {
    const v = JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]');
    return Array.isArray(v) ? v.filter((x) => Number.isInteger(x)) : [];
  } catch (e) { return []; }
}
function writeLocal(list) {
  try {
    if (list.length) localStorage.setItem(LOCAL_KEY, JSON.stringify(list));
    else localStorage.removeItem(LOCAL_KEY);
  } catch (e) { /* private mode: hearts last until the tab closes */ }
}
function set(next) {
  ids = next;
  listeners.forEach((fn) => fn());
}

export function subscribeFavorites(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export function getFavorites() { return ids; }
export function isFavorite(typeId) { return ids.indexOf(typeId) !== -1; }

async function syncWithAccount(me) {
  owner = me ? me.account_id : null;
  if (!me) { set(readLocal()); return; }
  try {
    let server = (await api('/favorites/')).room_type_ids;
    const local = readLocal().filter((id) => server.indexOf(id) === -1);
    for (const id of local) {           // hearts given before logging in
      try { server = (await api('/favorites/' + id + '/', { method: 'PUT' })).room_type_ids; } catch (e) { /* a removed room type */ }
    }
    writeLocal([]);
    if (owner === me.account_id) set(server);
  } catch (e) { /* favourites are extra: the site works without them */ }
}

let lastMe;
function onAuth() {
  const me = getAuth().me;
  const id = me ? me.account_id : null;
  if (lastMe !== undefined && id === lastMe) return;
  lastMe = id;
  syncWithAccount(me);
}
subscribeAuth(onAuth);
onAuth();

/* Heart on / off. Returns the new state. */
export async function toggleFavorite(typeId) {
  const on = !isFavorite(typeId);
  const before = ids;
  set(on ? [...ids, typeId] : ids.filter((x) => x !== typeId));   // instant feedback
  if (owner === null) { writeLocal(ids); return on; }
  try {
    const r = await api('/favorites/' + typeId + '/', { method: on ? 'PUT' : 'DELETE' });
    set(r.room_type_ids);
  } catch (e) {
    set(before);
    throw e;
  }
  return on;
}
