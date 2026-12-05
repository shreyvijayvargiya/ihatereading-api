// The 12 research categories. Adding a category = adding an entry here (+ its indicators); entity ids never change.
export const CATEGORIES = [
  ['geography', 'Geography and Administration', 'Boundaries, area, terrain, administrative hierarchy.'],
  ['economy', 'Economy and Wealth', 'GSDP, per-capita income, district/city output, employment.'],
  ['population', 'Population and Society', 'Census counts, density, literacy, sex ratio, urbanisation.'],
  ['healthcare', 'Healthcare', 'Hospitals, beds, doctors, public health indicators.'],
  ['education', 'Education and Research', 'Schools, universities, colleges, research institutions.'],
  ['transport', 'Transport and Connectivity', 'Airports, railways, highways, ports, public transit.'],
  ['agriculture', 'Agriculture and Natural Resources', 'Crops, irrigation, minerals, forests, water.'],
  ['energy', 'Energy and Environment', 'Generation capacity, consumption, air quality, renewables.'],
  ['history', 'History and Heritage', 'Historical sites, monuments, timelines.'],
  ['culture', 'Culture and Tourism', 'Festivals, cuisine, languages, tourist attractions.'],
  ['government', 'Government and Public Administration', 'Local bodies, departments, governance data.'],
  ['industry', 'Industry and Business Ecosystem', 'Industrial clusters, enterprises, SEZs, business counts.'],
].map(([id, name, description]) => ({ id, name, description }));
