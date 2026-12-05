// Data integrity checks: schemas, referential integrity, provenance completeness, frontmatter.
import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import { loadStore } from './lib/store.mjs';
import { Entity, Observation, Indicator, Source, Frontmatter } from '../shared/schema.mjs';

const st = loadStore(); const errors = [];
const check = (schema, rows, label) => rows.forEach((r, i) => { const p = schema.safeParse(r); if (!p.success) errors.push(`${label}[${i}]: ${p.error.issues[0].path.join('.')} ${p.error.issues[0].message}`); });
check(Entity, [...st.states, ...st.districts, ...st.cities], 'entity'); check(Observation, st.observations, 'observation');
check(Indicator, st.indicators, 'indicator'); check(Source, st.sources, 'source');
const ids = [...st.states, ...st.districts, ...st.cities].map((e) => e.id);
ids.filter((x, i) => ids.indexOf(x) !== i).forEach((x) => errors.push('duplicate entity id ' + x));
const src = new Set(st.sources.map((s) => s.id)), ind = new Set(st.indicators.map((i) => i.id));
for (const o of st.observations) { if (!st.entities.has(o.entityId)) errors.push('observation → unknown entity ' + o.entityId); if (!ind.has(o.indicatorId)) errors.push('unknown indicator ' + o.indicatorId); if (!src.has(o.sourceId)) errors.push('unknown source ' + o.sourceId); }
for (const c of st.cities) if (c.stateId && !st.entities.has(c.stateId)) errors.push(`city ${c.id} → unknown state ${c.stateId}`);
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
for (const f of walk('content').filter((f) => /\.mdx?$/.test(f))) { const p = Frontmatter.safeParse(matter(fs.readFileSync(f, 'utf8')).data); if (!p.success) errors.push(`${f}: ${p.error.issues[0].path.join('.')} ${p.error.issues[0].message}`); }
if (errors.length) { console.error(errors.slice(0, 30).join('\n')); console.error(`${errors.length} problem(s)`); process.exit(1); }
console.log(`OK: ${ids.length} entities, ${st.observations.length} observations, ${st.indicators.length} indicators, ${st.sources.length} sources`);
