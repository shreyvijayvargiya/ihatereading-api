// Category -> list of async extractors (entity) => Observation[]. Empty by design: add a module per official source
// (MoSPI, RBI, state portals, Census tables) using fetchPage()/htmlTables() and return provenance-complete Observation records.
export const extractors = {
  geography: [], economy: [], population: [], healthcare: [], education: [], transport: [],
  agriculture: [], energy: [], history: [], culture: [], government: [], industry: [],
};
