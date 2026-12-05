# Bharat Atlas — progress

| Phase | Status | Notes |
|---|---|---|
| 1 Repo/dataset inspection, structure | ✅ | Kaggle host is unreachable from the build sandbox; ingest inspects `data/raw/kaggle/*.csv` and reports detected columns. Falls back to a labelled dev sample (18 cities, `sample: true`). |
| 2 Shell, themes, homepage | ✅ | Sidebar/mobile drawer, persistent light/dark (next-themes), search dialog (`/` or ⌘K), Motion transitions, reduced-motion aware. |
| 3 Map | ✅ | MapLibre, real state polygons (GADM, simplified 23 MB → 156 KB), choropleth per indicator, clustering, hover, click, camera, layer toggles, rank labels. |
| 4 Entity pages | ✅ | State / district / city share one template (article, quick facts, map, rank chart, provenance table). River/mountain/university/etc. templates: **not built** (no such entities yet). |
| 5 Scraper engine | ◐ | Fetch (robots, rate-limit, retry/backoff, cache), checkpointed `research.mjs` over 12 categories × all entities. **No site extractors written** — units are recorded `no-data`. |
| 6 Markdown + JSON generation | ✅ | `npm run content:generate`, `npm run validate` (zod, referential integrity). |
| 7 Real data integration | ◐ | Only Census 2011 state populations (35) are loaded; marked `unverified` until re-checked at the source. |
| 8 Testing | ◐ | API tests pass (`npm test`); manual browser smoke of all routes. No a11y/Lighthouse audit yet. |

## Known gaps / decisions
- **TanStack Start (SSR) not used.** Vite SPA + TanStack Router; the Express server server-renders `<title>`, meta, canonical, JSON-LD and the article HTML for `/india`, `/states/*`, `/districts/*`, `/cities/*`, `/categories/*` (React then takes over). Migrating to Start later only touches `web/`.
- No district geometry and no basemap tiles (no data source/offline). Telangana and Ladakh have no polygon (2011-era boundaries).
- MDX is not used; articles are Markdown (frontmatter-validated), raw HTML escaped.
- shadcn CLI not run; Radix Dialog is used directly, styling is hand-written Tailwind.
- All indicators except population are empty on purpose. Rankings/map show "not collected".
