// OpenStreetMap (Overpass) counts around a city centre -> proxy indicators (confidence C). One request per city, cached by URL.
import { fetchPage } from '../lib/engine.mjs';
import { SOURCES } from '../lib/sources.mjs';
import { today } from '../lib/util.mjs';

const RADIUS = 15000;
// order matters: the response returns one count element per statement, in this order
export const QUERIES = [
  ['hospitals', 'nwr[amenity=hospital]'], ['education', 'nwr[amenity~"^(university|college|school)$"]'],
  ['stations', 'nwr[railway=station]'], ['aerodromes', 'nwr[aeroway=aerodrome]'], ['power', 'nwr[power=plant]'],
  ['industrial', 'nwr[landuse=industrial]'], ['heritage', 'nwr[historic]'], ['tourism', 'nwr[tourism~"^(attraction|museum)$"]'],
];
export const buildQuery = (lat, lng) => `[out:json][timeout:90];` + QUERIES.map(([, f]) => `${f}(around:${RADIUS},${lat},${lng});out count;`).join('');
/** Pure (unit-tested). Throws if Overpass answered with a timeout remark or a short response, so the unit is retried, not recorded as 0. */
export function parseCounts(json) {
  if (json.remark && /timed out|out of memory|error/i.test(json.remark)) throw new Error('overpass: ' + json.remark);
  const counts = (json.elements ?? []).filter((e) => e.type === 'count').map((e) => Number(e.tags.total));
  if (counts.length !== QUERIES.length) throw new Error(`overpass: expected ${QUERIES.length} counts, got ${counts.length}`);
  return Object.fromEntries(QUERIES.map(([k], i) => [k, counts[i]]));
}
const memo = new Map();
export async function osmCounts(e) {
  if (e.type !== 'city' || e.lat == null) return null;
  if (!memo.has(e.id)) memo.set(e.id, (async () => {
    const r = await fetchPage('https://overpass-api.de/api/interpreter?data=' + encodeURIComponent(buildQuery(e.lat, e.lng)), { api: true, gap: 2500, retries: 4 });
    if (r.status !== 200) throw new Error('Overpass HTTP ' + r.status);
    return parseCounts(JSON.parse(r.body));
  })());
  return memo.get(e.id);
}
const mk = (e, indicatorId, value, unit, what) => ({
  entityId: e.id, indicatorId, value, unit, scope: 'city', referenceYear: new Date().getFullYear(), financialYear: null, sourceId: SOURCES.osm.id, sourceUrl: SOURCES.osm.url, publisher: SOURCES.osm.publisher,
  publicationDate: null, accessDate: today(), confidence: 'C', verification: 'unverified',
  methodology: `Count of OpenStreetMap features (${what}) within ${RADIUS / 1000} km of the recorded city-centre coordinate, queried via Overpass at the access date. Crowd-sourced and incomplete in places: a proxy, not an official count.`,
});
const fromCounts = (fn) => async (e) => { const c = await osmCounts(e); return c ? fn(e, c) : []; };
export const osmExtractors = {
  healthcare: [fromCounts((e, c) => [mk(e, 'hospitals', c.hospitals, 'mapped hospitals', 'amenity=hospital')])],
  education: [fromCounts((e, c) => [mk(e, 'education', c.education, 'mapped institutions', 'amenity=university|college|school')])],
  transport: [fromCounts((e, c) => [mk(e, 'transport', c.stations + c.aerodromes, 'mapped stations & aerodromes', 'railway=station + aeroway=aerodrome')])],
  energy: [fromCounts((e, c) => [mk(e, 'energy', c.power, 'mapped power plants', 'power=plant')])],
  industry: [fromCounts((e, c) => [mk(e, 'industry', c.industrial, 'mapped industrial areas', 'landuse=industrial')])],
  history: [fromCounts((e, c) => [mk(e, 'heritage', c.heritage, 'mapped historic features', 'historic=*')])],
  culture: [fromCounts((e, c) => [mk(e, 'tourism', c.tourism, 'mapped attractions & museums', 'tourism=attraction|museum')])],
};
