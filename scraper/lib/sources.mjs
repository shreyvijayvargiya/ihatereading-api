// Every scraper registers the source it used. Entries are only ever added/updated, never removed.
import fs from 'node:fs';
const FILE = 'data/sources/sources.json';
export function registerSource(src) {
  const list = JSON.parse(fs.readFileSync(FILE, 'utf8')); const now = new Date().toISOString();
  const i = list.findIndex((s) => s.id === src.id);
  if (i < 0) list.push({ ...src, firstScrapedAt: now, lastScrapedAt: now, runs: 1 });
  else list[i] = { ...list[i], ...src, firstScrapedAt: list[i].firstScrapedAt ?? now, lastScrapedAt: now, runs: (list[i].runs ?? 0) + 1 };
  fs.writeFileSync(FILE, JSON.stringify(list, null, 1));
}
export const SOURCES = {
  wikidata: { id: 'wikidata', publisher: 'Wikimedia Foundation', title: 'Wikidata Query Service — Indian cities and towns (coordinates, state, population)', url: 'https://query.wikidata.org/', kind: 'secondary', scraper: 'scraper/jobs/discover-wikidata.mjs', notes: 'CC0. Population values are as recorded by Wikidata contributors (usually citing Census of India); treat as secondary until checked.' },
  wikipedia: { id: 'wikipedia', publisher: 'Wikipedia contributors', title: 'Wikipedia article summaries', url: 'https://en.wikipedia.org/', kind: 'secondary', scraper: 'scraper/jobs/wikipedia.mjs', notes: 'Text under CC BY-SA 4.0; shown with attribution and link.' },
  osm: { id: 'osm-overpass', publisher: 'OpenStreetMap contributors', title: 'OpenStreetMap feature counts via Overpass API', url: 'https://www.openstreetmap.org/copyright', kind: 'secondary', scraper: 'scraper/extractors/osm.mjs', notes: 'ODbL. Crowd-sourced counts within 15 km of each city centre; completeness varies, so confidence is C (proxy).' },
  locations: { id: 'kaggle-india-locations', publisher: 'Supplied locations dataset (coordinates, Wikipedia text)', title: 'India cities/places locations dataset (supplied CSV)', url: 'https://www.kaggle.com/datasets/shreyvijayvargiya/india-citiesstatesplaces-locations-dataset', kind: 'secondary', scraper: 'scraper/ingest-locations.mjs', notes: 'Coordinates and Wikipedia article text (CC BY-SA 4.0) supplied by the project owner, scraped 2025-08. Wikipedia sentences are sorted into categories by keyword automatically and not fact-checked; Census populations quoted there are unverified (B).' },
  claude: { id: 'claude-authored', publisher: 'Claude (AI assistant), written for Bharat Atlas', title: 'Claude-authored category notes (general knowledge, unsourced)', url: 'about:blank', kind: 'ai-authored', scraper: 'scraper/authored-batch1.mjs', notes: 'Qualitative summaries written from the model’s general knowledge, with no statistics. Not checked against primary sources: confidence D, unverified. Replace with sourced records over time.' },
};
