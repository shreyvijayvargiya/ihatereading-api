// Resumable research runner: every (entity x category) is a checkpointed unit; failures never invalidate finished work.
// Usage: node scraper/research.mjs [--category=healthcare] [--retry-failed] [--max-minutes=60]
import fs from 'node:fs';
import { CATEGORIES } from './lib/categories.mjs';
import { Checkpoint } from './lib/engine.mjs';
import { registerSource, SOURCES } from './lib/sources.mjs';
import { loadStore } from './lib/store.mjs';
import { Observation } from '../shared/schema.mjs';
import { extractors } from './extractors/index.mjs';

const arg = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1];
const only = arg('category'); const retryFailed = process.argv.includes('--retry-failed');
const deadline = Date.now() + Number(arg('max-minutes') ?? 60) * 60_000;
const st = loadStore();
const popOf = (id) => st.observations.find((o) => o.entityId === id && o.indicatorId === 'population')?.value ?? 0;
const entities = [...st.states, ...st.cities.sort((a, b) => popOf(b.id) - popOf(a.id))]; // biggest cities first
const cp = new Checkpoint('research');
fs.mkdirSync('data/indicators/_collected', { recursive: true });
let added = 0, stopped = false;

outer: for (const e of entities) {           // entity-major so one city's request serves all its categories
  for (const cat of CATEGORIES.filter((c) => !only || c.id === only)) {
    if (Date.now() > deadline) { stopped = true; break outer; }
    const unit = `${cat.id}:${e.id}`; const prev = cp.get(unit); const fns = extractors[cat.id] ?? [];
    if (prev?.status === 'done' || (prev?.status === 'no-data' && prev.reason !== 'no extractor registered')) continue;
    if (prev?.status === 'failed' && !retryFailed && prev.tries >= 3) continue;
    if (!fns.length) { cp.set(unit, { status: 'no-data', reason: 'no extractor registered' }); continue; }
    try {
      const found = []; for (const fn of fns) found.push(...(await fn(e)));
      const valid = found.map((o) => Observation.parse(o));
      if (valid.length) { fs.appendFileSync(`data/indicators/_collected/${cat.id}.jsonl`, valid.map((o) => JSON.stringify(o)).join('\n') + '\n'); added += valid.length; }
      cp.set(unit, { status: valid.length ? 'done' : 'no-data', reason: valid.length ? undefined : 'extractor not applicable to this entity', count: valid.length });
    } catch (err) { cp.set(unit, { status: 'failed', error: String(err.message ?? err), tries: (prev?.tries ?? 0) + 1 }); console.warn(`  ${unit}: ${String(err.message).slice(0, 100)}`); }
  }
}
if (added) registerSource(SOURCES.osm);
const remaining = entities.reduce((n, e) => n + CATEGORIES.filter((c) => (!only || c.id === only) && (extractors[c.id] ?? []).length && !['done'].includes(cp.get(`${c.id}:${e.id}`)?.status) && !(cp.get(`${c.id}:${e.id}`)?.status === 'no-data' && cp.get(`${c.id}:${e.id}`).reason !== 'no extractor registered') && !(cp.get(`${c.id}:${e.id}`)?.status === 'failed' && cp.get(`${c.id}:${e.id}`).tries >= 3 && !retryFailed)).length, 0);
console.log(`research: +${added} observations this run${stopped ? ' (time budget reached)' : ''}`, cp.summary(), `REMAINING=${remaining}`);
