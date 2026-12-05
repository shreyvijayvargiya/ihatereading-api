// Inspect the raw location dataset, report its real schema, and normalise it WITHOUT mutating the original.
// Usage: node scraper/ingest-geo.mjs [dir]   (default data/raw/kaggle, falls back to the labelled dev sample)
import fs from 'node:fs';
import path from 'node:path';
import { readTable } from './lib/csv.mjs';
import { slugify } from './lib/util.mjs';

const dir = process.argv[2] ?? 'data/raw/kaggle';
const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.csv')) : [];
const sample = files.length === 0;
const useDir = sample ? 'data/raw/sample' : dir;
const useFiles = sample ? ['sample-cities.csv'] : files;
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
// De-duplicate on id; keep first, record collisions.
const seen = new Map(); const out = [];
for (const c of cities) { if (seen.has(c.id)) { report.rejected.push({ name: c.name, reason: `duplicate id ${c.id} (originalId ${c.originalId} vs ${seen.get(c.id)})` }); continue; } seen.set(c.id, c.originalId); out.push(c); }

// Districts are derived only when the dataset names them (no invented geometry).
const districts = new Map();
for (const c of out) if (c.districtId && !districts.has(c.districtId)) districts.set(c.districtId, { id: c.districtId, type: 'district', name: c.original[report.files[useFiles[0]].detected.district], aliases: [], stateId: c.stateId, districtId: null, lat: null, lng: null, originalId: null, original: {}, sample });

fs.mkdirSync('data/india/districts', { recursive: true });
fs.rmSync('data/india/cities', { recursive: true, force: true }); fs.mkdirSync('data/india/cities', { recursive: true });
const byState = Object.groupBy(out, (c) => c.stateId ?? 'unassigned');
for (const [sid, list] of Object.entries(byState)) fs.writeFileSync(`data/india/cities/${sid}.json`, JSON.stringify(list, null, 1)); // split by region for lazy loading
fs.writeFileSync('data/india/districts/districts.json', JSON.stringify([...districts.values()], null, 1));
report.summary = { cities: out.length, districts: districts.size, withCoordinates: out.filter((c) => c.lat != null).length, unassignedState: (byState.unassigned ?? []).length, sample };
fs.writeFileSync('data/india/ingest-report.json', JSON.stringify(report, null, 1));
console.log(JSON.stringify(report.summary), '\nreport -> data/india/ingest-report.json');
