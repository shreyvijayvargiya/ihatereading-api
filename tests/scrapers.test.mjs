import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCities } from '../scraper/jobs/discover-wikidata.mjs';
import { parseSummary } from '../scraper/jobs/wikipedia.mjs';
import { buildQuery, parseCounts, QUERIES } from '../scraper/extractors/osm.mjs';

const b = (id, label, coord, pop, pd, art) => ({ c: { value: 'http://www.wikidata.org/entity/' + id }, cLabel: { value: label }, coord: { value: coord }, ...(pop ? { pop: { value: pop } } : {}), ...(pd ? { pd: { value: pd } } : {}), ...(art ? { article: { value: art } } : {}) });

test('parseCities keeps latest population, skips unlabeled and coordinate-less rows', () => {
  const r = parseCities({ results: { bindings: [
    b('Q1', 'Kochi', 'Point(76.26 9.93)', '600000', '2001-01-01T00:00:00Z', 'https://en.wikipedia.org/wiki/Kochi'),
    b('Q1', 'Kochi', 'Point(76.26 9.93)', '677381', '2011-01-01T00:00:00Z'),
    b('Q2', 'Q2', 'Point(1 2)'), { c: { value: 'x/Q3' }, cLabel: { value: 'Nowhere' } },
  ] } }, 'Kerala');
  assert.equal(r.length, 1); assert.equal(r[0].population, 677381); assert.equal(r[0].populationDate, '2011-01-01'); assert.equal(r[0].wikipediaTitle, 'Kochi'); assert.equal(r[0].lat, 9.93);
});
test('parseSummary rejects disambiguation and empty pages', () => {
  assert.equal(parseSummary({ type: 'disambiguation', extract: 'x' }), null);
  assert.equal(parseSummary({ type: 'standard', title: 'T' }), null);
  assert.equal(parseSummary({ type: 'standard', title: 'T', extract: 'e', content_urls: { desktop: { page: 'u' } } }).url, 'u');
});
test('overpass query and count parsing', () => {
  assert.equal((buildQuery(10, 20).match(/out count/g) ?? []).length, QUERIES.length);
  const ok = { elements: QUERIES.map((_, i) => ({ type: 'count', tags: { total: String(i) } })) };
  assert.equal(parseCounts(ok).hospitals, 0); assert.equal(parseCounts(ok).tourism, QUERIES.length - 1);
  assert.throws(() => parseCounts({ elements: [] })); assert.throws(() => parseCounts({ remark: 'runtime error: timed out', elements: [] }));
});
