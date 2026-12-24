import { bestMatch, boxUrl, hasLatin, inJapan, isFood, parseSearch, searchWord, tier } from './match.js';

const GAP_MS = 300;                   // between the starts of Tabelog requests
const CACHE_MS = 7 * 24 * 3600e3;
const MATCHING = 1;                   // raise when matching changes, so saved answers are looked up again
const PAUSE_MS = 10 * 60e3;           // back off after a bot check or rate limit

class Blocked extends Error {}

// Requests may overlap, but start GAP_MS apart. In-memory is fine: a worker that died has been idle for longer than that.
let nextStart = 0;

async function fetchPage(url) {
  const start = Math.max(Date.now(), nextStart);
  nextStart = start + GAP_MS;
  await new Promise(r => setTimeout(r, start - Date.now()));
  const { pausedUntil = 0 } = await chrome.storage.local.get('pausedUntil');
  if (Date.now() < pausedUntil) throw new Blocked();
  const res = await fetch(url);
  if (res.status === 403 || res.status === 429) {
    await chrome.storage.local.set({ pausedUntil: Date.now() + PAUSE_MS });
    throw new Blocked();
  }
  if (!res.ok) throw new Error(`Tabelog returned ${res.status}`);
  return res.text();
}

// Ask Tabelog what is at this spot, then pick the matching name. The two sites' coordinates nearly always agree to 15 m.
async function find(name, lat, lng, text) {
  const latin = hasLatin(name);
  const here = [];
  let match = null;
  if (latin) {
    for (let page = 1; page <= 3; page++) { // 20 per page; only packed nightlife blocks need more than one
      const results = parseSearch(await fetchPage(boxUrl(lat, lng, 15, { page })));
      here.push(...results);
      if (results.length < 20) break;
    }
    match = bestMatch(name, text, here);
  }
  if (!match) {
    // Look wider, but only at names containing the word. Tabelog's English pages don't show Japanese names, so for
    // those its own search has to vouch for the name, and only a single result is trusted.
    const near = parseSearch(await fetchPage(boxUrl(lat, lng, 60, { word: searchWord(name, text, here) })));
    match = latin ? bestMatch(name, text, near) : near.length === 1 ? near[0] : null;
  }
  return match ? { status: 'found', url: match.url, name: match.name, score: match.score, reviews: match.reviews } : { status: 'none' };
}

const cacheKey = (name, lat, lng) => `place:${name}|${lat}|${lng}`;

async function lookup({ names, lat, lng, text, savedOnly }) {
  text = text.split(/["“「]/)[0]; // quoted reviews may mention the name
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

async function answer(msg, reply) {
  try {
    reply(await lookup(msg));
  } catch (e) {
    if (!(e instanceof Blocked)) console.warn('Tabelog lookup failed', msg.names, e);
    reply({ status: e instanceof Blocked ? 'blocked' : 'error' });
  }
}

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (!inJapan(msg.lat, msg.lng) || !isFood(msg.text)) {
    reply({ status: 'skip' });
    return;
  }
  answer(msg, reply);
  return true;
});

// Drop expired entries so storage doesn't grow forever.
async function prune() {
  const all = await chrome.storage.local.get(null);
  await chrome.storage.local.remove(Object.keys(all).filter(k => k.startsWith('place:') && Date.now() - all[k].at > CACHE_MS));
}
chrome.runtime.onStartup.addListener(prune);

// Also runs when the extension is reloaded. Saved answers stay unless matching has changed.
chrome.runtime.onInstalled.addListener(async () => {
  const all = await chrome.storage.local.get(null);
  if (all.matching === MATCHING) return;
  await chrome.storage.local.remove(Object.keys(all).filter(k => k.startsWith('place:')));
  await chrome.storage.local.set({ matching: MATCHING });
});
