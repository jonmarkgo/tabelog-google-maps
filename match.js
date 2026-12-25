// Pure matching and parsing. No chrome.* APIs, so `node --test` can run it.

// Everything Tabelog lists within `meters` of a point (a square), optionally only names containing `word`.
export function boxUrl(lat, lng, meters, { word, page = 1 } = {}) {
  const dLat = meters / 111195, dLng = dLat / Math.cos(lat * Math.PI / 180);
  const q = new URLSearchParams({
    minLat: (lat - dLat).toFixed(6), maxLat: (lat + dLat).toFixed(6),
    minLon: (lng - dLng).toFixed(6), maxLon: (lng + dLng).toFixed(6),
    ...(word && { sw: word }),
  });
  return `https://tabelog.com/en/rstLst/${page > 1 ? page + '/' : ''}?${q}`;
}

// 0 = not highlighted. From 3.5 up, more reviews make the highlight stronger.
export function tier(score, reviews) {
  if (!(score >= 3.5)) return 0;
  return reviews >= 1000 ? 3 : reviews >= 100 ? 2 : 1;
}

// ponytail: rough box with Korea, Taiwan and Vladivostok cut out; border islands may misclassify.
export function inJapan(lat, lng) {
  if (!(lat > 24 && lat < 45.6 && lng > 122.9 && lng < 146)) return false;
  return !(lat > 33 && lng < 128.3) && !(lat > 34.8 && lng < 130.9) && !(lat > 37.9 && lng < 138);
}

// ponytail: word list for English and Japanese Maps. Add words if a restaurant gets no badge.
const FOOD = new RegExp(
  '[¥￥][\\d,]+\\s*(\\+|[–〜～~-]\\s*[¥￥]?[\\d,]+)|' + // price range or "¥10,000+"; hotels show a single price
  'dine-in|takeout|takeaway|reserve a table|イートイン|テイクアウト|席を予約|' +
  // List cards shorten "Japanese restaurant" to "Japanese", so accept a cuisine as the whole category.
  '^\\s*(japanese|chinese|korean|french|italian|indian|thai|vietnamese|spanish|mexican|american|asian|asian fusion|western|' +
  'european|mediterranean|turkish|nepalese|taiwanese|crab|fugu|oden|gyudon|teishoku|syokudo|vegetarian|vegan|halal|sandwich|chicken|beef bowl)\\s*(·|$)|' +
  '\\b(restaurant|ramen|sushi|soba|udon|izakaya|yakitori|yakiniku|tempura|tonkatsu|okonomiyaki|takoyaki|teppanyaki|' +
  'unagi|kaiseki|shabu|sukiyaki|curry|noodles?|dumplings?|gyoza|steak|grill|barbecue|bbq|seafood|burgers?|hamburgers?|pizza|' +
  'cafe|café|coffee|tea house|bakery|patisserie|pastry|dessert|confectionery|ice cream|bar|pub|bistro|brasserie|diner|eatery|' +
  'brunch|breakfast|food court|fast food|gastropub|creperie|deli)\\b|' +
  '料理|食堂|レストラン|居酒屋|ラーメン|寿司|鮨|そば|うどん|焼肉|焼き鳥|天ぷら|とんかつ|うなぎ|カレー|カフェ|喫茶|コーヒー|ベーカリー|パン屋|菓子|バー|酒場|ビストロ|食事', 'im');

// A whole line saying what the place is. Hotel cards also list "Breakfast" or "Restaurant" as amenities.
const LODGING = /^\s*(\d[- ]star hotel|(capsule |love )?hotel|hostel|ryokan|inn|guest ?house|\d\s*つ星ホテル|ホテル|旅館)\s*(·.*)?$/im;

// Reviews quoted on a card may mention food, so only the text before the first quote counts.
export function isFood(text) {
  const own = text.split(/["“「]/)[0];
  return FOOD.test(own) && !LODGING.test(own);
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = s => s
  .replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, named) =>
    named ? ENTITIES[named] ?? all : String.fromCodePoint(hex ? parseInt(hex, 16) : +dec))
  .replace(/\s+/g, ' ').trim();

// One label per kind of award, with everything Tabelog says about it as the title.
function parseAwards(card) {
  const awards = [];
  for (const [, kind, html] of card.matchAll(/c-badge-(award|hyakumeiten)\b[^>]*>\s*<i>([^<]+)</g)) {
    const title = decode(html);
    const label = kind === 'hyakumeiten' ? 'Tabelog 100' : `${title.match(/\d{4} (.+) winner/)?.[1] ?? 'Tabelog'} Award`;
    const same = awards.find(a => a.label === label);
    same ? same.title += `\n${title}` : awards.push({ label, title });
  }
  return awards;
}

// Service workers have no DOMParser, hence the regexes.
export function parseSearch(html) {
  return html.split('data-detail-url="').slice(1).flatMap(chunk => {
    const url = chunk.match(/^https:\/\/tabelog\.com\/en\/[\w/]+\/\d+\/(?=")/)?.[0];
    const name = chunk.match(/list-rst__rst-name-target[^>]*>([^<]+)</)?.[1];
    const area = chunk.match(/list-rst__area-genre[^>]*>([^<]*)</)?.[1] ?? '';
    const score = Number(chunk.match(/list-rst__rating-val[^>]*>([\d.]+)</)?.[1]) || null;
    const reviews = Number(chunk.match(/list-rst__rvw-count-num[^>]*>([\d,]+)</)?.[1].replace(/,/g, '')) || 0;
    const bookable = chunk.includes('list-rst__calendar-title'); // Tabelog shows a calendar if you can book online
    return url && name ? [{ url, name: decode(name), area: decode(area), score, reviews, bookable, awards: parseAwards(chunk) }] : [];
  });
}

// The address on a restaurant's own page. It's in Japanese even on the English pages.
export const parseAddress = html => decode(html.match(/rstinfo-table__address[^>]*>([\s\S]*?)<\/p>/)?.[1].replace(/<[^>]+>/g, '') ?? '');

// Whether Google's card has every number of Tabelog's street number: "2 Chome-1-3" = "国分町2-1-3". Anything after the
// first space is the building. Phone numbers are no use here: the two sites often list different ones for the same place.
export function sameStreet(text, address) {
  const numbers = s => s.normalize('NFKC').match(/\d+(?:[.,:]\d+)*/g) ?? []; // keeps 4.2, 1,048 and 4:30 whole
  const google = numbers(text), tabelog = numbers(address.split(/\s/)[0]);
  return tabelog.length > 0 && tabelog.every(n => google.includes(n));
}

const floors = s => s.normalize('NFKC').replace(/地下/g, 'B').match(/B?\d+(?=F|階)/g) ?? [];

// Whether the text has the street number of a Michelin address ("6F, 8-3-1 Ginza, Chuo-ku, Tokyo, 104-0061") and
// doesn't name another floor: unrelated restaurants often share a building.
function sameAddress(text, address) {
  const street = address.replace(/, \d{3}-\d{4}$/, '').match(/\d+(-\d+)+|\d+(?=,? [A-Z])/)?.[0] ?? '';
  const [a, b] = [floors(text), floors(address)];
  return sameStreet(text, street) && (!a.length || !b.length || a.some(f => b.includes(f)));
}

// What a restaurant's own page says about it, or null.
export function parsePlace(html, url) {
  for (const [, json] of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    let d;
    try { d = JSON.parse(json); } catch { continue; }
    if (d['@type'] !== 'Restaurant' || !d.geo) continue;
    return { id: url.match(/\/(\d+)\/?(?:$|[?#])/)?.[1], url, name: d.name, lat: +d.geo.latitude, lng: +d.geo.longitude,
      phone: d.telephone ?? '', area: `${d.servesCuisine ?? ''} ${d.address?.addressLocality ?? ''}`.trim(), address: parseAddress(html) };
  }
  return null;
}

// Lowercase latin words, with long-vowel spellings folded together (Ōmura = Oomura = Ohmura),
// and L with R, which Japanese doesn't tell apart (Honolu = Honoru).
const words = s => (s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().match(/[a-z0-9]+/g) ?? [])
  .map(w => w.replace(/ou|oo|oh(?![aeiou])/g, 'o').replace(/uu/g, 'u').replace(/l/g, 'r'));

export const hasLatin = s => /[a-z]{2}/i.test(s.normalize('NFKD'));

function editDistance(a, b) {
  let row = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1]));
    row = next;
  }
  return row[b.length];
}
// Equal, or one typo per 7 letters.
const alike = (a, b) => a === b || editDistance(a, b) * 7 <= Math.max(a.length, b.length);

// Which words of each name appear in the other. One word may equal several, so spacing doesn't matter (Shin Shin = ShinShin).
function sharedWords(a, b) {
  const inA = new Set(), inB = new Set();
  const runs = ws => ws.flatMap((_, i) => ws.slice(i).map((_, n) => ({ from: i, to: i + n, text: ws.slice(i, i + n + 1).join('') })));
  const runsB = runs(b);
  for (const p of runs(a)) for (const q of runsB) {
    if ((p.from !== p.to && q.from !== q.to) || !alike(p.text, q.text)) continue;
    for (let i = p.from; i <= p.to; i++) inA.add(i);
    for (let i = q.from; i <= q.to; i++) inB.add(i);
  }
  return [inA, inB];
}

// How much a word tells you about which place this is. Nothing here lists particular words: a word counts by its length,
// a tenth of that if Google's card or Tabelog's area and genre lines also say it, and less the more neighbors share it.
function telling(name, text, results) {
  const describing = new Set(words([text.replaceAll(name, ''), ...results.map(r => `${r.area} ${r.url.split('/')[4]}`)].join(' ')));
  const neighbors = results.map(r => words(r.name).join(''));
  return w => w.length * (describing.has(w) ? 0.1 : 1) / Math.max(1, neighbors.filter(n => n.includes(w)).length);
}

const MIN_SIMILARITY = 0.4;
export const SURE = 0.6;             // below this similarity, the street number has to agree too
const SAME_NAME = 0.8;               // for Michelin, where a wrong star is worse than a missing one

// The result whose name fits best, or null.
export function bestMatch(name, text, results) {
  const weight = telling(name, text, results);
  const total = (ws, only) => ws.reduce((sum, w, i) => sum + (!only || only.has(i) ? weight(w) : 0), 0);
  const a = words(name);
  const [best] = results.map(r => {
    const b = words(r.name);
    const [inA, inB] = sharedWords(a, b);
    // Half: how much of both names agrees. Half: how much of the fuller-matching one does, since either site may add
    // words ("Hakata Ramen ShinShin Tenjin honten"). The +1 keeps a lone describing word ("Ramen") from being enough.
    const whole = (total(a, inA) + total(b, inB)) / (total(a) + total(b)) || 0;
    const part = Math.max(total(a, inA) / (total(a) + 1), total(b, inB) / (total(b) + 1));
    return { ...r, similarity: (whole + part) / 2 };
  }).sort((p, q) => q.similarity - p.similarity);
  return best?.similarity >= MIN_SIMILARITY ? best : null;
}

// The Michelin Guide entry for a place, or null. `guide` is the list in michelin-data.js.
export function findMichelin(names, lat, lng, text, guide) {
  const near = guide.filter(r => Math.abs(r.lat - lat) < 0.001 && Math.abs(r.lng - lng) < 0.001); // about 100 m
  for (const name of names) {
    const best = bestMatch(name, text, near);
    if (best && (best.similarity >= SAME_NAME || sameAddress(text, best.area.split(' / ').pop()))) return best;
  }
  return null;
}

// Tabelog's lists don't say where a restaurant is, so this only tells whether its name makes it worth opening its page.
export function maybeMichelin(name, area, url, guide) {
  const prefecture = new URL(url).pathname.split('/').find(p => p.length > 2); // after the language: /en/tokyo/...
  return guide.some(r => r.url.includes(`/${prefecture}-region/`) && bestMatch(name, area, [r]));
}

// Tabelog matches search words literally, so search for the single most telling one.
export function searchWord(name, text, neighbors) {
  if (!hasLatin(name)) return name;
  const weight = telling(name, text, neighbors);
  const value = w => words(w).reduce((sum, x) => sum + weight(x), 0);
  return name.split(/[^\p{L}\p{N}\p{M}]+/u).sort((p, q) => value(q) - value(p))[0]; // as spelled, not folded
}
