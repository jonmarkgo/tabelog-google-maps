# Chrome Web Store listing

> Last updated: 2026-12-24, for version 0.5.0. Copy each block into the matching dashboard field.
> The zip and screenshots are in `dist/` (not in git).

## Store listing

**Name and short description:** taken from `manifest.json`.

**Detailed description**
```
See Tabelog scores right next to Google ratings when you look for restaurants in Japan on Google Maps.

Tabelog is Japan's best-known restaurant review site, and its scores often tell a different story from Google's. This extension puts the two side by side, so you can compare them without looking up each restaurant yourself.

UNOFFICIAL: This is a free, not-for-profit personal project. It is not affiliated with, endorsed by or sponsored by Google or Tabelog.

FEATURES
• Tabelog score and number of reviews for restaurants in the results list and on each restaurant's page
• One click opens the restaurant's English page on Tabelog
• Scores of 3.5 and up are highlighted, and the highlight gets stronger with 100+ and 1,000+ reviews
• No sign-in, no setup, no ads

HOW TO USE
1. Open Google Maps and search for restaurants anywhere in Japan
2. Scores appear under the Google rating
3. Click a score to open the restaurant on Tabelog

GOOD TO KNOW
• Tabelog scores run lower than Google's. 3.5 and up is very good.
• If there is no confident match, you get a "Search Tabelog" link instead of a guess.

PRIVACY
To find a score, the extension sends the restaurant's map coordinates, and sometimes part of its name, to tabelog.com. Results are saved only in your browser. Nothing is sent to the developer.

SUPPORT
https://github.com/jonmarkgo/tabelog-google-maps/issues

The Tabelog name and ratings belong to Tabelog. Google Maps is a trademark of Google LLC. Use of this trademark is subject to Google Permissions.
```

- **Category:** Travel (or the closest offered)
- **Language:** English
- **Icon:** `icons/icon-128.png`
- **Screenshots:** `dist/screenshot-1-list.png`, `dist/screenshot-2-panel.png` (1280×800)
- **Homepage:** https://github.com/jonmarkgo/tabelog-google-maps
- **Support:** https://github.com/jonmarkgo/tabelog-google-maps/issues

## Privacy tab

**Single purpose**
```
Shows the Tabelog score, review count and link for restaurants in Japan next to their Google rating on Google Maps.
```

**`storage` justification**
```
Saves the Tabelog results already looked up for 7 days on the user's device, so the same restaurant isn't looked up again each time it appears.
```

**Host permission justification** (tabelog.com, and running on Google Maps pages)
```
tabelog.com: the extension looks up each restaurant's score, review count and page link on Tabelog. Google Maps pages (google.com/maps and google.co.jp/maps): the extension reads the names and coordinates of the restaurants shown, and displays the Tabelog score under each Google rating. It runs on no other sites.
```

- **Remote code:** No
- **Data collected:** tick **Website content** only. Restaurant names and coordinates from Google Maps pages are
  sent to tabelog.com to find scores.
- **Certifications:** all three are true (not sold, not used for unrelated purposes, not used for lending).
- **Privacy policy:** https://github.com/jonmarkgo/tabelog-google-maps/blob/main/PRIVACY.md

## Version history

| Version | Date | Changes | Status |
|---|---|---|---|
| 0.5.0 | 2026-12-24 | First submission | Draft |
