// Shared loader for the JSON layer (used by the scraper tools and the API server).
import fs from 'node:fs';
import path from 'node:path';
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const walk = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])) : []);

export function loadStore(root = 'data') {
  const states = read(`${root}/india/states/states.json`);
  const districts = fs.existsSync(`${root}/india/districts/districts.json`) ? read(`${root}/india/districts/districts.json`) : [];
  const cities = walk(`${root}/india/cities`).filter((f) => f.endsWith('.json')).flatMap(read);
  const readLines = (f) => fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const seen = new Set();
  const observations = walk(`${root}/indicators`).filter((f) => /\.jsonl?$/.test(f) && !f.endsWith('registry.json')).flatMap((f) => (f.endsWith('.jsonl') ? readLines(f) : read(f)))
    .filter((o) => { const k = [o.entityId, o.indicatorId, o.sourceId, o.referenceYear, o.value].join('|'); return seen.has(k) ? false : (seen.add(k), true); }); // identical re-scrapes collapse; conflicting values stay
  const indicators = read(`${root}/indicators/registry.json`);
  const sources = read(`${root}/sources/sources.json`);
  const entities = new Map([...states, ...districts, ...cities].map((e) => [e.id, e]));
  return { states, districts, cities, observations, indicators, sources, entities };
}
