// Resumable research runner: every (entity x category) is a checkpointed unit.
// Extractors are registered per category in scraper/extractors/index.mjs. A unit with no extractor/result is recorded as
// "no-data" (explicitly missing) - nothing is guessed. Usage: node scraper/research.mjs [--category=healthcare] [--retry-failed]
import fs from 'node:fs';
import { CATEGORIES } from './lib/categories.mjs';
import { Checkpoint } from './lib/engine.mjs';
import { Observation } from '../shared/schema.mjs';
import { extractors } from './extractors/index.mjs';

const arg = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1];
const only = arg('category'); const retryFailed = process.argv.includes('--retry-failed');
const states = JSON.parse(fs.readFileSync('data/india/states/states.json', 'utf8'));
const cities = fs.readdirSync('data/india/cities').flatMap((f) => JSON.parse(fs.readFileSync(`data/india/cities/${f}`, 'utf8')));
const entities = [...states, ...cities];
const cp = new Checkpoint('research');
fs.mkdirSync('data/indicators/_collected', { recursive: true });

for (const cat of CATEGORIES.filter((c) => !only || c.id === only)) {
  const fns = extractors[cat.id] ?? [];
  for (const e of entities) {
    const unit = `${cat.id}:${e.id}`;
    if (cp.done(unit) || cp.get(unit)?.status === 'no-data' || (cp.get(unit)?.status === 'failed' && !retryFailed)) continue;
    if (!fns.length) { cp.set(unit, { status: 'no-data', reason: 'no extractor registered' }); continue; }
    try {
      const found = [];
      for (const fn of fns) found.push(...(await fn(e)));
      const valid = found.map((o) => Observation.parse(o));
      if (valid.length) fs.appendFileSync(`data/indicators/_collected/${cat.id}.jsonl`, valid.map((o) => JSON.stringify(o)).join('\n') + '\n');
      cp.set(unit, { status: valid.length ? 'done' : 'no-data', count: valid.length });
    } catch (err) { cp.set(unit, { status: 'failed', error: String(err.message ?? err) }); }
  }
}
console.log('research checkpoint', cp.summary());
