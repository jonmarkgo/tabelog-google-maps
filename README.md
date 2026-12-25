# Tabelog Scores for Google Maps™

Shows the Tabelog score, review count and English link next to Google ratings for restaurants in Japan,
in the results list and on the restaurant's panel. Restaurants in the Michelin Guide are marked too.
On Tabelog, it adds a Google Maps link and any Michelin award to each restaurant, and Google's rating if you add your own Google key.

> **Unofficial.** This is a free, not-for-profit personal project. It is not affiliated with, endorsed by or sponsored by Google, Tabelog or Michelin.

## Install
1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and pick this folder.
3. Reload any open Google Maps tab.

## Good to know
- Tabelog scores run lower than Google's. 3.5 and up is very good, and is highlighted by review count:
  outlined score (under 100), solid orange with a stripe on the card (100+), dark red with a tinted card (1,000+).
- Tabelog awards (Gold, Silver and Bronze, and "Tabelog 100") show next to the score. Hover for the year and category.
- A calendar icon next to the score means you can book online on the restaurant's English Tabelog page. Some places only take online bookings on the Japanese one.
- Michelin stars, Bib Gourmand and Selected (recommended, no star) show as a black or outlined label that links to the Michelin Guide.
  The guide covers Tokyo, Kyoto, Osaka and Nara. The list ships with the extension, so nothing is sent to Michelin, and it is as old as the date you see when you hover.
  Tabelog's lists don't say where a restaurant is, so if its name could be in the guide, the extension opens its Tabelog page to compare addresses.
- Places are matched by location first (what Tabelog lists at that spot), then by the closest name. If the names are only a loose fit, the street number has to agree too.
- "Search Tabelog" opens everything Tabelog lists around that spot. It means no confident match, or that Tabelog is limiting lookups (hover to see which).
- Scores are saved in Chrome's local storage for 7 days, including when you reload the extension. The whole loaded list is looked up, on-screen restaurants first, at most about 3 requests a second, without your Tabelog cookies.

## Google ratings on Tabelog (optional)
Without a key, Tabelog pages get Google Maps links and nothing is sent to Google. To see ratings, right-click the extension's icon,
choose **Options**, and follow the steps there to add your own Google Maps Platform key.
- Google gives 1,000 free ratings a month. Opening a restaurant's page uses one. In lists, click **Google Maps: show rating** to use one,
  or turn on **Load ratings in lists as I scroll** in the options (up to 20 per page of results).
- The extension stops at 1,000 a month in this browser. The daily limit of 32 in the setup steps is the real safeguard, because Google enforces it.
- Google doesn't allow saving ratings, so opening the same page again uses another. Only Google's place ID is saved.
- If the phone number, name or street number doesn't fit, you get a plain Google Maps search link instead of a guess.

## Test
`node --test`

## Update the Michelin list
`python3 update-michelin.py` rebuilds `michelin-data.js` from [michelin-my-maps](https://github.com/ngshiheng/michelin-my-maps), which updates monthly.

## License
[MIT](LICENSE) for the code. The Michelin Guide awards in `michelin-data.js` belong to Michelin and are not covered by it.
