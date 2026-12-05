// Fetches the lead summary of each state/city's Wikipedia article -> data/raw/wikipedia/<entityId>.json (used as the article "Overview").
// Usage: node scraper/jobs/wikipedia.mjs [--max-minutes=30] [--limit=N]
import fs from 'node:fs';
import { fetchPage, Checkpoint } from '../lib/engine.mjs';
import { registerSource, SOURCES } from '../lib/sources.mjs';
import { loadStore } from '../lib/store.mjs';

const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1] ?? d;
const SUMMARY = 'https://en.wikipedia.org/api/rest_v1/page/summary/';

/** Pure (unit-tested): keep only real articles, never disambiguation pages. */
export function parseSummary(j) {
  if (!j || j.type !== 'standard' || !j.extract) return null;
  return { title: j.title, description: j.description ?? null, extract: j.extract, url: j.content_urls?.desktop?.page ?? null, revision: j.revision ?? null, timestamp: j.timestamp ?? null };
}

if (process.argv[1].endsWith('wikipedia.mjs')) {
  const st = loadStore(); const cp = new Checkpoint('wikipedia'); fs.mkdirSync('data/raw/wikipedia', { recursive: true });
  const deadline = Date.now() + Number(arg('max-minutes', 30)) * 60_000; const limit = Number(arg('limit', Infinity));
  const popOf = (id) => st.observations.find((o) => o.entityId === id && o.indicatorId === 'population')?.value ?? 0;
  const queue = [...st.states, ...st.cities.sort((a, b) => popOf(b.id) - popOf(a.id))];
  let n = 0, got = 0;
  for (const e of queue) {
    if (Date.now() > deadline || n >= limit) break;
    if (cp.done(e.id) || cp.get(e.id)?.status === 'no-data') continue;
    const title = e.original?.wikipediaTitle || e.name.replace(/ /g, '_') + (e.type === 'city' && e.stateId ? '' : '');
    n++;
    try {
      const r = await fetchPage(SUMMARY + encodeURIComponent(title), { api: true, gap: 800 });
      const sum = r.status === 200 ? parseSummary(JSON.parse(r.body)) : null;
      if (sum) { fs.writeFileSync(`data/raw/wikipedia/${e.id}.json`, JSON.stringify({ entityId: e.id, ...sum, accessDate: new Date().toISOString().slice(0, 10) })); cp.set(e.id, { status: 'done' }); got++; }
      else cp.set(e.id, { status: 'no-data', reason: r.status === 404 ? 'no article' : 'not a standard article' });
    } catch (err) { cp.set(e.id, { status: 'failed', error: String(err.message) }); }
  }
  if (got) registerSource(SOURCES.wikipedia);
  const remaining = queue.filter((e) => !cp.done(e.id) && cp.get(e.id)?.status !== 'no-data').length;
  console.log(`wikipedia: fetched ${got} this run; ${cp.summary().done} total; REMAINING=${remaining}`);
}
