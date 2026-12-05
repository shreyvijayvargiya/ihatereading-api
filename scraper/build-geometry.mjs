// Builds web-sized state geometry from the raw GADM-derived file. Downloads it if missing.
import fs from 'node:fs';
import path from 'node:path';
import simplify from '@turf/simplify';
import { slugify } from './lib/util.mjs';

const RAW = 'data/raw/geo/gadm-india-states.geojson';
const URL = 'https://raw.githubusercontent.com/geohacker/india/master/state/india_state.geojson';
const OUT = 'data/india/geo/states.geojson';
// Names in the source predate renaming; ids are stable, names are current.
const RENAME = { Orissa: 'Odisha', Uttaranchal: 'Uttarakhand', 'Andaman and Nicobar': 'Andaman and Nicobar Islands', 'Dadra and Nagar Haveli': 'Dadra and Nagar Haveli' };

if (!fs.existsSync(RAW)) {
  fs.mkdirSync(path.dirname(RAW), { recursive: true });
  const r = await fetch(URL);
  if (!r.ok) throw new Error(`download failed ${r.status}`);
  fs.writeFileSync(RAW, Buffer.from(await r.arrayBuffer()));
}
const src = JSON.parse(fs.readFileSync(RAW, 'utf8'));
const round = (c) => (typeof c[0] === 'number' ? [+c[0].toFixed(3), +c[1].toFixed(3)] : c.map(round));
const features = src.features.map((f) => {
  const name = RENAME[f.properties.NAME_1] ?? f.properties.NAME_1;
  const s = simplify({ type: 'Feature', properties: {}, geometry: f.geometry }, { tolerance: 0.02, highQuality: false, mutate: false });
  return { type: 'Feature', id: 'IN-' + slugify(name), properties: { id: 'IN-' + slugify(name), name, sourceName: f.properties.NAME_1, gadmId: f.properties.ID_1 },
    geometry: { type: s.geometry.type, coordinates: round(s.geometry.coordinates) } };
});
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify({ type: 'FeatureCollection', attribution: 'Boundaries derived from GADM via geohacker/india; simplified. Not an authoritative boundary.', features }));
console.log(`wrote ${OUT}: ${features.length} features, ${(fs.statSync(OUT).size / 1024).toFixed(0)} KB`);
