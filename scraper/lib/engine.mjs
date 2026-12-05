// Reusable scraping primitives: polite fetch (robots.txt, rate limit, retry/backoff), on-disk cache, and resumable job checkpoints.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { sleep } from './util.mjs';

const CACHE = '.cache/pages';
const UA = 'BharatAtlasBot/0.1 (+research; respects robots.txt)';
const lastHit = new Map(); const robotsCache = new Map();
const MIN_GAP_MS = 2000;

const key = (url) => crypto.createHash('sha1').update(url).digest('hex');

async function robotsAllows(url) {
  const u = new URL(url);
  if (!robotsCache.has(u.origin)) {
    let rules = [];
    try {
      const r = await fetch(u.origin + '/robots.txt', { headers: { 'user-agent': UA } });
      if (r.ok) {
        let applies = false;
        for (const line of (await r.text()).split(/\r?\n/)) {
          const [k, ...v] = line.split(':'); const val = v.join(':').trim();
          if (/^user-agent$/i.test(k)) applies = val === '*' || /bharatatlas/i.test(val);
          else if (applies && /^disallow$/i.test(k) && val) rules.push(val);
        }
      }
    } catch { /* unreachable robots.txt => treat as no rules, fetch will fail on its own if host is down */ }
    robotsCache.set(u.origin, rules);
  }
  return !robotsCache.get(u.origin).some((p) => u.pathname.startsWith(p));
}

/** Fetch with cache. Returns {url,status,body,cached,fetchedAt}. Never re-fetches a cached 2xx page. */
export async function fetchPage(url, { retries = 3, refresh = false, gap = MIN_GAP_MS, api = false } = {}) {
  fs.mkdirSync(CACHE, { recursive: true });
  const f = path.join(CACHE, key(url) + '.json');
  if (!refresh && fs.existsSync(f)) return { ...JSON.parse(fs.readFileSync(f, 'utf8')), cached: true };
  // api:true = documented public API (Wikidata/Wikipedia/Overpass): governed by its usage policy (UA + rate limit), not crawler robots.txt
  if (!api && !(await robotsAllows(url))) throw Object.assign(new Error('blocked by robots.txt'), { code: 'ROBOTS' });
  let err;
  for (let a = 0; a <= retries; a++) {
    const host = new URL(url).host; const wait = (lastHit.get(host) ?? 0) + gap - Date.now();
    if (wait > 0) await sleep(wait);
    lastHit.set(host, Date.now());
    try {
      const r = await fetch(url, { headers: { 'user-agent': UA, accept: 'application/sparql-results+json,application/json,text/html,*/*' }, signal: AbortSignal.timeout(20000) });
      if (r.status === 429 || r.status >= 500) throw new Error('HTTP ' + r.status);
      const rec = { url, status: r.status, body: await r.text(), fetchedAt: new Date().toISOString() };
      if (r.ok) fs.writeFileSync(f, JSON.stringify(rec));
      return { ...rec, cached: false };
    } catch (e) { err = e; await sleep(1000 * 2 ** a); }
  }
  throw err;
}

/** Tiny HTML helpers (no dependency). Real extractors for a given source should live in scraper/extractors/<source>.mjs. */
export const htmlTitle = (html) => html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1].replace(/\s+/g, ' ').trim() ?? null;
export const htmlTables = (html) => [...html.matchAll(/<table[\s\S]*?<\/table>/gi)].map((m) => [...m[0].matchAll(/<tr[\s\S]*?<\/tr>/gi)].map((r) => [...r[0].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((c) => c[1].replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim())));

/** Resumable job state: one record per (entity, category). Failed units don't invalidate completed ones. */
export class Checkpoint {
  constructor(name) { this.file = `.cache/jobs/${name}.json`; fs.mkdirSync(path.dirname(this.file), { recursive: true }); this.s = fs.existsSync(this.file) ? JSON.parse(fs.readFileSync(this.file, 'utf8')) : { units: {} }; }
  get(id) { return this.s.units[id]; }
  done(id) { return this.s.units[id]?.status === 'done'; }
  set(id, rec) { this.s.units[id] = { ...rec, at: new Date().toISOString() }; fs.writeFileSync(this.file, JSON.stringify(this.s, null, 1)); }
  summary() { const v = Object.values(this.s.units); return { done: v.filter((u) => u.status === 'done').length, failed: v.filter((u) => u.status === 'failed').length, noData: v.filter((u) => u.status === 'no-data').length }; }
}
