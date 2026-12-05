// Category -> async extractors (entity) => Observation[]. Categories with no extractor stay explicitly "no-data":
// geography, economy (no official city GDP scraped), population (comes from Wikidata discovery), agriculture, government.
// Add a module per official source (MoSPI, RBI, state portals) and list it here; nothing else changes.
import { osmExtractors } from './osm.mjs';
export const extractors = {
  geography: [], economy: [], population: [], agriculture: [], government: [],
  healthcare: [], education: [], transport: [], energy: [], history: [], culture: [], industry: [],
  ...osmExtractors,
};
