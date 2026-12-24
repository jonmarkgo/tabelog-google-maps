# Tabelog scores on Google Maps

Status: approved 2026-12-23 (option 1).

**Why:** compare Google and Tabelog ratings easily, without leaving Google Maps.

**Goal:** each restaurant in Japan shows its Tabelog score, review count and English
Tabelog link next to its Google rating, in the results list and the place panel, with no clicks.

**Non-goals:** map pins, publishing to the Chrome Web Store, settings, accounts, a server.

**Anti-goals:** showing another restaurant's score; hammering Tabelog; evading its bot checks.

## Approaches considered
1. **Automatic in list and panel (picked).** Compare a page at a glance. Most requests.
2. Only on opening a restaurant. Few requests, no comparing across the list.
3. Button per result. Gentlest, but a click per score.

Tabelog's private mobile-app API (horse-3903/tabelog-api-spec) was rejected: it means posing
as the app, and the website already supplies everything needed.

## How it works
- Plain Manifest V3 extension, no build step or dependencies.
- Content script reads name and coordinates from the `!3d<lat>!4d<lng>` in each place link.
  Only restaurants inside Japan are looked up.
- Service worker asks Tabelog for everything within 15 m of the Google pin
  (`/en/rstLst/?minLat&maxLat&minLon&maxLon`) and picks the name that fits best. Result cards already
  carry the score and review count, so most lookups take one request.
- If nothing fits, one more request searches 60 m around for the name's most telling word.
- "Fits best" is one similarity score, with no list of special words. A word counts by its length, a tenth
  of that if Google's card or Tabelog's area/genre lines also say it, and less the more neighbors share it.
  Spacing, long vowels, L/R and small typos are folded. Below 0.4: "Search Tabelog" link.
- Japanese-only names can't be compared with Tabelog's English pages, so Tabelog's own search within 60 m
  must return exactly one place.
- The whole loaded list is looked up, on-screen restaurants first, three at a time, with requests started at least 0.3 s apart. Results are saved for 7 days, and saved ones show at once. Reloading the extension keeps them unless `MATCHING` was raised.
- On a bot check or rate limit (403/429), lookups pause and the badge links to Tabelog.
  The extension never tries to solve or bypass it.
- Scores of 3.5 and up are highlighted, because Tabelog scores run lower than Google's.

## Testing
Node's built-in test runner for parsing and matching; live check on Google Maps.
When a match is wrong or missing, fix the score and re-check it on a fresh sample of places. Don't add special cases.
