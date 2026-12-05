// Discovers Indian cities/towns (+ coordinates, state, population, Wikipedia title) from Wikidata, one SPARQL query per state/UT.
// Resumable: finished states are checkpointed and cached in data/raw/wikidata/. Usage: node scraper/jobs/discover-wikidata.mjs [--refresh]
import fs from 'node:fs';
import { fetchPage, Checkpoint } from '../lib/engine.mjs';
import { registerSource, SOURCES } from '../lib/sources.mjs';
import { slugify } from '../lib/util.mjs';

const ENDPOINT = 'https://query.wikidata.org/sparql?format=json&query=';
const STATE_Q = `SELECT ?s ?sLabel WHERE { VALUES ?t { wd:Q12443800 wd:Q467745 } ?s wdt:P31 ?t . SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } }`;
const citiesQ = (qid) => `SELECT ?c ?cLabel ?coord ?pop ?pd ?article WHERE {
  ?c wdt:P131+ wd:${qid} ; wdt:P31 ?t ; wdt:P625 ?coord . VALUES ?t { wd:Q515 wd:Q1549591 wd:Q3957 wd:Q1637706 }
  OPTIONAL { ?c p:P1082 ?ps . ?ps ps:P1082 ?pop . OPTIONAL { ?ps pq:P585 ?pd } }
  OPTIONAL { ?article schema:about ?c ; schema:isPartOf <https://en.wikipedia.org/> }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } }`;
const q = (sparql) => fetchPage(ENDPOINT + encodeURIComponent(sparql), { api: true, gap: 1500, retries: 4 }).then((r) => { if (r.status !== 200) throw new Error('WDQS HTTP ' + r.status); return JSON.parse(r.body); });
const qid = (uri) => uri.split('/').pop();

/** Pure parser (unit-tested): SPARQL bindings -> one record per city, latest population wins. */
export function parseCities(json, stateName) {
  const byId = new Map();
  for (const b of json.results.bindings) {
    const id = qid(b.c.value); const m = /Point\(([-\d.]+) ([-\d.]+)\)/.exec(b.coord?.value ?? '');
    if (!m || /^Q\d+$/.test(b.cLabel?.value ?? 'Q')) continue; // no coordinates or no English label
    const rec = byId.get(id) ?? { qid: id, name: b.cLabel.value, lng: +m[1], lat: +m[2], stateName, population: null, populationDate: null, wikipediaTitle: b.article ? decodeURIComponent(b.article.value.split('/wiki/')[1] ?? '') : null };
    if (b.pop) { const d = b.pd?.value?.slice(0, 10) ?? ''; if (rec.population == null || d > (rec.populationDate ?? '')) { rec.population = Number(b.pop.value); rec.populationDate = d || null; } }
    byId.set(id, rec);
  }
  return [...byId.values()];
}

if (process.argv[1].endsWith('discover-wikidata.mjs')) {
  const cp = new Checkpoint('wikidata'); fs.mkdirSync('data/raw/wikidata', { recursive: true });
  const refresh = process.argv.includes('--refresh'); let total = 0, failed = 0;
  const states = (await q(STATE_Q)).results.bindings.map((b) => ({ qid: qid(b.s.value), name: b.sLabel.value }));
  console.log(`wikidata: ${states.length} states/UTs`);
  for (const s of states) {
    const unit = `state:${s.qid}`; const file = `data/raw/wikidata/${slugify(s.name)}.json`;
    if (cp.done(unit) && !refresh) continue;
    try { const rows = parseCities(await q(citiesQ(s.qid)), s.name); fs.writeFileSync(file, JSON.stringify(rows)); cp.set(unit, { status: 'done', count: rows.length }); total += rows.length; console.log(`  ${s.name}: ${rows.length} places`); }
    catch (e) { failed++; cp.set(unit, { status: 'failed', error: String(e.message) }); console.warn(`  ${s.name}: FAILED ${e.message}`); }
  }
  if (total) registerSource(SOURCES.wikidata);
  console.log(`REMAINING=${failed}`);
}
