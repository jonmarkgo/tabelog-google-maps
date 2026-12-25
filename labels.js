// Loaded before content.js on Google Maps and before tabelog.js on Tabelog.

function link(href) {
  const a = document.createElement('a');
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener';
  a.addEventListener('click', e => e.stopPropagation()); // both sites open the place for a click anywhere on its card
  return a;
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
