// Builds state entities from the boundary file and attaches Census 2011 populations (state scope).
// Telangana and Ladakh have no polygon in the 2011-era boundary file; they point at their parent geometry.
import fs from 'node:fs';
import { slugify, today } from './lib/util.mjs';

const geo = JSON.parse(fs.readFileSync('data/india/geo/states.geojson', 'utf8'));
// Census of India 2011 provisional/final totals (undivided boundaries). Transcribed by hand; verification stays "unverified" until re-checked against the publisher.
const POP = { 'Uttar Pradesh': 199812341, Maharashtra: 112374333, Bihar: 104099452, 'West Bengal': 91276115, 'Andhra Pradesh': 84580777, 'Madhya Pradesh': 72626809, 'Tamil Nadu': 72147030, Rajasthan: 68548437, Karnataka: 61095297, Gujarat: 60439692, Odisha: 41974218, Kerala: 33406061, Jharkhand: 32988134, Assam: 31205576, Punjab: 27743338, Chhattisgarh: 25545198, Haryana: 25351462, Delhi: 16787941, 'Jammu and Kashmir': 12541302, Uttarakhand: 10086292, 'Himachal Pradesh': 6864602, Tripura: 3673917, Meghalaya: 2966889, Manipur: 2855794, Nagaland: 1978502, Goa: 1458545, 'Arunachal Pradesh': 1383727, Puducherry: 1247953, Mizoram: 1097206, Chandigarh: 1055450, Sikkim: 610577, 'Andaman and Nicobar Islands': 380581, Lakshadweep: 64473, 'Dadra and Nagar Haveli': 343709, 'Daman and Diu': 243247 };
const ALIASES = { Odisha: ['Orissa'], Uttarakhand: ['Uttaranchal'], Delhi: ['NCT of Delhi', 'National Capital Territory of Delhi'], 'Jammu and Kashmir': ['Jammu & Kashmir', 'J&K'], Puducherry: ['Pondicherry'], 'Andaman and Nicobar Islands': ['Andaman & Nicobar Islands', 'Andaman and Nicobar'], 'Dadra and Nagar Haveli': ['Dadra & Nagar Haveli'], 'Daman and Diu': ['Daman & Diu'], 'Tamil Nadu': ['TN'], 'West Bengal': ['Bengal'] };

const states = geo.features.map((f) => ({ id: f.id, type: 'state', name: f.properties.name, aliases: ALIASES[f.properties.name] ?? [], stateId: null, districtId: null, lat: null, lng: null, originalId: String(f.properties.gadmId), original: { source: 'GADM via geohacker/india', sourceName: f.properties.sourceName }, sample: false, geometryId: f.id }));
states.push({ id: 'IN-telangana', type: 'state', name: 'Telangana', aliases: [], stateId: null, districtId: null, lat: null, lng: null, originalId: null, original: {}, sample: false, geometryId: null, note: 'Created 2014 from Andhra Pradesh; not present in the 2011-era boundary file, so no polygon is drawn.' });
states.push({ id: 'IN-ladakh', type: 'state', name: 'Ladakh', aliases: [], stateId: null, districtId: null, lat: null, lng: null, originalId: null, original: {}, sample: false, geometryId: null, note: 'Union territory since 2019; inside Jammu and Kashmir in the boundary file.' });
states.sort((a, b) => a.name.localeCompare(b.name));
fs.mkdirSync('data/india/states', { recursive: true });
fs.writeFileSync('data/india/states/states.json', JSON.stringify(states, null, 1));

const obs = Object.entries(POP).map(([name, value]) => ({
  entityId: 'IN-' + slugify(name), indicatorId: 'population', value, unit: 'persons', scope: 'state', referenceYear: 2011, financialYear: null,
  sourceId: 'census-2011-pca', sourceUrl: 'https://censusindia.gov.in/census.website/data/census-tables', publisher: 'Office of the Registrar General & Census Commissioner, India',
  publicationDate: '2011', accessDate: today(), methodology: 'Census 2011 total population, boundaries as of 2011 (undivided AP and J&K).', confidence: 'A', verification: 'unverified',
  note: 'Transcribed manually; page was not fetched during build. Re-verify before publishing as verified.',
}));
fs.mkdirSync('data/indicators/population', { recursive: true });
fs.writeFileSync('data/indicators/population/state-population-2011.json', JSON.stringify(obs, null, 1));
console.log(`states: ${states.length}, population observations: ${obs.length}`);
