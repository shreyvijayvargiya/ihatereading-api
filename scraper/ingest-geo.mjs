// Inspect the raw location dataset, report its real schema, and normalise it WITHOUT mutating the original.
// Usage: node scraper/ingest-geo.mjs [dir]   (default data/raw/kaggle, falls back to the labelled dev sample)
import fs from 'node:fs';
import path from 'node:path';
import { readTable } from './lib/csv.mjs';
import { slugify } from './lib/util.mjs';

const dir = process.argv[2] ?? 'data/raw/kaggle';
const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.csv')) : [];
const WD = 'data/raw/wikidata';
const wdFiles = fs.existsSync(WD) ? fs.readdirSync(WD).filter((f) => f.endsWith('.json')) : [];
const SLIM = 'data/india/source/kaggle-locations.json'; const slim = fs.existsSync(SLIM) ? JSON.parse(fs.readFileSync(SLIM, 'utf8')) : [];
const sample = files.length === 0 && wdFiles.length === 0 && slim.length === 0; // dev sample only when there is nothing real
const useDir = sample ? 'data/raw/sample' : dir;
const useFiles = sample ? ['sample-cities.csv'] : (slim.length ? [] : files); // the slimmed locations file replaces re-reading the heavy CSV
if (sample) console.warn(`!! No CSV in ${dir}. Using DEV SAMPLE (${useDir}). Entities are flagged sample:true.`);

const states = JSON.parse(fs.readFileSync('data/india/states/states.json', 'utf8'));
const norm = (s) => slugify(s).replace(/-/g, '');
const stateLookup = new Map();
for (const s of states) for (const n of [s.name, ...s.aliases]) stateLookup.set(norm(n), s.id);

// Heuristic column detection - reported to the user, never assumed silently.
const PICK = {
  id: [/^(id|location_?id|place_?id|city_?id|sno|s_?no)$/i], name: [/^(city|city_?name|place|place_?name|location|name|town)$/i],
  state: [/^(state|state_?name|admin_?name|state_?ut)$/i], district: [/^(district|district_?name)$/i],
  lat: [/^(lat|latitude|y)$/i], lng: [/^(lng|lon|long|longitude|x)$/i],
};
const detect = (cols) => Object.fromEntries(Object.entries(PICK).map(([k, res]) => [k, cols.find((c) => res.some((r) => r.test(c))) ?? null]));

const cities = []; const report = { files: {}, rejected: [] };
for (const f of useFiles) {
  const { columns, rows } = readTable(fs.readFileSync(path.join(useDir, f), 'utf8'));
  const map = detect(columns);
  report.files[f] = { rows: rows.length, columns, detected: map };
  if (!map.name) { console.error(`${f}: no place-name column detected among`, columns, '- skipped'); continue; }
  rows.forEach((r, i) => {
    const lat = map.lat ? parseFloat(r[map.lat]) : NaN, lng = map.lng ? parseFloat(r[map.lng]) : NaN;
    const valid = Number.isFinite(lat) && Number.isFinite(lng) && lat >= 6 && lat <= 37.5 && lng >= 68 && lng <= 98; // India bbox incl. islands
    const stateId = map.state ? (stateLookup.get(norm(r[map.state])) ?? null) : null;
    if (!valid && (map.lat || map.lng)) report.rejected.push({ file: f, row: i + 2, name: r[map.name], reason: 'coordinates missing or outside India bbox' });
    const originalId = map.id ? r[map.id] : `${f}:${i + 2}`;
    cities.push({
      id: `city-${slugify(r[map.name])}${stateId ? '-' + stateId.slice(3) : ''}`, type: 'city', name: r[map.name], aliases: [], stateId,
      districtId: map.district && r[map.district] ? `dist-${slugify(r[map.district])}${stateId ? '-' + stateId.slice(3) : ''}` : null,
      lat: valid ? lat : null, lng: valid ? lng : null, // coordinates kept only if they pass validation; the raw values stay in `original`
      originalId, original: r, sample,
    });
  });
}
// User-supplied locations (scraper/ingest-locations.mjs): coordinates + Wikipedia text; Census population quoted in the article becomes an observation.
const locObs = [];
for (const r of slim) {
  cities.push({ id: r.id, type: 'city', name: r.name, aliases: [], stateId: r.stateId, districtId: null, lat: r.lat, lng: r.lng, originalId: r.csvId, original: { source: 'kaggle-india-locations', mapsUrl: r.mapsUrl, wikipediaUrl: r.wikipediaUrl }, sample: false });
  if (r.population) locObs.push({ entityId: r.id, indicatorId: 'population', value: r.population.value, unit: 'persons', scope: 'city', referenceYear: r.population.year, financialYear: null, sourceId: 'kaggle-india-locations', sourceUrl: r.wikipediaUrl ?? 'https://en.wikipedia.org/', publisher: 'Wikipedia contributors (via supplied locations dataset)', publicationDate: null, accessDate: '2025-08-18', methodology: `Census ${r.population.year} figure quoted in the city's Wikipedia article text. Secondary source; municipal/urban scope as quoted there.`, confidence: 'B', verification: 'unverified' });
}
// Wikidata discovery output (scraper/jobs/discover-wikidata.mjs): adds places the CSV lacks; population becomes a sourced observation.
const wdObs = [];
for (const f of wdFiles) for (const r of JSON.parse(fs.readFileSync(path.join(WD, f), 'utf8'))) {
  const stateId = stateLookup.get(norm(r.stateName)) ?? null; const id = `city-${slugify(r.name)}${stateId ? '-' + stateId.slice(3) : ''}`;
  cities.push({ id, type: 'city', name: r.name, aliases: [], stateId, districtId: null, lat: r.lat, lng: r.lng, originalId: r.qid, original: { source: 'wikidata', ...r }, sample: false, fromWikidata: true });
  if (r.population) wdObs.push({ entityId: id, indicatorId: 'population', value: r.population, unit: 'persons', scope: 'city', referenceYear: r.populationDate ? +r.populationDate.slice(0, 4) : null, financialYear: null, sourceId: 'wikidata', sourceUrl: `https://www.wikidata.org/wiki/${r.qid}`, publisher: 'Wikidata contributors', publicationDate: null, accessDate: new Date().toISOString().slice(0, 10), methodology: 'Latest population statement on the Wikidata item (typically cites Census of India). Secondary source; city/municipal scope as recorded there, not harmonised with urban-agglomeration figures.', confidence: 'B', verification: 'unverified' });
}
// De-duplicate on id; keep first (CSV rows win over Wikidata rows), record collisions.
const seen = new Map(); const out = []; cities.sort((a, b) => !!a.fromWikidata - !!b.fromWikidata);
for (const c of cities) { if (seen.has(c.id)) { report.rejected.push({ name: c.name, reason: `duplicate id ${c.id} (originalId ${c.originalId} vs ${seen.get(c.id)})` }); continue; } seen.set(c.id, c.originalId); out.push(c); }

// Districts are derived only when the dataset names them (no invented geometry).
const districts = new Map();
for (const c of out) if (c.districtId && !districts.has(c.districtId)) districts.set(c.districtId, { id: c.districtId, type: 'district', name: c.original[report.files[useFiles[0]].detected.district], aliases: [], stateId: c.stateId, districtId: null, lat: null, lng: null, originalId: null, original: {}, sample });

fs.mkdirSync('data/india/districts', { recursive: true });
fs.rmSync('data/india/cities', { recursive: true, force: true }); fs.mkdirSync('data/india/cities', { recursive: true });
const byState = Object.groupBy(out, (c) => c.stateId ?? 'unassigned');
for (const [sid, list] of Object.entries(byState)) fs.writeFileSync(`data/india/cities/${sid}.json`, JSON.stringify(list, null, 1)); // split by region for lazy loading
const keep = new Set(out.map((c) => c.id)); fs.mkdirSync('data/indicators/population', { recursive: true });
fs.writeFileSync('data/indicators/population/wikidata-city-population.json', JSON.stringify([...locObs, ...wdObs].filter((o) => keep.has(o.entityId)), null, 1));
fs.writeFileSync('data/india/districts/districts.json', JSON.stringify([...districts.values()], null, 1));
report.summary = { cities: out.length, districts: districts.size, withCoordinates: out.filter((c) => c.lat != null).length, unassignedState: (byState.unassigned ?? []).length, sample };
fs.writeFileSync('data/india/ingest-report.json', JSON.stringify(report, null, 1));
console.log(JSON.stringify(report.summary), '\nreport -> data/india/ingest-report.json');

if (slim.length) { const { registerSource, SOURCES } = await import('./lib/sources.mjs'); registerSource(SOURCES.locations); registerSource(SOURCES.wikipedia); }
