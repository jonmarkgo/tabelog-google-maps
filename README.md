# Tabelog Scores for Google Maps™

Shows the Tabelog score, review count and English link next to Google ratings for restaurants in Japan,
in the results list and on the restaurant's panel.

> **Unofficial.** This is a free, not-for-profit personal project. It is not affiliated with, endorsed by or sponsored by Google or Tabelog.

## Install
1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and pick this folder.
3. Reload any open Google Maps tab.

## Good to know
- Tabelog scores run lower than Google's. 3.5 and up is very good, and is highlighted by review count:
  outlined score (under 100), solid orange with a stripe on the card (100+), dark red with a tinted card (1,000+).
- Places are matched by location first (what Tabelog lists at that spot), then by the closest name.
- "Search Tabelog" opens everything Tabelog lists around that spot. It means no confident match, or that Tabelog is limiting lookups (hover to see which).
- Scores are saved in Chrome's local storage for 7 days, including when you reload the extension. The whole loaded list is looked up, on-screen restaurants first, at most about 3 requests a second.

## Test
`node --test`

## License
[MIT](LICENSE)
