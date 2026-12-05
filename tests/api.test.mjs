import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server/app.mjs';

const srv = createApp().listen(0); const base = `http://127.0.0.1:${srv.address().port}`;
const j = async (p) => (await fetch(base + p)).json();
test.after(() => srv.close());

test('states geojson has real polygons', async () => { const g = await j('/api/geo/states.geojson'); assert.equal(g.type, 'FeatureCollection'); assert.ok(g.features.every((f) => /Polygon/.test(f.geometry.type))); });
test('population ranking is sorted and reports missing states', async () => { const r = await j('/api/indicators/population'); assert.ok(r.ranking[0].value >= r.ranking[1].value); assert.ok(r.missing.includes('IN-telangana')); assert.equal(r.ranking[0].name, 'Uttar Pradesh'); });
test('unfilled indicators are empty, not invented', async () => { const r = await j('/api/indicators/agriculture'); assert.equal(r.available, 0); const g = await j('/api/indicators/gdp'); assert.ok(g.available > 0 && g.ranking.every((x) => x.sourceId && x.confidence)); const c = await j('/api/indicators/gdp-city-usd?level=city'); assert.ok(c.ranking.length <= 2); });
test('search handles aliases and groups', async () => { const r = await j('/api/search?q=orissa'); assert.equal(r.groups.state[0].id, 'IN-odisha'); const c = await j('/api/search?q=mumb'); assert.ok(c.groups.city?.length); });
test('entity + article endpoints', async () => { const e = await j('/api/entities/IN-maharashtra'); assert.ok(e.children.length >= 2); const a = await j('/api/articles/IN-maharashtra'); assert.match(a.html, /Maharashtra/); });
test('unknown routes 404 as JSON', async () => { assert.equal((await fetch(base + '/api/nope')).status, 404); });
