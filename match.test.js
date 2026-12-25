import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchPlace, findPlaceId, isSamePlace } from './google.js';
import { bestMatch, boxUrl, findMichelin, maybeMichelin, parsePlace, inJapan, isFood, parseAddress, parseSearch, sameStreet, searchWord, tier } from './match.js';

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
    url: 'https://tabelog.com/en/tokyo/A1303/A130302/1/', name: "Joe's & Co", area: 'Ebisu Sta. 213m / Ramen', score: 3.46, reviews: 1291, bookable: false, awards: [] }]);
  assert.equal(parseSearch(card(3, 'New place', '-', 'x'))[0].score, null);
  assert.deepEqual(parseSearch('<html></html>'), []);
  const calendar = '<div class="js-rstlist-calendar-frame list-rst__calendar-frame"><div class="list-rst__calendar-title"><span>Online reservation</span></div></div>';
  assert.deepEqual(parseSearch(card(4, 'A', '3', 'x') + calendar + card(5, 'B', '3', 'x')).map(r => r.bookable), [true, false]);
});

test('parseSearch reads awards, one label per kind', () => {
  const badge = (kind, text) => `<div class="list-rst__award-badge"><span class="c-badge-${kind} c-badge-${kind}--square"><i>${text}</i></span></div>`;
  const html = card(1, 'A', '4.1', 'x') + badge('award', 'The Tabelog Award 2026 Bronze winner') +
    badge('hyakumeiten', 'Selected for Tabelog Sushi TOKYO &quot;Tabelog 100&quot; 2025') +
    badge('hyakumeiten', 'Selected for Tabelog Grill TOKYO &quot;Tabelog 100&quot; 2026') + card(2, 'B', '3.1', 'x');
  const [a, b] = parseSearch(html);
  assert.deepEqual(a.awards, [
    { label: 'Bronze Award', title: 'The Tabelog Award 2026 Bronze winner' },
    { label: 'Tabelog 100', title: 'Selected for Tabelog Sushi TOKYO "Tabelog 100" 2025\nSelected for Tabelog Grill TOKYO "Tabelog 100" 2026' }]);
  assert.deepEqual(b.awards, []);
});

test('sameStreet: Tabelog\'s street number has to be on the Google card', () => {
  assert.ok(sameStreet('Izakaya restaurant · Kokubuncho, 2 Chome−1−3 エーラクフレンディアビル 1階', '宮城県仙台市青葉区国分町2-1-3 エーラクフレンディアビル 1F'));
  assert.ok(sameStreet('Kawaramachi, 1-chome−４−8', '香川県高松市瓦町1-4-8'));
  assert.ok(sameStreet('1 Chome Minami 3 Johigashi', '北海道札幌市中央区南3条東1 二条市場内'));
  assert.ok(!sameStreet('Izakaya restaurant · 404‐1 Fukumotocho', '京都府京都市下京区福本町404-10'));
  assert.ok(!sameStreet('4.2 (1,048)\nBistro · 2 Chome-8-7 Nagono\nClosed · Opens 4:30 PM', '愛知県名古屋市西区那古野2-4-8'));
  assert.ok(!sameStreet('Bistro', '愛知県名古屋市西区那古野2-4-8')); // nothing to confirm it with
  assert.ok(!sameStreet('Bistro · 2 Chome-8-7 Nagono', ''));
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

test('findMichelin: near, and the same name or street number', () => {
  const guide = (name, area, lat, lng, award) => ({ name, area, lat, lng, award, url: `https://guide.michelin.com/en/tokyo-region/tokyo/restaurant/${name}` });
  const all = [
    guide('Métis Roppongi', 'French / 1F, 5-18-22 Roppongi, Minato-ku, Tokyo, 106-0032', 35.66, 139.7364, '1 Star'),
    guide('LE UN', 'French / 4 Nishijodocho, Nara, 630-8344', 34.6779, 135.8301, 'Selected Restaurants'),
    guide('Gion Owatari', 'Japanese / 570-265 Gionmachi Minamigawa, Higashiyama-ku, Kyoto, 605-0074', 35.0021, 135.7751, '1 Star'),
    guide('Nikutoieba Matsuda', 'Beef / 5-2-40 Naizencho, Kashihara, Nara, 634-0804', 34.5096, 135.7927, 'Bib Gourmand')];
  const find = (names, lat, lng, text) => findMichelin(names, lat, lng, text, all)?.name ?? null;
  assert.equal(find(['Métis六本木'], 35.66001, 139.73642, 'French restaurant · Roppongi, 5 Chome−18−22 FORCEビル １F'), 'Métis Roppongi');
  assert.equal(find(['Métis六本木'], 35.665, 139.73642, 'French restaurant · Roppongi, 5 Chome−18−22'), null); // 550 m away
  assert.equal(find(['LE UN（ルアン）風の ならまち（旧：NIPPONIA HOTEL 奈良 ならまち）'], 34.67795, 135.83015, 'Restaurant · 4 Nishijodocho'), 'LE UN');
  assert.equal(find(['Gion Loka'], 35.0025, 135.7751, 'Japanese restaurant · 446 Kamibentencho'), null);
  // A Japanese name can't be compared, but the name Tabelog gives for the place can.
  assert.equal(find(['#肉といえば松田 奈良本店'], 34.5096, 135.7927, '焼肉店'), null);
  assert.equal(find(['#肉といえば松田 奈良本店', 'Nikutoieba Matsuda Nara honten'], 34.5096, 135.7927, '焼肉店'), 'Nikutoieba Matsuda');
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

test('isSamePlace: phone, name, or street number for names that cannot be compared', () => {
  const tabelog = { name: 'Restaurant Ryuzu', phone: '+81-3-5770-4236', area: 'French', url: 'https://tabelog.com/en/tokyo/A1307/A130701/13122126/',
    address: "東京都港区六本木4-2-35 VORT六本木Dual's B1F" };
  const google = (name, address, phone = '') => ({ name, address, phone });
  const here = 'Japan, 〒106-0032 Tokyo, Minato City, Roppongi, 4 Chome−2−35 B1F';
  assert.ok(isSamePlace(tabelog, google('Ryuzu', here)));
  assert.ok(isSamePlace(tabelog, google('Something Else', 'Japan', '+81 3-5770-4236')));
  assert.ok(isSamePlace(tabelog, google('リューズ', here)));
  assert.ok(!isSamePlace(tabelog, google('リューズ', 'Japan, Roppongi, 4 Chome−5−1')));
  assert.ok(!isSamePlace(tabelog, google('Le Bourguignon', here)));
  assert.ok(!isSamePlace({ ...tabelog, phone: '' }, google('Le Bourguignon', here, '')));
});

test('Google lookups: free search for the ID, then one billed call for the rating', async t => {
  const calls = [];
  const replies = [{ places: [{ id: 'abc' }] }, { displayName: { text: 'Ryuzu' }, formattedAddress: 'x', rating: 4.5, userRatingCount: 538, googleMapsUri: 'https://maps.google.com/?cid=1' }, {}];
  t.mock.method(globalThis, 'fetch', async (url, opt) => { calls.push({ url, ...opt }); return Response.json(replies[calls.length - 1]); });
  assert.equal(await findPlaceId({ name: 'Ryuzu', lat: 35.66, lng: 139.73 }, 'k'), 'abc');
  assert.equal(calls[0].headers['X-Goog-FieldMask'], 'places.id'); // any other field would make the search a paid one
  assert.deepEqual(await fetchPlace('abc', 'k'), { name: 'Ryuzu', address: 'x', phone: '', rating: 4.5, reviews: 538, url: 'https://maps.google.com/?cid=1' });
  assert.equal(calls[1].url, 'https://places.googleapis.com/v1/places/abc');
  assert.equal(await findPlaceId({ name: 'Nothing here', lat: 35.66, lng: 139.73 }, 'k'), null);
});

test('Google lookups: errors carry the status and Google\'s own message', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ error: { message: 'API key not valid.' } }, { status: 400 }));
  await assert.rejects(findPlaceId({ name: 'x', lat: 1, lng: 1 }, 'bad'), { status: 400, message: 'API key not valid.' });
});

test('findMichelin: unless the names are nearly the same, the street number and floor decide', () => {
  const entry = (name, area) => ({ name, area, url: 'https://guide.michelin.com/en/osaka-region/osaka/restaurant/x', lat: 34.7, lng: 135.5, award: '1 Star' });
  const find = (name, text, ...guide) => findMichelin([name], 34.7, 135.5, text, guide)?.name;
  const kashiwaya = entry('Kashiwaya Osaka Kitashinchi', 'Japanese / 5F, 1-7-4 Sonezakishinchi, Kita-ku, Osaka, 530-0002');
  assert.equal(find('KARIN Kitashinchi', 'Bar 大阪府大阪市北区堂島1-1-13', kashiwaya), undefined);
  const terrace = entry('Hei Fung Terrace', 'Chinese / 2F, The Peninsula Tokyo, 1-8-1 Yurakucho, Chiyoda-ku, Tokyo, 100-0006');
  assert.equal(find('The Terrace', 'Cafe 東京都千代田区有楽町1-8-1 ザ・ペニンシュラ東京 １Ｆ', terrace), undefined); // same building, other floor
  const amber = entry('Chugoku Hanten Kohakukyu (Amber Palace)', 'Chinese / 5F, Palace Hotel Tokyo, 1-1-1 Marunouchi, Chiyoda-ku, Tokyo, 100-0005');
  assert.equal(find('China Hanten Kohaku Kyu', 'Chinese 東京都千代田区丸の内 1-1-1 パレスホテル東京 5F', amber), amber.name);
  const maruyama = entry('Kenninji Gion Maruyama', 'Japanese / 566-16 Komatsucho, Higashiyama-ku, Kyoto, 605-0811');
  assert.equal(find('Kenninji Gion Maruyama', 'Japanese 京都府京都市東山区小松町566-15', maruyama), maruyama.name); // the sites differ by one
  const eel = entry('Unagi Tokito Azabu', 'Unagi / Freshwater Eel / 2-3-4 Azabu, Minato-ku, Tokyo, 106-0041'); // a slash in the cuisine
  assert.equal(find('Tokito Honten', 'Unagi 東京都港区麻布2-3-4', eel), eel.name);
});

test('maybeMichelin: by name, in the same prefecture only', () => {
  const guide = [{ name: 'Ryuzu', area: 'French / 4-2-35 Roppongi, Minato-ku, Tokyo, 106-0032', url: 'https://guide.michelin.com/en/tokyo-region/tokyo/restaurant/ryuzu' }];
  assert.ok(maybeMichelin('Restaurant Ryuzu', 'Roppongi Sta. 100m / French', 'https://tabelog.com/en/tokyo/A1307/A130701/13122126/', guide));
  assert.ok(!maybeMichelin('Restaurant Ryuzu', 'French', 'https://tabelog.com/en/kyoto/A2601/A260201/26000001/', guide));
  assert.ok(!maybeMichelin('BALCON TOKYO', 'Roppongi Sta. 100m / French', 'https://tabelog.com/en/tokyo/A1307/A130701/13214530/', guide));
});

test('parsePlace: location from the page data, address from the table', () => {
  const html = `<script type="application/ld+json">{"@type":"BreadcrumbList"}</script><script type="application/ld+json">{"@type":"Restaurant","name":"Restaurant Ryuzu",
    "address":{"addressLocality":"東京都港区六本木"},"geo":{"latitude":35.66,"longitude":139.73},"servesCuisine":"French","telephone":"+81-3-5770-4236"}</script>
    <p class="rstinfo-table__address"><span>東京都</span>港区六本木4-2-35</p>`;
  assert.deepEqual(parsePlace(html, 'https://tabelog.com/en/tokyo/A1307/A130701/13122126/?x=1'), { id: '13122126', url: 'https://tabelog.com/en/tokyo/A1307/A130701/13122126/?x=1',
    name: 'Restaurant Ryuzu', lat: 35.66, lng: 139.73, phone: '+81-3-5770-4236', area: 'French 東京都港区六本木', address: '東京都港区六本木4-2-35' });
  assert.equal(parsePlace('<html></html>', 'https://tabelog.com/en/'), null);
});
