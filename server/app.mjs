import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import compression from 'compression';
import { loadStore } from '../scraper/lib/store.mjs';
import { CATEGORIES } from '../scraper/lib/categories.mjs';
import { loadArticles } from './content.mjs';

const norm = (s) => String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const CONF = { A: 3, B: 2, C: 1, D: 0 };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function createApp({ dataRoot = 'data', contentRoot = 'content', distRoot = 'dist', origin = process.env.SITE_ORIGIN ?? 'http://localhost:8787' } = {}) {
  const st = loadStore(dataRoot); const articles = loadArticles(contentRoot);
  const geoStates = JSON.parse(fs.readFileSync(`${dataRoot}/india/geo/states.geojson`, 'utf8'));
  const geoStatesJson = JSON.stringify(geoStates);

  // Best observation per entity+indicator (highest confidence, then latest year); every disagreeing record is still exposed.
  const obsBy = new Map();
  for (const o of st.observations) { const k = o.entityId + '|' + o.indicatorId; (obsBy.get(k) ?? obsBy.set(k, []).get(k)).push(o); }
  const best = (id, ind) => (obsBy.get(id + '|' + ind) ?? []).filter((o) => o.value != null).sort((a, b) => CONF[b.confidence] - CONF[a.confidence] || (b.referenceYear ?? 0) - (a.referenceYear ?? 0))[0] ?? null;
  const obsOf = (id) => st.observations.filter((o) => o.entityId === id);
  const recordCount = new Map(); for (const o of st.observations) recordCount.set(o.sourceId, (recordCount.get(o.sourceId) ?? 0) + 1);
  const slimFile = `${dataRoot}/india/source/kaggle-locations.json`;
  const slim = new Map(fs.existsSync(slimFile) ? JSON.parse(fs.readFileSync(slimFile, 'utf8')).map((r) => [r.id, r]) : []);
  const authored = fs.existsSync(`${dataRoot}/authored`) ? Object.assign({}, ...fs.readdirSync(`${dataRoot}/authored`).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(`${dataRoot}/authored/${f}`, 'utf8')).notes)) : {};
  // Per-category detail for the map side panel: sourced statistics first, then Wikipedia sentences, then the AI-authored draft; each labelled.
  const categoryDetails = (id) => CATEGORIES.map((c) => ({ id: c.id, name: c.name,
    stats: st.indicators.filter((i) => i.category === c.id).map((i) => ({ indicator: i, best: best(id, i.id) })).filter((x) => x.best),
    wikipedia: slim.get(id)?.sections?.[c.id] ?? [], authored: authored[id]?.[c.id] ?? null }));
  const popOf = (id) => best(id, 'population')?.value ?? 0;
  const indicator = (id) => st.indicators.find((i) => i.id === id);

  const searchIndex = [
    ...[...st.entities.values()].map((e) => ({ kind: e.type, id: e.id, label: e.name, terms: [e.name, ...e.aliases].map(norm), context: e.stateId ? st.entities.get(e.stateId)?.name : e.type === 'state' ? 'India' : '', path: `/${e.type === 'city' ? 'cities' : e.type === 'state' ? 'states' : 'districts'}/${e.id}` })),
    ...st.indicators.map((i) => ({ kind: 'statistic', id: i.id, label: i.label, terms: [norm(i.label), norm(i.id)], context: i.unit, path: `/rankings?indicator=${i.id}` })),
    ...CATEGORIES.map((c) => ({ kind: 'category', id: c.id, label: c.name, terms: [norm(c.name), norm(c.id)], context: 'Research category', path: `/categories/${c.id}` })),
  ];
  for (const a of articles.byId.values()) if (!['city', 'state', 'district', 'category'].includes(a.frontmatter.entityType) && a.frontmatter.id !== 'IN') searchIndex.push({ kind: 'article', id: a.frontmatter.id, label: a.frontmatter.title, terms: [norm(a.frontmatter.title)], context: a.frontmatter.entityType, path: `/articles/${a.frontmatter.id}` });

  const app = express();
  app.disable('x-powered-by'); app.use(compression());
  const api = express.Router();
  api.use((_, res, next) => { res.set('Cache-Control', 'public, max-age=60'); next(); });

  api.get('/health', (_, res) => res.json({ ok: true, articles: articles.byId.size, problems: articles.problems }));
  api.get('/meta', (_, res) => res.json({
    cityCoverage: { withPopulation: st.cities.filter((c) => best(c.id, 'population')).length, withAnyIndicator: new Set(st.observations.filter((o) => o.scope === 'city').map((o) => o.entityId)).size, total: st.cities.length },
    counts: { states: st.states.length, districts: st.districts.length, cities: st.cities.length, observations: st.observations.length, articles: articles.byId.size },
    sample: st.cities.some((c) => c.sample), indicators: st.indicators.map((i) => ({ ...i, coverage: st.states.filter((s) => best(s.id, i.id)).length + '/' + st.states.length })), categories: CATEGORIES,
  }));
  api.get('/geo/states.geojson', (_, res) => res.type('application/geo+json').send(geoStatesJson));
  api.get('/geo/cities.geojson', (req, res) => {
    const list = req.query.state ? st.cities.filter((c) => c.stateId === req.query.state) : st.cities; const ind = req.query.indicator;
    res.type('application/geo+json').json({ type: 'FeatureCollection', features: list.filter((c) => c.lat != null).map((c) => ({ type: 'Feature', id: c.id, properties: { id: c.id, name: c.name, stateId: c.stateId, sample: c.sample, population: popOf(c.id) || null, value: ind ? best(c.id, ind)?.value ?? null : undefined }, geometry: { type: 'Point', coordinates: [c.lng, c.lat] } })) });
  });
  api.get('/states', (req, res) => {
    const ind = req.query.indicator;
    res.json(st.states.map((s) => ({ id: s.id, name: s.name, hasGeometry: !!s.geometryId, geometryId: s.geometryId, value: ind ? best(s.id, ind)?.value ?? null : undefined })));
  });
  api.get('/cities', (req, res) => {
    const q = req.query.q ? norm(req.query.q) : null;
    res.json(st.cities.filter((c) => (!req.query.state || c.stateId === req.query.state) && (!q || norm(c.name).includes(q))).slice(0, 500).map((c) => ({ id: c.id, name: c.name, stateId: c.stateId, lat: c.lat, lng: c.lng, sample: c.sample })));
  });
  api.get('/entities/:id', (req, res) => {
    const e = st.entities.get(req.params.id); if (!e) return res.status(404).json({ error: 'not found' });
    const stats = st.indicators.map((i) => ({ indicator: i, best: best(e.id, i.id), records: (obsBy.get(e.id + '|' + i.id) ?? []).length })); 
    res.json({ entity: e, parent: e.stateId ? st.entities.get(e.stateId) : null,
      children: [...st.cities, ...st.districts].filter((c) => c.stateId === e.id || c.districtId === e.id).sort((a, b) => popOf(b.id) - popOf(a.id)).slice(0, 60).map((c) => ({ id: c.id, name: c.name, type: c.type, lat: c.lat, lng: c.lng })),
      statistics: stats, observations: obsOf(e.id), siblings: e.stateId ? st.cities.filter((c) => c.stateId === e.stateId && c.id !== e.id).slice(0, 8).map((c) => ({ id: c.id, name: c.name, type: c.type })) : [],
      childCount: [...st.cities, ...st.districts].filter((c) => c.stateId === e.id || c.districtId === e.id).length, hasArticle: articles.byId.has(e.id), intro: slim.get(e.id)?.intro?.split('\n\n')[0] ?? null, wikipediaUrl: slim.get(e.id)?.wikipediaUrl ?? null, categories: categoryDetails(e.id) });
  });
  api.get('/articles/:id', (req, res) => {
    const a = articles.byId.get(req.params.id); if (!a) return res.status(404).json({ error: 'not found' });
    res.json({ frontmatter: a.frontmatter, html: articles.html(a), sources: a.frontmatter.references.map((r) => st.sources.find((s) => s.id === r)).filter(Boolean) });
  });
  api.get('/indicators/:id', (req, res) => {
    const ind = indicator(req.params.id); if (!ind) return res.status(404).json({ error: 'unknown indicator' });
    const level = req.query.level === 'city' ? 'city' : 'state'; const pool = level === 'city' ? st.cities : st.states;
    const rows = pool.map((s) => ({ s, o: best(s.id, ind.id) })).filter((r) => r.o).sort((a, b) => b.o.value - a.o.value)
      .map((r, i) => ({ rank: i + 1, entityId: r.s.id, name: r.s.name, value: r.o.value, unit: r.o.unit, referenceYear: r.o.referenceYear, confidence: r.o.confidence, verification: r.o.verification, sourceId: r.o.sourceId, sourceUrl: r.o.sourceUrl, publisher: r.o.publisher, conflicting: (obsBy.get(r.s.id + '|' + ind.id) ?? []).length > 1 }));
    const shown = level === 'city' ? rows.slice(0, 200) : rows;
    res.json({ indicator: ind, level, available: rows.length, total: pool.length, missing: level === 'city' ? [] : st.states.filter((s) => !best(s.id, ind.id)).map((s) => s.id), ranking: shown, min: rows.at(-1)?.value ?? null, max: rows[0]?.value ?? null });
  });
  api.get('/compare', (req, res) => {
    const ids = String(req.query.ids ?? '').split(',').filter((i) => st.entities.has(i)).slice(0, 4);
    res.json(ids.map((id) => ({ entity: st.entities.get(id), values: Object.fromEntries(st.indicators.map((i) => [i.id, best(id, i.id)])) })));
  });
  api.get('/search', (req, res) => {
    const q = norm(req.query.q ?? ''); if (q.length < 1) return res.json({ query: q, groups: {} });
    const scored = [];
    for (const it of searchIndex) { let sc = 0; for (const t of it.terms) sc = Math.max(sc, t === q ? 100 : t.startsWith(q) ? 80 : t.split(' ').some((w) => w.startsWith(q)) ? 60 : t.includes(q) ? 40 : 0); if (sc) scored.push({ ...it, terms: undefined, score: sc }); }
    scored.sort((a, b) => b.score - a.score || a.label.localeCompare(b.label));
    const groups = {}; for (const r of scored) { const g = (groups[r.kind] ??= []); if (g.length < 6) g.push(r); }
    res.json({ query: q, groups });
  });
  api.get('/sources', (_, res) => res.json(st.sources.map((s) => ({ ...s, records: recordCount.get(s.id) ?? 0 }))));
  api.get('/datasets', (_, res) => res.json(st.indicators.map((i) => ({ ...i, records: st.observations.filter((o) => o.indicatorId === i.id).length, sources: [...new Set(st.observations.filter((o) => o.indicatorId === i.id).map((o) => o.sourceId))] }))));
  api.use((_, res) => res.status(404).json({ error: 'not found' }));
  app.use('/api', api);

  // ---- Frontend + SEO. Entity routes are server-rendered: <title>, meta, JSON-LD and the article body are in the HTML before JS runs.
  const indexFile = path.join(distRoot, 'index.html');
  const entityRoute = /^\/(states|districts|cities|categories)\/([^/]+)$/;
  app.use(express.static(distRoot, { index: false, maxAge: '1h' }));
  app.get('/sitemap.xml', (_, res) => res.type('application/xml').send(`<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['/', '/explore', '/india', '/states', '/rankings', '/compare', '/datasets', '/sources', ...[...articles.byId.values()].map((a) => pathFor(a.frontmatter))].map((p) => `<url><loc>${origin}${p}</loc></url>`).join('')}</urlset>`));
  app.get('/robots.txt', (_, res) => res.type('text/plain').send(`User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`));
  function pathFor(fm) { return fm.id === 'IN' ? '/india' : fm.entityType === 'category' ? `/categories/${fm.id.replace(/^cat-/, '')}` : `/${fm.entityType === 'city' ? 'cities' : fm.entityType === 'state' ? 'states' : 'districts'}/${fm.id}`; }
  app.get(/.*/, (req, res) => {
    if (!fs.existsSync(indexFile)) return res.status(503).type('text/plain').send('Frontend not built. Run `npm run build`.');
    let html = fs.readFileSync(indexFile, 'utf8'); let article = null;
    const m = entityRoute.exec(req.path);
    if (req.path === '/india') article = articles.byId.get('IN');
    else if (m) article = articles.byId.get(m[1] === 'categories' ? 'cat-' + m[2] : m[2]);
    if (article) {
      const fm = article.frontmatter; const desc = article.markdown.replace(/[#>*_\[\]`]|\(\/[^)]*\)/g, '').replace(/\s+/g, ' ').trim().slice(0, 155);
      const ld = { '@context': 'https://schema.org', '@type': fm.entityType === 'city' || fm.entityType === 'state' || fm.entityType === 'district' ? 'Place' : 'Article', name: fm.title, dateModified: fm.lastUpdated, ...(fm.coordinates ? { geo: { '@type': 'GeoCoordinates', latitude: fm.coordinates.lat, longitude: fm.coordinates.lng } } : {}) };
      html = html.replace(/<title>.*?<\/title>/, `<title>${esc(fm.title)} · Bharat Atlas</title>`)
        .replace('</head>', `<meta name="description" content="${esc(desc)}"><link rel="canonical" href="${origin}${req.path}"><meta property="og:title" content="${esc(fm.title)}"><meta property="og:description" content="${esc(desc)}"><script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script></head>`)
        .replace('<div id="root"></div>', `<div id="root"><main class="ssr"><h1>${esc(fm.title)}</h1>${articles.html(article)}</main></div>`);
    }
    res.status(article || !(m) ? 200 : 404).type('html').send(html);
  });
  return app;
}
