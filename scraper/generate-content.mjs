// Generates Markdown articles from the JSON layer. Only states what the data supports; everything else is listed as "not yet collected".
// Files whose frontmatter lacks `generated: true` (hand-written) are never overwritten.
import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import { loadStore } from './lib/store.mjs';
import { CATEGORIES } from './lib/categories.mjs';
import { Frontmatter } from '../shared/schema.mjs';
import { today } from './lib/util.mjs';

const st = loadStore();
const fmt = (n) => new Intl.NumberFormat('en-IN').format(n);
let written = 0, kept = 0;
function emit(rel, fm, body) {
  const file = path.join('content', rel);
  if (fs.existsSync(file) && !matter(fs.readFileSync(file, 'utf8')).data.generated) { kept++; return; }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, matter.stringify(body.trim() + '\n', { ...Frontmatter.parse(fm), generated: true }));
  written++;
}
const obsFor = (id) => st.observations.filter((o) => o.entityId === id && o.value != null);
const facts = (id) => obsFor(id).map((o) => { const ind = st.indicators.find((i) => i.id === o.indicatorId); return `- **${ind?.label ?? o.indicatorId}:** ${fmt(o.value)} ${o.unit} (${o.referenceYear}, ${o.scope} scope, confidence ${o.confidence}${o.verification !== 'verified' ? ', ' + o.verification : ''}; [source page](${o.sourceUrl})) [^${o.sourceId}]`; }).join('\n');
const gaps = (id) => { const have = new Set(obsFor(id).map((o) => st.indicators.find((i) => i.id === o.indicatorId)?.category)); return CATEGORIES.filter((c) => !have.has(c.id)).map((c) => `- [${c.name}](/categories/${c.id})`).join('\n'); };
const refs = (id) => [...new Set(obsFor(id).map((o) => o.sourceId))];
const notes = (id) => refs(id).map((r) => { const s = st.sources.find((x) => x.id === r); return s ? `[^${r}]: ${s.publisher}, *${s.title}*. <${s.url}>` : ''; }).join('\n');
const wiki = (id) => { const f = `data/raw/wikipedia/${id}.json`; return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null; };
const overview = (id) => { const w = wiki(id); return w ? `## Overview\n${w.extract}\n\n_Source: [Wikipedia: ${w.title}](${w.url}), text under CC BY-SA 4.0, accessed ${w.accessDate}._ [^wikipedia]\n\n` : ''; };
const popOf = (id) => st.observations.find((o) => o.entityId === id && o.indicatorId === 'population')?.value ?? 0;
const extraRefs = (id) => (wiki(id) ? ['wikipedia'] : []);
const authored = fs.existsSync('data/authored') ? Object.assign({}, ...fs.readdirSync('data/authored').filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync('data/authored/' + f, 'utf8')).notes)) : {};
const notesSection = (id) => { const n = authored[id]; return n ? `## Notes by category\n> **AI-authored draft, not sourced.** Written by Claude from general knowledge, contains no statistics and has not been checked against primary sources (confidence D, unverified). [^claude-authored]\n\n${CATEGORIES.filter((c) => n[c.id]).map((c) => `- **[${c.name}](/categories/${c.id}):** ${n[c.id]}`).join('\n')}\n\n` : ''; };
const slimById = fs.existsSync('data/india/source/kaggle-locations.json') ? new Map(JSON.parse(fs.readFileSync('data/india/source/kaggle-locations.json', 'utf8')).map((r) => [r.id, r])) : new Map();
const wikiSections = (id) => { const r = slimById.get(id); if (!r?.intro) return ''; const l = (r.wikipediaUrl ? `[Wikipedia](${r.wikipediaUrl})` : 'Wikipedia');
  return `## Overview\n${r.intro.split('\n\n')[0]}\n\n_Source: ${l}, CC BY-SA 4.0._ [^kaggle-india-locations]\n\n## Details by category\n_Sentences from the article above, sorted into categories automatically by keyword. Not fact-checked._\n\n${CATEGORIES.map((c) => (r.sections[c.id]?.length ? `### [${c.name}](/categories/${c.id})\n${r.sections[c.id].map((x) => `- ${x}`).join('\n')}\n` : '')).join('\n')}\n`; };
const sampleBanner = (e) => (e.sample ? '> **Development sample record.** This place comes from a labelled sample, not the full dataset.\n\n' : '');

emit('india/index.md', { id: 'IN', title: 'India', entityType: 'country', categories: CATEGORIES.map((c) => c.id), references: [], lastUpdated: today() },
`India is a country in South Asia. Bharat Atlas organises it as **${st.states.length} states and union territories**, their districts and cities, and 12 research categories.

## Explore
${st.states.map((s) => `- [${s.name}](/states/${s.id})`).join('\n')}

## Data coverage
Coverage grows as sources are collected. Missing data is shown as missing, never estimated. See [sources](/sources) and [datasets](/datasets).`);

for (const s of st.states) {
  const allKids = st.cities.filter((c) => c.stateId === s.id).sort((a, b) => popOf(b.id) - popOf(a.id) || a.name.localeCompare(b.name)); const kids = allKids.slice(0, 100);
  emit(`states/${s.id}.md`, { id: s.id, title: s.name, entityType: 'state', state: s.name, categories: [...new Set(obsFor(s.id).map((o) => st.indicators.find((i) => i.id === o.indicatorId)?.category))].filter(Boolean), references: [...refs(s.id), ...extraRefs(s.id)], lastUpdated: today() },
`**${s.name}** is a state or union territory of [India](/india).${s.note ? ' ' + s.note : ''}

${overview(s.id)}## Quick facts
${facts(s.id) || '_No statistics collected yet._'}

${kids.length ? `## Cities in this dataset (${allKids.length}${allKids.length > kids.length ? `, top ${kids.length} by population shown` : ''})\n${kids.map((c) => `- [${c.name}](/cities/${c.id})`).join('\n')}\n` : ''}
## Not yet collected
${gaps(s.id)}

${notes(s.id)}${wiki(s.id) ? '\n[^wikipedia]: Wikipedia contributors, *Wikipedia*, CC BY-SA 4.0. <https://en.wikipedia.org/>' : ''}`);
}
for (const c of st.cities) {
  const s = st.entities.get(c.stateId);
  emit(`cities/${c.id}.md`, { id: c.id, title: c.name, entityType: 'city', state: s?.name ?? null, district: c.districtId ? st.entities.get(c.districtId)?.name ?? null : null, coordinates: c.lat != null ? { lat: c.lat, lng: c.lng } : null, categories: [...new Set(obsFor(c.id).map((o) => st.indicators.find((i) => i.id === o.indicatorId)?.category))].filter(Boolean), references: [...new Set([...refs(c.id), ...extraRefs(c.id), ...(authored[c.id] ? ['claude-authored'] : []), ...(slimById.get(c.id)?.intro ? ['kaggle-india-locations'] : [])])], lastUpdated: today() },
`${sampleBanner(c)}**${c.name}** is a city${s ? ` in [${s.name}](/states/${s.id})` : ''}.${c.lat != null ? ` Location: ${c.lat}°N, ${c.lng}°E.` : ''}

${slimById.get(c.id)?.intro ? wikiSections(c.id) : overview(c.id)}${notesSection(c.id)}## Quick facts
${facts(c.id) || '_No city-level statistics collected yet. City figures are never inferred from state totals._'}

## Not yet collected
${gaps(c.id)}

${notes(c.id)}${slimById.get(c.id)?.intro ? '\n[^kaggle-india-locations]: Wikipedia contributors via the supplied locations dataset, CC BY-SA 4.0.' : ''}${authored[c.id] ? '\n[^claude-authored]: Claude (AI assistant), unsourced general-knowledge notes. See [sources](/sources).' : ''}${wiki(c.id) ? '\n[^wikipedia]: Wikipedia contributors, *Wikipedia*, CC BY-SA 4.0. <https://en.wikipedia.org/>' : ''}`);
}
for (const d of st.districts) {
  const s = st.entities.get(d.stateId);
  emit(`districts/${d.id}.md`, { id: d.id, title: d.name, entityType: 'district', state: s?.name ?? null, categories: [], references: [], lastUpdated: today() },
`${sampleBanner(d)}**${d.name}** is a district${s ? ` of [${s.name}](/states/${s.id})` : ''}.\n\n## Cities\n${st.cities.filter((c) => c.districtId === d.id).map((c) => `- [${c.name}](/cities/${c.id})`).join('\n') || '_None listed._'}`);
}
for (const c of CATEGORIES) {
  const inds = st.indicators.filter((i) => i.category === c.id);
  emit(`categories/${c.id}.md`, { id: `cat-${c.id}`, title: c.name, entityType: 'category', categories: [c.id], references: [], lastUpdated: today() },
`${c.description}\n\n## Indicators\n${inds.map((i) => `- **${i.label}** (${i.unit}, ${i.scope} scope): ${i.description}`).join('\n') || '_No indicators defined for this category yet._'}`);
}
console.log(`content: ${written} written, ${kept} hand-written files kept`);
