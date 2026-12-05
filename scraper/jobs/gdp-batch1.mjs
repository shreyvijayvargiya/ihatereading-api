// GDP batch 1: values collected by web search (not by this repo's HTTP scraper). Every record keeps its own page URL; nothing is estimated.
// State GSDP (INR crore, current prices) from StatisticsTimes state pages (which repackage MoSPI / state statistics bureaus): confidence B, unverified.
// City GDP: only two modelled figures (Oxford Economics 2018 city table, as reported in a search summary): confidence C, unverified. All other cities: no data.
// Run: node scraper/jobs/gdp-batch1.mjs
import fs from 'node:fs';
import { registerSource } from '../lib/sources.mjs';
const today = new Date().toISOString().slice(0, 10);
const ST = 'https://statisticstimes.com/economy/india/';
const states = [ // [stateId, page, year, GSDP INR crore]
  ['maharashtra', 'maharashtra-economy.php', 2023, 4055847], ['tamil-nadu', 'tamil-nadu-economy.php', 2023, 2688963], ['uttar-pradesh', 'uttar-pradesh-economy.php', 2023, 2642877],
  ['karnataka', 'karnataka-economy.php', 2023, 2557241], ['west-bengal', 'west-bengal-economy.php', 2023, 1651374], ['rajasthan', 'rajasthan-economy.php', 2023, 1521510],
  ['telangana', 'telangana-economy.php', 2023, 1461836], ['andhra-pradesh', 'andhra-pradesh-economy.php', 2023, 1422094], ['madhya-pradesh', 'madhya-pradesh-economy.php', 2023, 1353809],
  ['kerala', 'kerala-economy.php', 2023, 1135372], ['delhi', 'delhi-economy.php', 2023, 1112905], ['haryana', 'haryana-economy.php', 2023, 1085510], ['bihar', 'bihar-economy.php', 2023, 877197],
  ['odisha', 'odisha-economy.php', 2023, 798969], ['punjab', 'punjab-economy.php', 2023, 771744], ['jharkhand', 'jharkhand-economy.php', 2023, 461010], ['goa', 'goa-economy.php', 2023, 106533], ['sikkim', 'sikkim-economy.php', 2023, 48937],
  // Gujarat omitted: only a 2024-25 figure was retrievable, which would not be comparable with the 2023-24 values above.
];
const obs = states.map(([s, page, y, v]) => ({
  entityId: 'IN-' + s, indicatorId: 'gdp', value: v, unit: 'INR crore', scope: 'state', referenceYear: y, financialYear: `${y}-${String((y + 1) % 100).padStart(2, '0')}`,
  sourceId: 'statisticstimes', sourceUrl: ST + page, publisher: 'StatisticsTimes (compiled from MoSPI / state statistics data)', publicationDate: null, accessDate: today,
  methodology: 'GSDP at current prices as listed on the state page. Secondary compilation: check against the MoSPI state-wise GSDP release or the RBI Handbook of Statistics on Indian States before relying on it.', confidence: 'B', verification: 'unverified',
}));
const city = [['city-bengaluru-karnataka', 70.8], ['city-hyderabad-telangana', 50.6]].map(([id, v]) => ({
  entityId: id, indicatorId: 'gdp-city-usd', value: v, unit: 'USD billion', scope: 'city', referenceYear: 2018, financialYear: null,
  sourceId: 'oxford-economics-cities', sourceUrl: 'https://www.oxfordeconomics.com/', publisher: 'Oxford Economics (Global Cities, 2018 table)', publicationDate: '2018-12-01', accessDate: today,
  methodology: 'Modelled city-economy estimate (not an official statistic; urban-agglomeration definition set by the publisher). Value taken from a search-result summary of the 2018 table; the original table was not opened, so link goes to the publisher home page. Verify before use.', confidence: 'C', verification: 'unverified',
}));
fs.mkdirSync('data/indicators/gdp', { recursive: true });
fs.writeFileSync('data/indicators/gdp/gdp-batch1.json', JSON.stringify([...obs, ...city], null, 1));
registerSource({ id: 'statisticstimes', publisher: 'StatisticsTimes.com', title: 'Economy of Indian states: GSDP at current prices (state pages)', url: 'https://statisticstimes.com/economy/india/indian-states-gdp.php', kind: 'secondary', scraper: 'scraper/jobs/gdp-batch1.mjs', notes: 'Repackages MoSPI and state statistics data. 18 states covered in batch 1; others pending. Unverified against the primary MoSPI release.' });
registerSource({ id: 'oxford-economics-cities', publisher: 'Oxford Economics', title: 'Global Cities 2018: city GDP estimates (modelled)', url: 'https://www.oxfordeconomics.com/', kind: 'research', scraper: 'scraper/jobs/gdp-batch1.mjs', notes: 'Modelled, not official. Only Bengaluru and Hyderabad captured so far.' });
registerSource({ id: 'rbi-handbook-states', publisher: 'Reserve Bank of India', title: 'Handbook of Statistics on Indian States (NSDP tables)', url: 'https://rbi.org.in/Scripts/PublicationsView.aspx?id=23179', kind: 'official-institution', scraper: 'scraper/jobs/gdp-batch1.mjs', notes: 'Identified as the primary cross-check for state figures (reports NSDP, not GSDP). No values ingested from it yet.' });
console.log(obs.length, 'state GSDP +', city.length, 'city records');
