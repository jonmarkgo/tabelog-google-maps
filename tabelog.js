// On Tabelog: a Google Maps link and Michelin award, plus Google's rating if the user has added their own API key.

const ask = (tabelog, more) => chrome.runtime.sendMessage({ tabelog, ...more }).catch(e => ({ status: 'error', message: e.message }));

const mapsSearch = query => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(query);

function label(href, text, title) {
  const a = link(href);
  a.className = 'gmap-badge';
  a.textContent = text;
  a.title = title;
  a.translate = false; // Google asks that its name isn't translated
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

async function restaurantPage() {
  const row = document.querySelector('.rdheader-counts');
  if (!row) return;
  const { place, michelin } = await ask('page', { html: document.documentElement.outerHTML, url: location.href });
  if (!place) return;
  const item = document.createElement('li');
  item.className = 'rdheader-counts__item';
  row.append(item);
  if (michelin) item.append(michelinLink(michelin));
  item.prepend(ratingLabel(await ask('rate', { place }), mapsSearch(`${place.name}, ${place.address || place.area}`)));
}

// Looks up the buttons on screen, one at a time. Ones scrolled past before their turn cost nothing.
function loadOnScroll(buttons) {
  const onScreen = new Set();
  let busy = false;
  const next = async () => {
    if (busy) return;
    busy = true;
    for (let button; ([button] = onScreen) && button;) {
      onScreen.delete(button);
      observer.unobserve(button);
      const status = await button.load();
      if (status !== 'found' && status !== 'none') { // out of lookups, or something is wrong: the rest stay as buttons
        observer.disconnect();
        onScreen.clear();
      }
    }
    busy = false;
  };
  const observer = new IntersectionObserver(entries => {
    for (const { isIntersecting, target } of entries) isIntersecting ? onScreen.add(target) : onScreen.delete(target);
    setTimeout(next, 400); // skips what a fast scroll flies past
  });
  buttons.forEach(b => observer.observe(b));
}

async function resultsList() {
  const cards = document.querySelectorAll('.list-rst[data-detail-url]');
  if (!cards.length) return;
  const { hasKey, auto } = await ask('settings');
  const buttons = [];
  for (const card of cards) {
    const name = card.querySelector('.list-rst__rst-name-target')?.textContent.trim();
    const row = card.querySelector('.list-rst__rate');
    if (!name || !row) continue;
    const url = card.dataset.detailUrl;
    const area = card.querySelector('.list-rst__area-genre')?.textContent.trim() ?? '';
    ask('michelin', { name, area, url }).then(found => found?.award && row.append(michelinLink(found)));
    const station = area.split('/')[0].replace(/\s*[\d,]+m\s*$/, '').trim();
    const search = mapsSearch([name, station, new URL(url).pathname.split('/').find(p => p.length > 2)].filter(Boolean).join(', '));
    if (!hasKey) { row.append(label(search, 'Google Maps ↗', WHY.nokey)); continue; }
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'gmap-badge';
    button.textContent = 'Google Maps: show rating';
    button.title = 'Uses one of your free lookups';
    button.translate = false;
    button.load = async () => {
      if (button.disabled) return 'found'; // already on its way
      button.disabled = true;
      button.textContent = 'Google Maps …';
      const result = await ask('rate', { url });
      button.replaceWith(ratingLabel(result, search));
      return result.status;
    };
    button.addEventListener('click', e => {
      e.stopPropagation();
      button.load();
    });
    row.append(button);
    buttons.push(button);
  }
  if (auto) loadOnScroll(buttons);
}

restaurantPage();
resultsList();
