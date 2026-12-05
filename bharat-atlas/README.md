# Bharat Atlas

Interactive atlas + encyclopedia of India. Express API, React 19 frontend, static Markdown/JSON content layers, and a resumable research pipeline.

```bash
cd bharat-atlas && npm install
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
