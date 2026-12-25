import { SURE, bestMatch, boxUrl, findMichelin, hasLatin, inJapan, isFood, maybeMichelin, parseAddress, parsePlace, parseSearch, sameStreet, searchWord, tier } from './match.js';
import guide, { asOf } from './michelin-data.js';
import { fetchPlace, findPlaceId, isSamePlace } from './google.js';

const GAP_MS = 300;                   // between the starts of Tabelog requests
const CACHE_MS = 7 * 24 * 3600e3;
const SAVED = 3;                      // raise when matching or the saved fields change, so everything is looked up again
const PAUSE_MS = 10 * 60e3;           // back off after a bot check or rate limit

class Blocked extends Error { message = 'Tabelog is limiting lookups, so they are paused for up to 10 minutes'; }

// Requests may overlap, but start GAP_MS apart. In-memory is fine: a worker that died has been idle for longer than that.
let nextStart = 0;

async function fetchPage(url) {
  const start = Math.max(Date.now(), nextStart);
  nextStart = start + GAP_MS;
  await new Promise(r => setTimeout(r, start - Date.now()));
  const { pausedUntil = 0 } = await chrome.storage.local.get('pausedUntil');
  if (Date.now() < pausedUntil) throw new Blocked();
  const res = await fetch(url, { credentials: 'omit' }); // no cookies, so lookups aren't tied to a Tabelog account
  if (res.status === 403 || res.status === 429) {
    await chrome.storage.local.set({ pausedUntil: Date.now() + PAUSE_MS });
    throw new Blocked();
  }
  if (!res.ok) throw new Error(`Tabelog returned ${res.status}`);
  return res.text();
}

async function match(name, text, results) {
  const best = bestMatch(name, text, results);
  return !best || best.similarity >= SURE || sameStreet(text, parseAddress(await fetchPage(best.url))) ? best : null;
}

// Ask Tabelog what is at this spot, then pick the matching name. The two sites' coordinates nearly always agree to 15 m.
async function find(name, lat, lng, text) {
  const latin = hasLatin(name);
  const here = [];
  let found = null;
  if (latin) {
    for (let page = 1; page <= 3; page++) { // 20 per page; only packed nightlife blocks need more than one
      const results = parseSearch(await fetchPage(boxUrl(lat, lng, 15, { page })));
      here.push(...results);
      if (results.length < 20) break;
    }
    found = await match(name, text, here);
  }
  if (!found) {
    // Look wider, but only at names containing the word. Tabelog's English pages don't show Japanese names, so for
    // those its own search has to vouch for the name, and only a single result is trusted.
    const near = parseSearch(await fetchPage(boxUrl(lat, lng, 60, { word: searchWord(name, text, here) })));
    found = latin ? await match(name, text, near) : near.length === 1 ? near[0] : null;
  }
  if (!found) return { status: 'none' };
  const { url, name: title, score, reviews, bookable, awards } = found;
  return { status: 'found', url, name: title, score, reviews, bookable, awards };
}

const cacheKey = (name, lat, lng) => `place:${name}|${lat}|${lng}`;

async function lookup({ names, lat, lng, text, savedOnly }) {
  let result = { status: 'none' };
  for (const name of names) {
    const key = cacheKey(name, lat, lng);
    const hit = (await chrome.storage.local.get(key))[key];
    const fresh = hit && Date.now() - hit.at < CACHE_MS;
    if (!fresh && savedOnly) return { status: 'new' };
    result = fresh ? hit.result : await find(name, lat, lng, text);
    if (result !== hit?.result) await chrome.storage.local.set({ [key]: { at: Date.now(), result } });
    if (result.status === 'found') break;
  }
  // Worked out here rather than saved, so changing the levels applies to saved scores too.
  return result.status === 'found' ? { ...result, tier: tier(result.score, result.reviews) }
    : { ...result, url: boxUrl(lat, lng, 60) }; // everything Tabelog has around there
}

// Comes from the bundled list, so it's never saved and a new list applies right away.
function michelin({ names, lat, lng, text }) {
  const found = findMichelin(names, lat, lng, text, guide);
  return found && { name: found.name, url: found.url, award: found.award, green: found.green, asOf };
}

async function answer(msg, inGuide, reply) {
  try {
    const result = await lookup(msg);
    reply({ ...result, michelin: inGuide ?? (result.name ? michelin({ ...msg, names: [result.name] }) : null) });
  } catch (e) {
    if (!(e instanceof Blocked)) console.warn('Tabelog lookup failed', msg.names, e);
    reply({ status: e instanceof Blocked ? 'blocked' : 'error', michelin: inGuide });
  }
}

// --- On Tabelog pages ---

// A listed restaurant's location and address, from its own page.
async function details(url) {
  const key = `place:${url}`;
  const hit = (await chrome.storage.local.get(key))[key];
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.result;
  const result = parsePlace(await fetchPage(url), url);
  await chrome.storage.local.set({ [key]: { at: Date.now(), result } });
  return result;
}

const michelinFor = place => place && michelin({ ...place, names: [place.name], text: `${place.area} ${place.address}` });

const tabelog = {
  async settings() {
    const { googleKey, googleAuto } = await chrome.storage.local.get(['googleKey', 'googleAuto']);
    return { hasKey: !!googleKey, auto: !!googleAuto };
  },
  async page({ html, url }) {
    const place = parsePlace(html, url);
    return { place, michelin: michelinFor(place) };
  },
  async michelin({ name, area, url }) {
    return maybeMichelin(name, area, url, guide) ? michelinFor(await details(url)) : null;
  },
  async rate({ place, url }) {
    place ??= await details(url);
    return place ? rate(place) : { status: 'none' };
  },
};

// Google ratings use the user's own key.

chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' }); // keeps the key away from scripts on web pages

const FREE = 1000; // Google's free ratings per month. options.js shows it too.
let counting = Promise.resolve();

// Counts before each billed lookup, one at a time so none is missed. Google's billing months run on Pacific time.
// ponytail: only knows about this browser; the daily limit set in Google Cloud is the real guarantee.
function spendLookup() {
  return counting = counting.catch(() => {}).then(async () => {
    const month = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' }).slice(0, 7);
    const { googleUse } = await chrome.storage.local.get('googleUse');
    const used = googleUse?.month === month ? googleUse.used : 0;
    if (used >= FREE) return false;
    await chrome.storage.local.set({ googleUse: { month, used: used + 1 } });
    return true;
  });
}

// Google allows saving its place IDs but not its ratings, so every rating shown is a fresh lookup.
async function rate(place) {
  const saved = `gplace:${place.id}`;
  const { googleKey, [saved]: known } = await chrome.storage.local.get(['googleKey', saved]);
  if (!googleKey) return { status: 'nokey' };
  if (known === false) return { status: 'none' }; // checked before, and it was somewhere else
  try {
    const id = known ?? await findPlaceId(place, googleKey);
    if (!id) return { status: 'none' };
    if (!await spendLookup()) return { status: 'limit' };
    const google = await fetchPlace(id, googleKey);
    const same = isSamePlace(place, google);
    await chrome.storage.local.set({ [saved]: same && id });
    return same ? { status: 'found', ...google } : { status: 'none' };
  } catch (e) {
    if (e.status === 404) await chrome.storage.local.remove(saved); // Google retires IDs now and then
    return { status: e.status === 429 ? 'limit' : 'error', message: e.message };
  }
}

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg.tabelog) {
    tabelog[msg.tabelog](msg).then(reply, e => reply({ status: 'error', message: e.message }));
    return true;
  }
  const food = isFood(msg.text);
  msg.text = msg.text.split(/["“「]/)[0]; // quoted reviews may mention the name
  const inGuide = michelin(msg);
  if (!inJapan(msg.lat, msg.lng) || !(food || inGuide)) { // the guide includes a few inns
    reply({ status: 'skip' });
    return;
  }
  answer(msg, inGuide, reply);
  return true;
});

// Drop expired entries so storage doesn't grow forever.
async function prune() {
  const all = await chrome.storage.local.get(null);
  await chrome.storage.local.remove(Object.keys(all).filter(k => k.startsWith('place:') && Date.now() - all[k].at > CACHE_MS));
}
chrome.runtime.onStartup.addListener(prune);

// Also runs when the extension is reloaded. Saved answers stay unless SAVED has changed.
chrome.runtime.onInstalled.addListener(async () => {
  const all = await chrome.storage.local.get(null);
  if (all.matching === SAVED) return;
  await chrome.storage.local.remove(Object.keys(all).filter(k => k.startsWith('place:')));
  await chrome.storage.local.set({ matching: SAVED });
});
