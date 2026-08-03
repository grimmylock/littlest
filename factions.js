// Faction and Rank definitions
// Ranks: Rookie, Experienced, Professional, Veteran, Expert, Master, Legend
// Each rank: AP, MP, d20 modifier, morale threshold (HP percent when they flee)

const RANKS = {
  Rookie: { ap: 4, mp: 4, d20Mod: -1, moraleHPPercent: 50 },
  Experienced: { ap: 4, mp: 4, d20Mod: 0, moraleHPPercent: 30 },
  Professional: { ap: 5, mp: 4, d20Mod: 1, moraleHPPercent: 25 },
  Veteran: { ap: 5, mp: 4, d20Mod: 2, moraleHPPercent: 20 },
  Expert: { ap: 5, mp: 5, d20Mod: 3, moraleHPPercent: 15 },
  Master: { ap: 5, mp: 5, d20Mod: 4, moraleHPPercent: 10 },
  Legend: { ap: 5, mp: 5, d20Mod: 5, moraleHPPercent: 5 },
};

// Faction decks define relative weightings for ranks when spawning enemies.
// We provide simple weight arrays summing to a convenient scale.
const FACTIONS = {
  Raiders: { name: 'Raiders', deckWeights: { Rookie: 40, Experienced: 30, Professional: 20, Veteran: 8, Expert: 2, Master: 0, Legend: 0 } },
  Outcasts: { name: 'Outcasts', deckWeights: { Rookie: 30, Experienced: 30, Professional: 20, Veteran: 10, Expert: 7, Master: 2, Legend: 1 } },
  Wanderers: { name: 'Wanderers', deckWeights: { Rookie: 25, Experienced: 30, Professional: 25, Veteran: 12, Expert: 6, Master: 1, Legend: 1 } },
  Prospectors: { name: 'Prospectors', deckWeights: { Rookie: 10, Experienced: 25, Professional: 30, Veteran: 20, Expert: 10, Master: 4, Legend: 1 } },
  Garrison: { name: 'Garrison', deckWeights: { Rookie: 5, Experienced: 20, Professional: 30, Veteran: 25, Expert: 12, Master: 6, Legend: 2 } },
  Sentinels: { name: 'Sentinels', deckWeights: { Rookie: 5, Experienced: 15, Professional: 30, Veteran: 30, Expert: 12, Master: 6, Legend: 2 } },
  Liberators: { name: 'Liberators', deckWeights: { Rookie: 10, Experienced: 20, Professional: 30, Veteran: 25, Expert: 10, Master: 4, Legend: 1 } },
  Contractors: { name: 'Contractors', deckWeights: { Rookie: 5, Experienced: 10, Professional: 30, Veteran: 30, Expert: 15, Master: 7, Legend: 3 } },
  Obelisk: { name: 'Obelisk', deckWeights: { Rookie: 0, Experienced: 5, Professional: 20, Veteran: 30, Expert: 25, Master: 15, Legend: 5 } },
  Cartel: { name: 'Cartel', deckWeights: { Rookie: 10, Experienced: 25, Professional: 30, Veteran: 20, Expert: 10, Master: 4, Legend: 1 } },
  IZC: { name: 'IZC', deckWeights: { Rookie: 5, Experienced: 15, Professional: 30, Veteran: 30, Expert: 12, Master: 6, Legend: 2 } },
  Mutant: { name: 'Mutant', deckWeights: { Rookie: 40, Experienced: 35, Professional: 20, Veteran: 5, Expert: 0, Master: 0, Legend: 0 } },
};

// Utility: pick a rank from a faction deck using weights
function pickRankFromFaction(factionName) {
  const faction = FACTIONS[factionName] || FACTIONS.Raiders;
  const weights = faction.deckWeights;
  const pool = [];
  Object.keys(weights).forEach((rank) => {
    for (let i = 0; i < weights[rank]; i++) pool.push(rank);
  });
  const choice = pool[Math.floor(Math.random() * pool.length)];
  return choice || 'Rookie';
}

// Export for use in script.js
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { RANKS, FACTIONS, pickRankFromFaction };
}
