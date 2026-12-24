# Tabelog on Google Maps: plan

Spec: ../specs/2026-12-23-tabelog-google-maps-design.md

- [x] 1. `match.js` (pure, no chrome.* APIs) + `match.test.js`: `inJapan`, `isFood`, `parseSearch`,
      `boxUrl`, `bestMatch`, `searchWord`, `tier`. Run `node --test`.
- [x] 2. `background.js`: overlapping requests started at least 0.3 s apart, 7-day cache, 10-minute pause on 403/429.
      Message `{names, lat, lng, text, savedOnly}` -> `{status: found|none|new|blocked|error|skip, ...}`.
- [x] 3. `content.js` + `content.css`: badges in results list and place panel.
- [x] 4. Live check on Google Maps with the unpacked extension.

Facts from the live sites:
- `/en/rstLst/?minLat&maxLat&minLon&maxLon` lists everything in a map box and combines with `sw=<word>`; pages are
  `/en/rstLst/2/?...`, 20 per page. Plain `lat` and `lon` are ignored. Phone numbers find nothing.
- Result cards include score and review count, so detail pages aren't needed.
- Google's and Tabelog's coordinates usually agree to within 15 m.
- Link aria-labels can end in " · Visited link", so names come from the `/maps/place/<name>/` path.
- The panel's Japanese name is the first `h2` in the panel. Tabelog's English pages show only romanized names,
  so a Japanese-only name cannot be compared as text: accept Tabelog's own search hit if it is the only one within 60 m.
- `sw` is literal: one unknown word means no results, so search one word, spelled as Google has it.
