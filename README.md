# Bharat Atlas

Interactive atlas + encyclopedia of India. Express API, React 19 frontend, static Markdown/JSON content layers, and a resumable research pipeline.

```bash
npm install
npm run geo:build        # boundary geometry (downloads once if missing)
npm run ingest:geo       # inspect + normalise data/raw/kaggle/*.csv (falls back to labelled dev sample)
node scraper/seed-states.mjs
npm run content:generate # Markdown articles from JSON (hand-written files are never overwritten)
npm run validate && npm test
npm run build && npm start   # http://localhost:8787  (API under /api)
# dev: npm run dev:api  +  npm run dev:web (Vite proxies /api)
```

Layout: `server/` API + SSR meta · `web/` frontend · `scraper/` engine (`lib/engine.mjs`, `research.mjs`, `extractors/`) · `shared/schema.mjs` (zod provenance schema) · `content/` Markdown · `data/` JSON · see `PROGRESS.md`.

Add a category: edit `scraper/lib/categories.mjs` + `data/indicators/registry.json`, write an extractor in `scraper/extractors/`. Entity ids never change.
API: `/api/meta /states /cities /entities/:id /articles/:id /indicators/:id /compare /search /sources /datasets /geo/*.geojson`.

## Collecting data (scrapers)

Live scraping needs internet access, so run it on your own machine:

```bash
npm run collect                              # one pass: Wikidata cities -> ingest -> Wikipedia -> OSM counts -> content -> validate
npm run collect -- --loop --interval=20 --hours=8   # repeat every 20 min for 8 hours (resumable; Ctrl-C is safe)
npm run collect:status                       # progress of each job
```

Individual jobs: `npm run discover` (Wikidata cities + coordinates + population), `npm run wikipedia` (article overviews), `npm run research` (OpenStreetMap proxy indicators per city), `npm run content:generate`.
Logs are in `.cache/logs/`; checkpoints in `.cache/jobs/`. Every scraper registers its source in `data/sources/sources.json` (add/update only, with run count and last-scraped time), which the Sources page shows.

Honest limits: OSM counts are proxies (confidence C). Wikidata populations are secondary (confidence B, unverified). Geography beyond coordinates, GDP, agriculture and government stay "not collected" until an official extractor is added in `scraper/extractors/`. Dropping a Kaggle CSV into `data/raw/kaggle/` and running `npm run ingest:geo` adds more places. These scrapers were unit-tested against sample payloads only; the sandbox could not reach the live APIs.

### Supplied locations CSV
`node scraper/ingest-locations.mjs path/to/locations.csv` slims the CSV (coordinates, Wikipedia text sorted into the 12 categories, quoted Census populations) into `data/india/source/kaggle-locations.json`; `npm run ingest:geo` then builds the city entities. Rows with an unresolvable state or out-of-India coordinates are listed in `data/india/source/kaggle-locations-report.json`.
