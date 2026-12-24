import test from 'node:test';
import assert from 'node:assert/strict';
import { bestMatch, boxUrl, inJapan, isFood, parseSearch, searchWord, tier } from './match.js';

const card = (id, name, score, area) => `
<div class="list-rst js-bookmark" data-detail-url="https://tabelog.com/en/tokyo/A1303/A130302/${id}/" data-rst-id="${id}">
  <a class="list-rst__rst-name-target cpy-rst-name" href="#">${name}</a>
  <div class="list-rst__area-genre cpy-area-genre">
    ${area}
  </div>
  <span class="c-rating__val list-rst__rating-val">${score}</span>
  <em class="list-rst__rvw-count-num cpy-review-count">1,291</em></div>`;

test('inJapan', () => {
  assert.ok(inJapan(35.648, 139.71));   // Tokyo
  assert.ok(inJapan(26.21, 127.68));    // Naha
  assert.ok(inJapan(33.59, 130.4));     // Fukuoka
  assert.ok(inJapan(43.06, 141.35));    // Sapporo
  assert.ok(!inJapan(37.56, 126.97));   // Seoul
  assert.ok(!inJapan(35.18, 129.07));   // Busan
  assert.ok(!inJapan(25.03, 121.56));   // Taipei
  assert.ok(!inJapan(40.71, -74.0));    // New York
  assert.ok(!inJapan(NaN, NaN));
});

test('isFood', () => {
  assert.ok(isFood('AFURI Ebisu\n4.4(4,888) · ¥1,000–2,000\nRamen · Ebisu'));
  assert.ok(isFood('Foo\n4.4(88)\nIzakaya restaurant'));
  assert.ok(isFood('店\n4.4(88)\n居酒屋'));
  // Short list-card forms: category without "restaurant", open-ended price, no price at all.
  assert.ok(isFood('Daimyo Chaya\n4.1 (562) · ¥10,000+\nJapanese ·  · 7-5-1 Konohanamachi\nSeasonal crab from the Sea of Japan'));
  assert.ok(isFood('Foo\n4.1 (562)\nJapanese · 7-5-1 Konohanamachi'));
  assert.ok(isFood('Foo\n4.1 (562)\nFrench'));
  assert.ok(isFood('Foo\n4.1 (562)\nSomething new · 1-2-3\nDine-in · No delivery'));
  assert.ok(isFood('店\n4.1 (562) · ￥1,000～2,000'));
  assert.ok(!isFood('Kenrokuen\n4.5 (9,000)\nJapanese garden · 1 Kenrokumachi'));
  assert.ok(!isFood('Park Hyatt Tokyo\n4.6(3,000)\n5-star hotel'));
  assert.ok(!isFood('Yebisu Museum\n4.2(900)\nMuseum\n"The cafe restaurant was nice"'));
  assert.ok(!isFood('EBISUHOLIC HOTEL\n4.0\n3-star hotel\nRelaxed hotel with breakfast\n$153\nFree breakfast'));
  assert.ok(!isFood('illi Lay\n4.9\nHotel\n$272\nRestaurant'));
  assert.ok(!isFood('ホテル雅叙園東京\n4.4\n5 つ星ホテル\nレストラン'));
  assert.ok(isFood('Hotel Okura Bakery\n4.4\nBakery'));
  assert.ok(!isFood('Barber Tokyo\n4.2(900)\nBarber shop'));
});

test('parseSearch reads cards, decodes entities, rejects other hosts', () => {
  const html = card(1, 'Joe&#39;s &amp; Co', '3.46', 'Ebisu Sta. 213m / Ramen') +
    card(2, 'Evil', '5.00', 'x').replace('https://tabelog.com/', 'https://evil.example/');
  assert.deepEqual(parseSearch(html), [{
    url: 'https://tabelog.com/en/tokyo/A1303/A130302/1/', name: "Joe's & Co", area: 'Ebisu Sta. 213m / Ramen', score: 3.46, reviews: 1291 }]);
  assert.equal(parseSearch(card(3, 'New place', '-', 'x'))[0].score, null);
  assert.deepEqual(parseSearch('<html></html>'), []);
});

// Neighbors as Tabelog really lists them at each spot.
const at = (area, ...names) => names.map(name => ({ url: `https://tabelog.com/en/tokyo/A1/A101/${name}/`, name, area }));
const pick = (name, text, results) => bestMatch(name, text, results)?.name ?? null;

test('bestMatch: spelling, spacing and extra words on either side', () => {
  const kanazawa = at('Nomachi Sta. 1066m / Japanese Cuisine', 'Kiku Yoshi', 'Sankaku', 'Doigami Tofu Ten');
  assert.equal(pick('Kikuyoshi Sakai', 'Japanese', kanazawa), 'Kiku Yoshi');
  const ebisu = at('Ebisu Sta. 300m / Ramen', 'Senrogiwa', 'Tokyo Bombay Ebisu honten', 'Menya Honoru Ebisu ten', 'A MOMENT Ebisu');
  assert.equal(pick('Halal Ramen Honolu', 'Ramen · Ebisuminami, 1 Chome-23-1', ebisu), 'Menya Honoru Ebisu ten');
  const osaka = at('Shinsaibashi Sta. 200m / Izakaya', 'Teppan Shuka', 'Teppan Bistro GT', 'Dining bar HOKOYA');
  assert.equal(pick('Izakaya Teppanshka', 'Izakaya restaurant', osaka), 'Teppan Shuka');
  const tenjin = at('Tenjin Sta. 300m / Ramen, Izakaya', 'Fukuoka Yakitori Sensho Tenjin ten', 'Hakata Ramen ShinShin Tenjin honten', 'Tamari');
  assert.equal(pick('Shin Shin', 'Ramen restaurant', tenjin), 'Hakata Ramen ShinShin Tenjin honten');
  assert.equal(pick('Ōmura', 'Soba', at('X Sta. 1m / Soba', 'Oomura', 'Omuraisu Tei')), 'Oomura');
});

test('bestMatch: words about the area, the cuisine or the whole building are not enough', () => {
  const tsukiji = at('Tsukiji Sta. 90m / Sushi, Cafe', 'Taiyaki Kanda Daruma Tsukiji ten', 'Starbucks Coffee Tsukiji ekimae ten', 'Tsukiji Sushi Chou Bekkan');
  assert.equal(pick('Standing Sushi Bar', 'Japanese restaurant', tsukiji), null);
  assert.equal(pick('ENGINE SHINJUKU', 'Ramen restaurant', at('Shinjuku Sta. 500m / Sushi', 'Tsukiji Sushi Ko Takumi Shinjuku ten')), null);
  assert.equal(pick('Ramen Tyson', 'Ramen', at('X Sta. 1m / Ramen', 'Ramen', 'Ramen Takahashi')), null);
  const building = at('Ebisucho Sta. 200m / Okonomiyaki', 'Okonomimura Momotaro', 'Okonomi Mura Atom', 'Okonomi Mura Takenoko', 'Teppei');
  assert.equal(pick('Okonomiyaki Ron (3rd Floor Of Okonomimura)', 'Okonomiyaki restaurant', building), null);
  assert.equal(pick('AFURI Ebisu', 'Ramen', []), null);
});

test('boxUrl', () => {
  const q = new URL(boxUrl(36, 136, 111.195, { word: '次郎', page: 2 }));
  assert.equal(q.pathname, '/en/rstLst/2/');
  assert.deepEqual(['minLat', 'maxLat', 'sw'].map(k => q.searchParams.get(k)), ['35.999000', '36.001000', '次郎']);
  assert.ok(!boxUrl(36, 136, 15).includes('sw='));
});

test('searchWord: the most telling word, as Google spells it', () => {
  assert.equal(searchWord('Hida Takayama Gyoza Sohonzan', 'Restaurant', at('Takayama Sta. 300m / Gyoza', 'Alba')), 'Sohonzan');
  assert.equal(searchWord('Seafood Koufuku', 'Seafood restaurant', []), 'Koufuku');
  assert.equal(searchWord('すきやばし次郎', '寿司店', []), 'すきやばし次郎');
});

test('tier: 3.5+ only, stronger with more reviews', () => {
  assert.equal(tier(3.49, 5000), 0);
  assert.equal(tier(null, 0), 0);
  assert.equal(tier(3.5, 99), 1);
  assert.equal(tier(3.5, 100), 2);
  assert.equal(tier(4.2, 999), 2);
  assert.equal(tier(3.5, 1000), 3);
});
