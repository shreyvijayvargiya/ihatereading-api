// Orchestrator: runs the whole collection pipeline, optionally in a loop for hours. Each phase is a child process, so a crash
// in one never stops the rest; every job is checkpointed and resumable (.cache/jobs).
// Usage: node scraper/collect.mjs [--loop] [--interval=20] [--hours=8] [--phases=wikidata,ingest,wikipedia,research,content,validate] [--status]
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { Checkpoint } from './lib/engine.mjs';

const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1] ?? d;
const has = (n) => process.argv.includes(`--${n}`);
const PHASES = {
  wikidata: ['scraper/jobs/discover-wikidata.mjs'],
  ingest: ['scraper/ingest-geo.mjs'],
  wikipedia: ['scraper/jobs/wikipedia.mjs', '--max-minutes=__M__'],
  research: ['scraper/research.mjs', '--max-minutes=__M__'],
  content: ['scraper/generate-content.mjs'],
  validate: ['scraper/validate.mjs'],
};

function status() {
  for (const name of ['wikidata', 'wikipedia', 'research']) {
    const f = `.cache/jobs/${name}.json`;
    console.log(name.padEnd(10), fs.existsSync(f) ? JSON.stringify(new Checkpoint(name).summary()) : 'not started');
  }
  const cities = fs.existsSync('data/india/cities') ? fs.readdirSync('data/india/cities').flatMap((f) => JSON.parse(fs.readFileSync(`data/india/cities/${f}`, 'utf8'))) : [];
  console.log('cities in dataset:', cities.length, '| sample:', cities.filter((c) => c.sample).length);
  const src = JSON.parse(fs.readFileSync('data/sources/sources.json', 'utf8'));
  console.log('sources registered:', src.length);
}
if (has('status')) { status(); process.exit(0); }

const phases = arg('phases', 'wikidata,ingest,wikipedia,research,content,validate').split(',');
const loop = has('loop'); const intervalMin = Number(arg('interval', 20)); const deadline = Date.now() + Number(arg('hours', 1)) * 3600_000;
const phaseMinutes = Math.max(1, Math.min(intervalMin, 30));
fs.mkdirSync('.cache/logs', { recursive: true });
const log = `.cache/logs/collect-${new Date().toISOString().slice(0, 10)}.log`;
const say = (m) => { const l = `[${new Date().toISOString()}] ${m}`; console.log(l); fs.appendFileSync(log, l + '\n'); };

let round = 0;
do {
  round++; say(`round ${round} start (phases: ${phases.join(', ')})`);
  let remaining = 0;
  for (const p of phases) {
    const [script, ...rest] = PHASES[p] ?? []; if (!script) { say(`unknown phase ${p}`); continue; }
    const r = spawnSync(process.execPath, [script, ...rest.map((a) => a.replace('__M__', phaseMinutes))], { encoding: 'utf8', timeout: (phaseMinutes + 5) * 60_000 });
    const out = `${r.stdout ?? ''}${r.stderr ?? ''}`.trim(); fs.appendFileSync(log, out + '\n');
    const m = out.match(/REMAINING=(\d+)/); if (m) remaining += +m[1];
    say(`${p}: ${r.status === 0 ? 'ok' : 'exit ' + r.status}${m ? ` remaining=${m[1]}` : ''} ${out.split('\n').pop()?.slice(0, 160) ?? ''}`);
  }
  if (!loop) break;
  if (remaining === 0 && round > 1) { say('nothing remaining — complete'); break; }
  if (Date.now() + intervalMin * 60_000 > deadline) { say('time budget reached'); break; }
  say(`sleeping ${intervalMin} min`); await new Promise((r) => setTimeout(r, intervalMin * 60_000));
} while (Date.now() < deadline);
say('collect finished');
