// On Tabelog: a Google Maps link for every restaurant, plus Google's rating if the user has added their own API key.

function restaurantIn(doc, url) {
  for (const script of doc.querySelectorAll('script[type="application/ld+json"]')) {
    let d;
    try { d = JSON.parse(script.textContent); } catch { continue; }
    if (d['@type'] !== 'Restaurant' || !d.geo) continue;
    return {
      id: url.match(/\/(\d+)\/?(?:$|[?#])/)?.[1], url, name: d.name, lat: +d.geo.latitude, lng: +d.geo.longitude, phone: d.telephone ?? '',
      area: `${d.servesCuisine ?? ''} ${d.address?.addressLocality ?? ''}`,
      address: doc.querySelector('.rstinfo-table__address')?.textContent.trim() ?? '',
    };
  }
  return null;
}

const mapsSearch = query => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(query);

function label(href, text, title) {
  const a = document.createElement('a');
  a.className = 'gmap-badge';
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener';
  a.textContent = text;
  a.title = title;
  a.translate = false; // Google asks that its name isn't translated
  a.addEventListener('click', e => e.stopPropagation()); // Tabelog opens the restaurant for a click anywhere on its card
  return a;
}

const WHY = {
  none: 'No confident match on Google Maps, so this is a search.',
  nokey: 'To see Google ratings here, add your own Google key in this extension\'s options.',
  limit: 'You have used your free Google lookups for now, so this is a search.',
};

// Google's name and rating stay together in one bordered label, as its display rules ask.
function ratingLabel(r, search) {
  if (r?.status !== 'found') return label(search, 'Google Maps ↗', WHY[r?.status] ?? `Google lookup failed: ${r?.message ?? 'no answer'}`);
  const a = label(r.url, 'Google Maps ', `${r.name} on Google Maps`);
  const b = document.createElement('b');
  b.textContent = r.rating ? `${r.rating.toFixed(1)} ★` : 'no rating yet';
  a.append(b, r.reviews ? ` (${r.reviews.toLocaleString()})` : '', ' ↗');
  return a;
}

const rate = place => chrome.runtime.sendMessage({ google: 'rate', place }).catch(e => ({ status: 'error', message: e.message }));

async function restaurantPage() {
  const row = document.querySelector('.rdheader-counts');
  const place = row && restaurantIn(document, location.href);
  if (!place) return;
  const item = document.createElement('li');
  item.className = 'rdheader-counts__item';
  row.append(item);
  item.append(ratingLabel(await rate(place), mapsSearch(`${place.name}, ${place.address || place.area}`)));
}

async function resultsList() {
  const cards = document.querySelectorAll('.list-rst[data-detail-url]');
  if (!cards.length) return;
  const hasKey = await chrome.runtime.sendMessage({ google: 'hasKey' });
  for (const card of cards) {
    const name = card.querySelector('.list-rst__rst-name-target')?.textContent.trim();
    const row = card.querySelector('.list-rst__rate');
    if (!name || !row) continue;
    const url = card.dataset.detailUrl;
    const station = card.querySelector('.list-rst__area-genre')?.textContent.split('/')[0].replace(/\s*[\d,]+m\s*$/, '').trim();
    const search = mapsSearch([name, station, new URL(url).pathname.split('/').find(p => p.length > 2)].filter(Boolean).join(', '));
    if (!hasKey) { row.append(label(search, 'Google Maps ↗', WHY.nokey)); continue; }
    // One lookup per click, not per result: a page of 20 would use most of a day's free lookups.
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'gmap-badge';
    button.textContent = 'Google Maps ★';
    button.title = 'Show the Google rating (uses one of your free lookups)';
    button.translate = false;
    button.addEventListener('click', async e => {
      e.stopPropagation();
      button.disabled = true;
      button.textContent = 'Google Maps …';
      const place = await fetch(url, { credentials: 'omit' }).then(r => r.text())
        .then(html => restaurantIn(new DOMParser().parseFromString(html, 'text/html'), url)).catch(() => null);
      button.replaceWith(ratingLabel(place ? await rate(place) : { status: 'none' }, search));
    });
    row.append(button);
  }
}

restaurantPage();
resultsList();
