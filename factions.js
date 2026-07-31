// Faction and Rank definitions
// Ranks: Rookie, Experienced, Professional, Veteran, Expert, Master, Legend
// Each rank: AP, MP, d20 modifier, morale threshold (HP percent when they flee)

const RANKS = {
  Rookie: { ap: 4, mp: 4, d20Mod: -1, moraleHPPercent: 50 },
  Experienced: { ap: 4, mp: 4, d20Mod: 0, moraleHPPercent: 30 },
  Professional: { ap: 5, mp: 4, d20Mod: 1, moraleHPPercent: 25 },
  Veteran: { ap: 5, mp: 4, d20Mod: 2, moraleHPPercent: 20 },
  Expert: { ap: 5, mp: 5, d20Mod: 3, moraleHPPercent: 15, neverFlees: true },
  Master: { ap: 5, mp: 5, d20Mod: 4, moraleHPPercent: 10, neverFlees: true },
  Legend: { ap: 5, mp: 5, d20Mod: 5, moraleHPPercent: 5, neverFlees: true },
};

// Faction decks define relative weightings for ranks when spawning enemies.
// We provide simple weight arrays summing to a convenient scale.
const FACTIONS = {
  Bandits: { name: 'Bandits', deckWeights: { Rookie: 40, Experienced: 30, Professional: 20, Veteran: 8, Expert: 2, Master: 0, Legend: 0 } },
  Renegades: { name: 'Renegades', deckWeights: { Rookie: 30, Experienced: 30, Professional: 20, Veteran: 10, Expert: 7, Master: 2, Legend: 1 } },
  Loners: { name: 'Loners', deckWeights: { Rookie: 25, Experienced: 30, Professional: 25, Veteran: 12, Expert: 6, Master: 1, Legend: 1 } },
  ClearSky: { name: 'Clear Sky', deckWeights: { Rookie: 10, Experienced: 25, Professional: 30, Veteran: 20, Expert: 10, Master: 4, Legend: 1 } },
  Military: { name: 'Military', deckWeights: { Rookie: 5, Experienced: 20, Professional: 30, Veteran: 25, Expert: 12, Master: 6, Legend: 2 } },
  Duty: { name: 'Duty', deckWeights: { Rookie: 5, Experienced: 15, Professional: 30, Veteran: 30, Expert: 12, Master: 6, Legend: 2 } },
  Freedom: { name: 'Freedom', deckWeights: { Rookie: 10, Experienced: 20, Professional: 30, Veteran: 25, Expert: 10, Master: 4, Legend: 1 } },
  Mercenaries: { name: 'Mercenaries', deckWeights: { Rookie: 5, Experienced: 10, Professional: 30, Veteran: 30, Expert: 15, Master: 7, Legend: 3 } },
  Monolith: { name: 'Monolith', deckWeights: { Rookie: 0, Experienced: 5, Professional: 20, Veteran: 30, Expert: 25, Master: 15, Legend: 5 } },
  Sin: { name: 'Sin', deckWeights: { Rookie: 10, Experienced: 25, Professional: 30, Veteran: 20, Expert: 10, Master: 4, Legend: 1 } },
  UNISG: { name: 'UNISG', deckWeights: { Rookie: 5, Experienced: 15, Professional: 30, Veteran: 30, Expert: 12, Master: 6, Legend: 2 } },
  Mutants: { name: 'Mutants', deckWeights: { Rookie: 40, Experienced: 35, Professional: 20, Veteran: 5, Expert: 0, Master: 0, Legend: 0 } },
};

// Utility: pick a rank from a faction deck using weights
function pickRankFromFaction(factionName) {
  const faction = FACTIONS[factionName] || FACTIONS.Bandits;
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
