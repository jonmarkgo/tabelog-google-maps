// Google ratings for Tabelog pages, through the user's own Places API key. No chrome.* APIs, so `node --test` can run it.
import { SURE, bestMatch, hasLatin, sameStreet } from './match.js';

const API = 'https://places.googleapis.com/v1/places';

async function call(key, path, fields, body) {
  const res = await fetch(API + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': fields },
    body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error?.message ?? `Google returned ${res.status}`), { status: res.status });
  return data;
}

// The place Google's search puts first for this name within about 60 m. Asking only for IDs is free and unlimited.
export async function findPlaceId({ name, lat, lng }, key) {
  const dLat = 60 / 111195, dLng = dLat / Math.cos(lat * Math.PI / 180);
  const { places = [] } = await call(key, ':searchText', 'places.id', {
    textQuery: name,
    pageSize: 1,
    locationRestriction: { rectangle: {
      low: { latitude: lat - dLat, longitude: lng - dLng },
      high: { latitude: lat + dLat, longitude: lng + dLng },
    } },
  });
  return places[0]?.id ?? null;
}

// The only billed call: 1,000 a month are free. The other fields cost nothing extra next to the rating.
export async function fetchPlace(id, key) {
  const p = await call(key, `/${encodeURIComponent(id)}`,
    'displayName,formattedAddress,internationalPhoneNumber,rating,userRatingCount,googleMapsUri');
  return { name: p.displayName?.text ?? '', address: p.formattedAddress ?? '', phone: p.internationalPhoneNumber ?? '',
    rating: p.rating ?? null, reviews: p.userRatingCount ?? 0, url: p.googleMapsUri };
}

const digits = s => s.replace(/\D/g, '');

// Google's search always offers something, so check it: the same phone number, or a name that fits. Loose fits,
// and Japanese names that can't be compared with English ones, need the same street number.
export function isSamePlace(tabelog, google) {
  if (digits(tabelog.phone).length > 8 && digits(tabelog.phone) === digits(google.phone)) return true;
  const street = sameStreet(google.address, tabelog.address);
  if (!hasLatin(google.name) || !hasLatin(tabelog.name)) return street;
  const best = bestMatch(google.name, google.address, [{ name: tabelog.name, area: tabelog.area, url: tabelog.url }]);
  return !!best && (best.similarity >= SURE || street);
}
