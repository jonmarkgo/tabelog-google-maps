# Chrome Web Store listing

> Last updated: 2026-12-25, for version 0.10.0. Copy each block into the matching dashboard field.
> The zip and screenshots are in `dist/` (not in git).

## Store listing

**Name and short description:** taken from `manifest.json`.

**Detailed description**
```
See Tabelog scores right next to Google ratings when you look for restaurants in Japan on Google Maps.

Tabelog is Japan's best-known restaurant review site, and its scores often tell a different story from Google's. This extension puts the two side by side, so you can compare them without looking up each restaurant yourself. It also marks restaurants that are in the Michelin Guide.

UNOFFICIAL: This is a free, not-for-profit personal project. It is not affiliated with, endorsed by or sponsored by Google, Tabelog or Michelin.

FEATURES
• Tabelog score and number of reviews for restaurants in the results list and on each restaurant's page
• One click opens the restaurant's English page on Tabelog
• Scores of 3.5 and up are highlighted, and the highlight gets stronger with 100+ and 1,000+ reviews
• Tabelog awards are shown next to the score, such as Gold, Silver, Bronze and "Tabelog 100"
• A calendar icon shows which restaurants you can book online on Tabelog
• Michelin stars, Bib Gourmand and Selected restaurants are marked in Tokyo, Kyoto, Osaka and Nara, with a link to the Michelin Guide
• On Tabelog, every restaurant gets a Google Maps link, and Michelin awards are marked there too
• Optional: see Google's rating on Tabelog too, by adding your own Google Maps Platform key
• No sign-in, no ads, and no setup for Tabelog scores

HOW TO USE
1. Open Google Maps and search for restaurants anywhere in Japan
2. Scores appear under the Google rating
3. Click a score to open the restaurant on Tabelog
4. On Tabelog, click "Google Maps" to go the other way

GOOD TO KNOW
• Tabelog scores run lower than Google's. 3.5 and up is very good.
• Michelin awards come from a list inside the extension. Hover over one to see its date.
• If there is no confident match, you get a "Search Tabelog" link instead of a guess.

PRIVACY
To find a score, the extension sends the restaurant's map coordinates, and sometimes part of its name, to tabelog.com, without your Tabelog cookies. Results are saved only in your browser. Nothing is sent to the developer or to Michelin. If you choose to add your own Google key, the restaurants you open on Tabelog are sent to Google to get their ratings.

SUPPORT
https://github.com/jonmarkgo/tabelog-google-maps/issues

The Tabelog name and ratings belong to Tabelog. The Michelin name and awards belong to Michelin. Google Maps is a trademark of Google LLC. Use of this trademark is subject to Google Permissions.
```

- **Category:** Travel (or the closest offered)
- **Language:** English
- **Icon:** `icons/icon-128.png`
- **Screenshots:** `dist/screenshot-1-list.png`, `dist/screenshot-2-panel.png`, `dist/screenshot-3-awards.png` (1280×800)
- **Homepage:** https://github.com/jonmarkgo/tabelog-google-maps
- **Support:** https://github.com/jonmarkgo/tabelog-google-maps/issues

## Privacy tab

**Single purpose**
```
Lets you compare ratings for restaurants in Japan: Tabelog scores on Google Maps, Google Maps links and ratings on Tabelog, and Michelin Guide awards on both.
```

**`storage` justification**
```
Saves the Tabelog results already looked up for 7 days on the user's device, so the same restaurant isn't looked up again each time it appears. If the user adds their own Google key, it also saves the key, a monthly count of lookups and Google's place IDs.
```

**Host permission justification** (tabelog.com, and running on Google Maps pages)
```
tabelog.com: the extension looks up each restaurant's score, review count and page link on Tabelog. On Tabelog's own pages, it reads the restaurant's name, address, phone number and coordinates, and adds a Google Maps link and any Michelin Guide award, plus Google's rating if the user has added their own Google key. Google Maps pages (google.com/maps and google.co.jp/maps): the extension reads the names and coordinates of the restaurants shown, and displays the Tabelog score and any Michelin Guide award under each Google rating. It runs on no other sites.
```

- **Remote code:** No
- **Data collected:** tick **Website content** (restaurant names and coordinates are sent to tabelog.com, and to Google if
  the user adds a key) and **Authentication information** (the optional Google key, saved on the device and sent only to Google).
- **Certifications:** all three are true (not sold, not used for unrelated purposes, not used for lending).
- **Privacy policy:** https://github.com/jonmarkgo/tabelog-google-maps/blob/main/PRIVACY.md

## Version history

| Version | Date | Changes | Status |
|---|---|---|---|
| 0.10.0 | 2026-12-25 | Michelin awards on Tabelog, clearer rating button in lists, option to load ratings while scrolling, stricter Michelin address check | Not uploaded |
| 0.9.0 | 2026-12-24 | Google Maps links on Tabelog, and Google ratings with the user's own key; options page; no new permissions | Not uploaded |
| 0.8.0 | 2026-12-24 | Calendar icon for restaurants with online booking on Tabelog | Not uploaded |
| 0.7.0 | 2026-12-24 | Michelin Guide awards from a bundled list; no new permissions | Not uploaded |
| 0.6.0 | 2026-12-24 | Award badges, lookups without cookies, street number check for loose name matches | Not uploaded |
| 0.5.0 | 2026-12-24 | First submission | Uploaded as a draft |
