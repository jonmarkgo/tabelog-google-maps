// Google's class names are obfuscated and change, so this leans on roles, links and layout instead.

const results = new Map(); // key -> result, or a pending marker. Lets badges survive Maps redraws.

function placeFrom(href) {
  const name = href.match(/\/maps\/place\/([^/]+)\//)?.[1];
  const at = [...href.matchAll(/!3d(-?[\d.]+)!4d(-?[\d.]+)/g)].pop();
  if (!name || !at) return null;
  try {
    return { name: decodeURIComponent(name.replace(/\+/g, ' ')), lat: +at[1], lng: +at[2] };
  } catch { return null; }
}

// The block-level row that holds the star rating.
function ratingRow(root) {
  let el = [...root.querySelectorAll('[role=img][aria-label]')].find(e => /\d[.,]\d/.test(e.ariaLabel));
  while (el && el !== root && getComputedStyle(el).display.startsWith('inline')) el = el.parentElement;
  return el === root ? null : el;
}

function link(href) {
  const a = document.createElement('a');
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener';
  a.addEventListener('click', e => e.stopPropagation()); // don't also open the Maps place
  return a;
}

function calendarIcon() {
  const icon = document.createElement('span');
  icon.className = 'tblg-book';
  icon.title = icon.ariaLabel = 'You can book online on its English Tabelog page';
  icon.role = 'img';
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', 'M2 3.5h12v11H2zM2 6.5h12M5 1.5v3M11 1.5v3M5 10.5l2 2 4-4');
  svg.append(path);
  icon.append(svg);
  return icon;
}

const MICHELIN = {
  '3 Stars': ['★★★', 'three stars'],
  '2 Stars': ['★★', 'two stars'],
  '1 Star': ['★', 'one star'],
  'Bib Gourmand': ['Bib Gourmand', 'Bib Gourmand, good food at a moderate price'],
  'Selected Restaurants': ['Selected', 'Selected, recommended without a star'],
};

function michelinLink({ name, url, award, green, asOf }) {
  const [label, meaning] = MICHELIN[award];
  const a = link(url);
  a.className = label.startsWith('★') ? 'tblg-michelin tblg-star' : 'tblg-michelin';
  a.textContent = `Michelin ${label}`;
  a.title = `${name} in the Michelin Guide: ${meaning}${green ? ', plus a Green Star for sustainability' : ''}. As of ${asOf}.`;
  a.ariaLabel = a.title;
  return a;
}

function badge(key, name, r) {
  const box = document.createElement('div');
  box.className = 'tblg-badge';
  box.dataset.key = key;
  const a = link(r.url ?? 'https://tabelog.com/en/rstLst/?sw=' + encodeURIComponent(name)); // no url while pending or paused
  box.append(a);
  if (r.michelin) box.append(michelinLink(r.michelin));
  if (r.status === 'found') {
    const score = document.createElement('b');
    score.textContent = r.score?.toFixed(2) ?? 'no score yet';
    if (r.tier) score.className = `tblg-tier${r.tier}`;
    a.append('Tabelog ', score, r.reviews ? ` (${r.reviews.toLocaleString()})` : '', ...(r.bookable ? [' ', calendarIcon()] : []), ' ↗');
    for (const { label, title } of r.awards ?? []) {
      const award = document.createElement('span');
      award.className = 'tblg-award';
      award.textContent = label;
      award.title = title;
      a.append(' ', award);
    }
    a.title = `${r.name} on Tabelog. ` + ['3.5 and up is very good there.', 'High score, but under 100 reviews.',
      'High score from 100+ reviews.', 'High score from 1,000+ reviews.'][r.tier];
  } else if (r.status === 'pending' || r.status === 'new') {
    a.textContent = 'Tabelog …';
  } else {
    a.textContent = 'Search Tabelog ↗';
    a.title = {
      none: 'No confident match found',
      blocked: 'Tabelog is limiting lookups. Open it to check, and scores will retry in about 10 minutes.',
    }[r.status] ?? 'Lookup failed';
  }
  return box;
}

function render(root, key, name) {
  const r = results.get(key) ?? { status: 'pending' };
  const old = root.querySelector('.tblg-badge');
  root.dataset.tblgTier = r.tier ?? 0; // colors the whole card in the results list
  if (r.status === 'skip') { old?.remove(); return; }
  if (old?.dataset.key === key && old.dataset.status === r.status) return;
  old?.remove();
  const b = badge(key, name, r);
  b.dataset.status = r.status;
  ratingRow(root)?.after(b);
}

const MAX_ACTIVE = 3;
let active = 0;

async function lookup(key, msg) {
  results.set(key, { ...results.get(key), status: 'pending' }); // keeps the Michelin award in place
  if (!msg.savedOnly) active++;
  let r;
  try {
    r = await chrome.runtime.sendMessage(msg);
  } catch { r = null; }
  if (!msg.savedOnly) active--;
  results.set(key, r ?? { status: 'error' });
  if (!r || r.status === 'blocked' || r.status === 'error') setTimeout(() => results.delete(key), 10 * 60e3);
  scan();
}

const visible = new WeakSet();
const onScreen = new IntersectionObserver(entries => {
  for (const e of entries) e.isIntersecting ? visible.add(e.target) : visible.delete(e.target);
  scan();
});

function scanList() {
  const waiting = [];
  for (const link of document.querySelectorAll('[role=feed] a[href*="/maps/place/"]')) {
    const card = link.parentElement;
    onScreen.observe(card); // no-op if already observed
    const place = placeFrom(link.href);
    if (!place || !ratingRow(card)) continue;
    const key = `${place.name}|${place.lat}|${place.lng}`;
    const ask = savedOnly => lookup(key, { names: [place.name], lat: place.lat, lng: place.lng, text: card.innerText, savedOnly });
    if (!results.has(key)) ask(true); // saved scores show at once; the rest come back as 'new' and wait their turn
    else if (results.get(key).status === 'new') waiting.push({ card, key, ask });
    render(card, key, place.name);
  }
  // What's on screen first, then the rest of the loaded list, so scores are ready before you scroll to them.
  waiting.sort((a, b) => visible.has(b.card) - visible.has(a.card));
  for (const { key, ask } of waiting) {
    if (active >= MAX_ACTIVE) break;
    if (results.get(key).status === 'new') ask(false);
  }
}

function scanPanel() {
  const place = placeFrom(location.href);
  if (!place) return;
  const squash = s => s.replace(/\s+/g, '');
  // The URL and the panel update separately, so wait until they name the same place.
  const h1 = [...document.querySelectorAll('[role=main] h1')].find(h => squash(h.innerText) === squash(place.name));
  const panel = h1?.closest('[role=main]');
  const row = panel && ratingRow(panel);
  if (!row) return;
  const local = panel.querySelector('h2')?.innerText.trim(); // Japanese name, when Maps shows one
  const names = [place.name];
  if (local && /[\u3040-\u30ff\u4e00-\u9fff]/.test(local) && h1.parentElement.parentElement.contains(panel.querySelector('h2'))) names.push(local);
  const key = `panel|${names.join('|')}|${place.lat}|${place.lng}`;
  if (!results.has(key)) {
    const category = panel.querySelector('button[jsaction*=category]')?.innerText ?? '';
    const address = panel.querySelector('[data-item-id=address]')?.innerText ?? '';
    lookup(key, { names, lat: place.lat, lng: place.lng, text: `${row.innerText}\n${category}\n${address}` });
  }
  render(panel, key, place.name);
}

function scan() {
  scanList();
  scanPanel();
}

let timer;
const rescan = () => { timer ??= setTimeout(() => { timer = null; scan(); }, 300); };
new MutationObserver(rescan).observe(document.body, { childList: true, subtree: true });
navigation.addEventListener('currententrychange', rescan); // Maps may set the URL after it has drawn the panel
scan();
