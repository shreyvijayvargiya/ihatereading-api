// Slims the user-supplied locations CSV (Kaggle-style export with embeddings, images and Wikipedia text) into
// data/india/source/kaggle-locations.json: name, state, coordinates, links, and Wikipedia text sorted into the 12 research categories.
// Usage: node scraper/ingest-locations.mjs [path/to.csv]   (default: first CSV in data/raw/kaggle)
import fs from 'node:fs';
import path from 'node:path';
import { readTable } from './lib/csv.mjs';
import { slugify } from './lib/util.mjs';

const dir = 'data/raw/kaggle';
const file = process.argv[2] ?? (fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.csv')).map((f) => path.join(dir, f))[0] : null);
if (!file) { console.error('no CSV given and none in data/raw/kaggle'); process.exit(1); }
const states = JSON.parse(fs.readFileSync('data/india/states/states.json', 'utf8'));
const norm = (s) => slugify(s).replace(/-/g, '');
const lookup = new Map(); for (const s of states) for (const n of [s.name, ...s.aliases]) lookup.set(norm(n), s);

const KW = {
  healthcare: /hospital|health|medical|clinic|dispensar|doctor/i,
  education: /school|college|universit|institut|educat|academy|campus/i,
  transport: /railway|station|airport|\bbus\b|highway|\bNH ?\d|national highway|\bport\b|metro|transport|train|bridge|roadway|airstrip/i,
  agriculture: /agricultur|\bcrops?\b|\bfarm|irrigat|cultivat|\bsoil|forest|mineral|\bmines?\b|\bmining|wheat|paddy|sugarcane|cotton|horticultur|fisher/i,
  energy: /electric|\bpower (plant|station|supply)|\benergy|solar|thermal|\bdam\b|hydro|\bgrid\b|wind farm/i,
  industry: /industr|factory|factories|manufactur|\bmills?\b|\bSEZ\b|textile|cluster|refiner|enterprise/i,
  economy: /econom|trade|income|market|business|employment|commerce|livelihood|\bGDP\b|revenue|export/i,
  government: /municipal|council|panchayat|\bMLA\b|constituen|administrat|collector|police|\bcourt\b|\bwards?\b|governed|corporation|tehsil|taluk|headquarter/i,
  population: /population|census|literacy|sex ratio|religio|demograph|density|inhabitants|spoken|language/i,
  history: /histor|ruled|dynast|empire|kingdom|century|founded|british|mughal|battle|\bfort\b|independence|ancient|medieval|colonial/i,
  culture: /festival|cultur|temple|cuisine|touris|\bdance|music|mosque|church|\bfairs?\b|attraction|pilgrim|\bshrine|gurudwara|heritage/i,
  geography: /located|situated|elevation|\briver|district|climate|temperature|rainfall|\bhills?\b|terrain|\bkm\b|\bsq\b|altitude|latitude|monsoon/i,
};
const ORDER = ['healthcare', 'education', 'transport', 'agriculture', 'energy', 'industry', 'history', 'culture', 'population', 'government', 'economy', 'geography'];
const clean = (t) => t.replace(/\.mw-parser-output[^{]*\{[^}]*\}/g, '').replace(/\[(\d+|citation needed|[a-z])\]/gi, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
const sentences = (t) => t.replace(/\[[^\]]*needed\]/gi, '').replace(/\n+/g, ' ').match(/[^.!?]+[.!?]+(?=\s|$)/g)?.map((s) => s.trim()).filter((s) => s.length > 40 && s.length < 420 && /^[A-Z0-9"“]/.test(s)) ?? [];
const censusPop = (t) => { const m = /(2011|2001)[^.]{0,80}?population (?:of|was) ([\d,]{4,12})\b/i.exec(t); return m ? { year: +m[1], value: +m[2].replace(/,/g, '') } : null; };

const { rows } = readTable(fs.readFileSync(file, 'utf8')); const out = []; const rejected = []; const seen = new Set();
for (const r of rows) {
  let stName = String(r.state ?? '').replace(/\d+/g, '').trim();
  if (!stName) stName = /maps\/place\/[^,/]+,\+([^/@]+)/.exec(r.google_maps_url ?? '')?.[1]?.replace(/\+/g, ' ') ?? '';
  const st = lookup.get(norm(stName)); const lat = parseFloat(r.latitude), lng = parseFloat(r.longitude);
  if (!st) { rejected.push({ name: r.name, reason: 'state not resolvable' }); continue; }
  if (!(lat >= 6 && lat <= 37.5 && lng >= 68 && lng <= 98)) { rejected.push({ name: r.name, reason: 'coordinates outside India' }); continue; }
  const id = `city-${slugify(r.name)}-${st.id.slice(3)}`; if (seen.has(id)) { rejected.push({ name: r.name, reason: 'duplicate id ' + id }); continue; } seen.add(id);
  const text = clean(r.wikipedia_content ?? ''); const sections = {}; let intro = null, pop = null;
  if (text.length > 40) {
    pop = censusPop(text); intro = text.split(/\n\n/).slice(0, 2).join('\n\n').slice(0, 1000);
    for (const s of sentences(text)) { const c = ORDER.find((k) => KW[k].test(s)); if (c && (sections[c] ??= []).length < 4) sections[c].push(s); }
  }
  out.push({ id, csvId: r.id, name: r.name.trim(), stateId: st.id, lat: +lat.toFixed(5), lng: +lng.toFixed(5), mapsUrl: (r.google_maps_url ?? '').split('?')[0] || null, wikipediaUrl: r.wikipedia_url || null, population: pop, intro, sections });
}
fs.mkdirSync('data/india/source', { recursive: true });
fs.writeFileSync('data/india/source/kaggle-locations.json', JSON.stringify(out));
fs.writeFileSync('data/india/source/kaggle-locations-report.json', JSON.stringify({ file: path.basename(file), rows: rows.length, kept: out.length, withWikipedia: out.filter((o) => o.intro).length, rejected }, null, 1));
console.log(`locations: ${out.length}/${rows.length} kept, ${out.filter((o) => o.intro).length} with Wikipedia text, ${rejected.length} rejected`);
