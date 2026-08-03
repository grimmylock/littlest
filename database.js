const AMMO_DB = {
	Standard: {
		name: 'Standard',
		effect: 'Mitigated normally by target Phys-DR.',
	},
	HollowPoint: {
		name: 'Hollow Point',
		effect: '+50% raw damage if target Phys-DR == 0%; -50% raw damage if target Phys-DR > 0%.',
	},
	ArmorPiercing: {
		name: 'Armor Piercing',
		effect: "Target's Phys-DR is calculated at 50% value during damage mitigation.",
	},
};

const CONSUMABLES_DB = {
	basicMedkit: { id: 'basicMedkit', name: 'Basic Medkit', type: 'consumable', healingPermanent: 20, apCost: 2, description: 'Restores 20 permanent HP.' },
	militaryMedkit: { id: 'militaryMedkit', name: 'Military Medkit', type: 'consumable', healingPermanent: 40, apCost: 2, description: 'Restores 40 permanent HP.' },
	scientificMedkit: { id: 'scientificMedkit', name: 'Scientific Medkit', type: 'consumable', healingPermanent: 60, apCost: 2, description: 'Restores 60 permanent HP.' },
	basicStimpak: { id: 'basicStimpak', name: 'Basic Stimpak', type: 'consumable', healingTemp: 15, apCost: 2, description: 'Grants 15 temporary HP for 4 turns.' },
	militaryStimpak: { id: 'militaryStimpak', name: 'Military Stimpak', type: 'consumable', healingTemp: 25, apCost: 2, description: 'Grants 25 temporary HP for 4 turns.' },
	scientificStimpak: { id: 'scientificStimpak', name: 'Scientific Stimpak', type: 'consumable', healingTemp: 40, apCost: 2, description: 'Grants 40 temporary HP for 4 turns.' },
	bandage: { id: 'bandage', name: 'Bandage', type: 'consumable', cureBleeding: true, apCost: 2, description: 'Stops bleeding.' },
	antiradPill: { id: 'antiradPill', name: 'Antirad Pill', type: 'consumable', cureRadiation: true, apCost: 2, description: 'Purges radiation status.' },
	mre: { id: 'mre', name: 'MRE', type: 'consumable', healingPermanent: 10, apCost: 2, description: 'Restores 10 permanent HP and sustains food.' },
	energyDrink: { id: 'energyDrink', name: 'Energy Drink', type: 'consumable', healingTemp: 10, mpRestore: 1, apCost: 2, description: 'Restores 10 temporary HP and +1 MP.' },
};

const WEAPON_DB = {
	melee: {
		HuntingKnife: { name: 'Hunting Knife', baseDamage: 20, range: 'Adjacent', weightKg: 0.5, tier: 1 },
		SpetsnazSwitchblade: { name: 'Spetsnaz Switchblade', baseDamage: 25, range: 'Adjacent', weightKg: 0.5, tier: 2 },
	},
	sidearm: {
		PMm: { name: 'PMm', baseDamage: 12, ammoType: '9x18mm', magCapacity: 8, range: '15cm', tier: 1 },
		WalkerP9m: { name: 'Walker P9m', baseDamage: 15, ammoType: '9x19mm', magCapacity: 16, range: '20cm', tier: 2 },
		ColtM1911: { name: 'Colt M1911', baseDamage: 16, ammoType: '.45 ACP', magCapacity: 7, range: '15cm', tier: 2 },
		M1917Revolver: { name: 'M1917 Revolver', baseDamage: 18, ammoType: '.45 ACP', cylinderCapacity: 6, range: '20cm', tier: 1 },
		SP21Gyurza: { name: 'SP-21 Gyurza', baseDamage: 15, ammoType: '9x21mm', magCapacity: 18, range: '20cm', tier: 3, ignorePhysDRPercent: 0.10 },
		BlackKite: { name: 'Black Kite', baseDamage: 22, ammoType: '.357 Mag', magCapacity: 9, range: '20cm', tier: 3, highRecoil: true },
		FN57: { name: 'FN Five-seveN', baseDamage: 14, ammoType: '5.7x28mm', magCapacity: 20, range: '25cm', tier: 4, ignorePhysDRPercent: 0.10 },
		ChiappaRhino: { name: 'Chiappa Rhino', baseDamage: 20, ammoType: '.357 Mag', cylinderCapacity: 6, range: '25cm', tier: 4, burstCapable: true, burstFireApCost: 3 },
		SteppeEagle: { name: 'Steppe Eagle', baseDamage: 25, ammoType: '.44 Mag', magCapacity: 8, range: '20cm', tier: 4, highRecoil: true },
		RSh12: { name: 'RSh-12', baseDamage: 40, ammoType: '12.7x55mm', cylinderCapacity: 5, range: '25cm', tier: 5, ignorePhysDRPercent: 0.20 },
	},
	smg: {
		SkorpionVz61: { name: 'Skorpion vz. 61', baseDamage: 11, ammoType: '.32 ACP', magCapacity: 20, range: '15cm', tier: 1 },
		PP19Bizon: { name: 'PP-19 Bizon', baseDamage: 12, ammoType: '9x18mm', magCapacity: 64, range: '20cm', tier: 2 },
		Viper5: { name: 'Viper 5 (MP5)', baseDamage: 14, ammoType: '9x19mm', magCapacity: 30, range: '25cm', tier: 3 },
		UMP45: { name: 'UMP-45', baseDamage: 16, ammoType: '.45 ACP', magCapacity: 25, range: '20cm', tier: 3 },
		MP7: { name: 'MP7', baseDamage: 13, ammoType: '4.6x30mm', magCapacity: 40, range: '25cm', tier: 4, ignorePhysDRPercent: 0.10 },
	},
	shotgun: {
		SawedOffTOZ66: { name: 'Sawed-off TOZ-66', baseDamage: 35, ammoType: '12g', actionType: 'Break', magCapacity: 2, range: '10cm', tier: 1 },
		Winchester1887: { name: 'Winchester 1887', baseDamage: 32, ammoType: '12g', magCapacity: 5, range: '15cm', tier: 2 },
		Chaser13: { name: 'Chaser 13', baseDamage: 30, ammoType: '12g', magCapacity: 6, range: '15cm', tier: 2 },
		Remington870: { name: 'Remington 870', baseDamage: 30, ammoType: '12g', magCapacity: 7, range: '15cm', tier: 2 },
		Mossberg590: { name: 'Mossberg 590', baseDamage: 30, ammoType: '12g', magCapacity: 8, range: '15cm', tier: 3 },
		TOZ34: { name: 'TOZ-34', baseDamage: 35, ammoType: '12g', actionType: 'Break', magCapacity: 2, range: '20cm', tier: 3 },
		Protecta: { name: 'Protecta', baseDamage: 28, ammoType: '12g', cylinderCapacity: 12, range: '15cm', tier: 4, reloadApCost: 2 },
		SPSA14: { name: 'SPSA14', baseDamage: 30, ammoType: '12g', magCapacity: 8, range: '15cm', tier: 4, burstCapable: true },
		Saiga12: { name: 'Saiga-12', baseDamage: 28, ammoType: '12g', magCapacity: 10, range: '15cm', tier: 4, magFed: true },
		Vepr12: { name: 'Vepr-12', baseDamage: 28, ammoType: '12g', magCapacity: 10, range: '20cm', tier: 4, magFed: true },
	},
	assault: {
		AKS74U: { name: 'AKS-74U', baseDamage: 18, ammoType: '5.45x39mm', magCapacity: 30, range: '30cm', tier: 1 },
		SR3MVikhr: { name: 'SR-3M Vikhr', baseDamage: 26, ammoType: '9x39mm', magCapacity: 30, range: '25cm', tier: 2 },
		AK74: { name: 'AK-74', baseDamage: 22, ammoType: '5.45x39mm', magCapacity: 30, range: '40cm', tier: 2 },
		AKM: { name: 'AKM', baseDamage: 25, ammoType: '7.62x39mm', magCapacity: 30, range: '40cm', tier: 2 },
		VLA_ASVal: { name: 'VLA (AS Val)', baseDamage: 28, ammoType: '9x39mm', magCapacity: 20, range: '35cm', tier: 3, innateSuppressor: true },
		TRs301: { name: 'TRs-301', baseDamage: 24, ammoType: '5.56x45mm', magCapacity: 30, range: '45cm', tier: 3 },
		G36K: { name: 'G36K', baseDamage: 24, ammoType: '5.56x45mm', magCapacity: 30, range: '45cm', tier: 3 },
		AK103: { name: 'AK-103', baseDamage: 25, ammoType: '7.62x39mm', magCapacity: 30, range: '45cm', tier: 3 },
		IL86: { name: 'IL86 (L85A1)', baseDamage: 24, ammoType: '5.56x45mm', magCapacity: 30, range: '45cm', tier: 4 },
		AK74OBELISK: { name: 'AK-74 OBELISK', baseDamage: 22, ammoType: '5.45x39mm', magCapacity: 30, range: '45cm', tier: 4, preAttached: ['Laser','Red Dot'] },
		AN94: { name: 'AN-94 Abakan', baseDamage: 22, ammoType: '5.45x39mm', magCapacity: 30, range: '45cm', tier: 4, burstFireApCost: 2 },
		FT200M: { name: 'FT-200M (F2000)', baseDamage: 26, ammoType: '5.56x45mm', magCapacity: 30, range: '50cm', tier: 5 },
		FN_FAL: { name: 'FN FAL', baseDamage: 30, ammoType: '7.62x51mm', magCapacity: 20, range: '50cm', tier: 4 },
	},
	sniper: {
		SKS: { name: 'SKS', baseDamage: 30, ammoType: '7.62x39mm', magCapacity: 10, range: '55cm', tier: 2 },
		Winchester1886: { name: 'Winchester 1886/1892', baseDamage: 32, ammoType: '.44 Mag', magCapacity: 8, range: '45cm', tier: 3 },
		VintarBC: { name: 'Vintar BC', baseDamage: 35, ammoType: '9x39mm', magCapacity: 10, range: '45cm', tier: 3, innateSuppressor: true },
		MosinNagant: { name: 'Mosin Nagant', baseDamage: 40, ammoType: '7.62x54mmR', magCapacity: 5, range: '65cm', tier: 3 },
		MarlinDark: { name: 'Marlin Dark Series', baseDamage: 38, ammoType: '.45-70 Govt', magCapacity: 6, range: '45cm', tier: 4 },
		SR25: { name: 'SR-25', baseDamage: 38, ammoType: '7.62x51mm', magCapacity: 20, range: '60cm', tier: 4 },
		SVDm2: { name: 'SVDm-2', baseDamage: 45, ammoType: '7.62x54mmR', magCapacity: 10, range: '70cm', tier: 4 },
		SV98: { name: 'SV-98', baseDamage: 45, ammoType: '7.62x54mmR', magCapacity: 10, range: '70cm', tier: 4 },
		VSSK_Vychlop: { name: 'VSSK Vychlop', baseDamage: 55, ammoType: '12.7x55mm', magCapacity: 5, range: '70cm', tier: 5, ignorePhysDRPercent: 0.30, innateSuppressor: true },
		BarrettM82: { name: 'Barrett M82', baseDamage: 60, ammoType: '.50 BMG', magCapacity: 10, range: '80cm', tier: 5, ignorePhysDRPercent: 0.50 },
		Item62Gauss: { name: 'Item 62 Gauss Rifle', baseDamage: 80, ammoType: '2mm Battery', magCapacity: 10, range: '80cm', tier: 5, ignorePhysDRPercent: 0.80 },
	},
	heavy: {
		M249SAW: { name: 'M249 SAW', baseDamage: 22, ammoType: '5.56x45mm', magCapacity: 200, range: '40cm', tier: 3, maxMpWhileHeld: 2 },
		RPD: { name: 'RPD', baseDamage: 24, ammoType: '7.62x39mm', magCapacity: 100, range: '40cm', tier: 3, maxMpWhileHeld: 2 },
		RP74_PKM: { name: 'RP-74 (PKM)', baseDamage: 28, ammoType: '7.62x54mmR', magCapacity: 100, range: '45cm', tier: 4, maxMpWhileHeld: 2 },
		PKP_Pecheneg: { name: 'PKP Pecheneg', baseDamage: 28, ammoType: '7.62x54mmR', magCapacity: 100, range: '50cm', tier: 4, maxMpWhileHeld: 2, immuneToBurstJams: true },
		PKP_Pecheneg_Zulu: { name: 'PKP Pecheneg Zulu', baseDamage: 28, ammoType: '7.62x54mmR', magCapacity: 100, range: '50cm', tier: 5, maxMpWhileHeld: 2, preAttached: ['4x Scope','Laser'] },
	},
};

const ARMOR_MOD_DB = {
  KevlarWeave: { name: 'Kevlar Weave', physDRPercentAdd: 0.10, description: '+10% Phys-DR' },
  CeramicPlates: { name: 'Ceramic Plates', physDRPercentAdd: 0.20, description: '+20% Phys-DR' },
  TreatedMutantHide: { name: 'Treated Mutant Hide', physDRPercentAdd: 0.15, target: 'mutant', description: '+15% Phys-DR vs mutants' },
  TitaniumGrid: { name: 'Titanium Grid', physDRPercentAdd: 0.15, mpModifier: -1, description: '+15% Phys-DR, -1 MP' },
  LeadLinedFabric: { name: 'Lead-Lined Fabric', anomDRPercentAdd: 0.30, description: '+30% Anom-DR' },
  AsbestosCoating: { name: 'Asbestos Coating', anomDRPercentAdd: 0.30, description: '+30% Anom-DR Burn' },
  FaradayMesh: { name: 'Faraday Mesh', anomDRPercentAdd: 0.30, description: '+30% Anom-DR Electro' },
  PsiStimulatorEarpiece: { name: 'Psi-Stimulator Earpiece', anomDRPercentAdd: 0.20, description: '+20% Anom-DR Psi' },
  ArtifactPouch: { name: 'Artifact Pouch', beltSlotBonus: 1, description: '+1 Belt Slot' },
  Servomotors: { name: 'Servomotors', carryCapacityBonus: 10, description: '+10kg carry capacity' },
  AdvancedHydraulics: { name: 'Advanced Hydraulics', carryCapacityBonus: 20, description: '+20kg carry capacity, cancels heavy armor MP penalty' },
  AutoInjector: { name: 'Auto-Injector', description: 'Auto-Injector effect' },
  ClosedBreathing: { name: 'Closed-Breathing', description: 'Closed-Breathing system' }
};

const DETECTOR_DB = {
  Echo: { name: 'Echo', rangeCm: 3, ru: 1000, modifier: 1, description: 'Short-range anomaly detector' },
  Bear: { name: 'Bear', rangeCm: 6, ru: 3000, modifier: 2, description: '+2 anomaly checks' },
  Veles: { name: 'Veles', rangeCm: 9, ru: 10000, modifier: 3, description: 'Long-range anomaly detector' },
  Svarog: { name: 'Svarog', rangeCm: 15, ru: 15000, modifier: 4, passiveReveal: true, description: 'Passively reveals anomalies within 15cm' }
};

const ANOMALY_DB = {
  Burner: {
    name: 'Burner',
    dc: 12,
    damage: 50,
    anomalyType: 'Burner',
    damageKind: 'Anom',
    effects: { burn: true },
    description: 'Burner anomaly that deals raw anomalous damage on failure.'
  },
  Electro: {
    name: 'Electro',
    dc: 14,
    damage: 60,
    anomalyType: 'Electro',
    damageKind: 'Anom',
    effects: { apDrain: 2 },
    description: 'Electro anomaly that drains AP on failure.'
  },
  FruitPunch: {
    name: 'Fruit Punch',
    dc: 11,
    damage: 30,
    anomalyType: 'Fruit Punch',
    damageKind: 'Anom',
    effects: { toxicBleed: true },
    description: 'Fruit Punch anomaly that inflicts toxic bleeding on failure.'
  },
  Whirligig: {
    name: 'Whirligig',
    dc: 15,
    damage: 80,
    anomalyType: 'Whirligig',
    damageKind: 'Phys',
    effects: { prone: true },
    description: 'Whirligig anomaly that throws the player and causes prone on failure.'
  },
  RadiationPocket: {
    name: 'Radiation Pocket',
    dc: null,
    damage: 10,
    anomalyType: 'Radiation',
    damageKind: 'Anom',
    effects: { radiation: true },
    description: 'Radiation pocket that deals damage unless closed breathing is active.'
  },
};

const INTERACTIVE_OBJECT_DB = {
  EncryptedPDA: {
    name: 'Encrypted PDA',
    stat: 'Intelligence',
    dc: 14,
    reward: { ru: 120 },
    description: 'Requires an Intelligence check to extract intel and credits.',
  },
  ElectronicLock: {
    name: 'Electronic Lock',
    stat: ['Agility','Intelligence'],
    dc: 15,
    reward: { ru: 180, loot: { id: 'highTierLoot', name: 'High-Tier Loot', weightKg: 2.0, qty: 1, type: 'loot' } },
    description: 'Requires Agility or Intelligence to bypass and reveal high-tier loot.',
  },
  RustedBlastDoor: {
    name: 'Rusted Blast Door',
    stat: 'Strength',
    dc: 16,
    reward: { openPath: true },
    description: 'Requires Strength to force the door open.',
  },
};

const PERK_DB = {
  RecoilControl: { name: 'Recoil Control', description: 'Removes Burst fire disadvantage for assault rifles.' },
  ControlledTaps: { name: 'Controlled Taps', description: 'Regain 1 AP on attack rolls of natural 15+.' },
  Breacher: { name: 'Breacher', description: '+4 raw shotgun damage within 4 tiles.' },
  PointBlankExecution: { name: 'Point-Blank Execution', description: 'Adjacent sidearm attacks bypass scatter cover DR.' },
  CombatMedic: { name: 'Combat Medic', description: 'Medkits and stimpacks cost 1 AP and heal +20 HP more.' },
  QuickHands: { name: 'Quick Hands', description: 'First reload each combat costs 0 AP.' },
  Sprinter: { name: 'Sprinter', description: 'Turn refresh MP increases to 6 instead of 4.' },
  Vault: { name: 'Vault', description: 'Scatter cover movement costs 0 MP.' },
  PackMule: { name: 'Pack Mule', description: 'Base carry capacity increases to 50 kg.' },
  ArtifactHandler: { name: 'Artifact Handler', description: 'Equipped artifact Anom-DR penalties are halved.' },
};

const ARTIFACT_DB = {
	// Gravitational (Carry Weight)
	jellyfish: { name: "Jellyfish", type: "Gravitational", tier: 1, anomPenalty: -0.05, carryWeightBonus: 5, weightKg: 0.5, description: "+5kg Carry Weight" },
	vyvert: { name: "Vyvert", type: "Gravitational", tier: 2, anomPenalty: -0.10, carryWeightBonus: 10, weightKg: 0.5, description: "+10kg Carry Weight" },
	gravi: { name: "Gravi", type: "Gravitational", tier: 3, anomPenalty: -0.15, carryWeightBonus: 15, weightKg: 0.5, description: "+15kg Carry Weight" },
	goldfish: { name: "Goldfish", type: "Gravitational", tier: 5, anomPenalty: -0.25, carryWeightBonus: 30, weightKg: 0.5, description: "+30kg Carry Weight" },

	// Chemical (Auto-Regeneration)
	bloodStone: { name: "Blood Stone", type: "Chemical", tier: 1, anomPenalty: -0.05, hpRegen: 1, weightKg: 0.5, description: "+1 HP Auto-Regeneration per turn" },
	fieryRouge: { name: "Fiery Rouge", type: "Chemical", tier: 2, anomPenalty: -0.10, hpRegen: 2, weightKg: 0.5, description: "+2 HP Auto-Regeneration per turn" },
	battery: { name: "Battery", type: "Chemical", tier: 3, anomPenalty: -0.15, hpRegen: 3, weightKg: 0.5, description: "+3 HP Auto-Regeneration per turn" },
	firefly: { name: "Firefly", type: "Chemical", tier: 5, anomPenalty: -0.25, hpRegen: 5, weightKg: 0.5, description: "+5 HP Auto-Regeneration per turn" },

	// Thermal (Bleeding Control)
	droplets: { name: "Droplets", type: "Thermal", tier: 1, anomPenalty: -0.05, bleedNegate: false, weightKg: 0.5, description: "Mitigates minor bleed effects" },
	stoneBlood: { name: "Stone Blood", type: "Thermal", tier: 2, anomPenalty: -0.10, bleedNegate: false, weightKg: 0.5, description: "Reduces bleed damage" },
	mamasBeads: { name: "Mama's Beads", type: "Thermal", tier: 4, anomPenalty: -0.20, bleedNegate: true, weightKg: 0.5, description: "Negates bleeding damage entirely" },

	// Electrical (MP & Avoidance)
	sparkler: { name: "Sparkler", type: "Electrical", tier: 1, anomPenalty: -0.05, mpBonus: 1, weightKg: 0.5, description: "+1 MP" },
	flash: { name: "Flash", type: "Electrical", tier: 3, anomPenalty: -0.15, mpBonus: 1, anomalyAvoidanceBonus: 1, weightKg: 0.5, description: "+1 MP and +1 Anomaly Avoidance" },
	snowflake: { name: "Snowflake", type: "Electrical", tier: 5, anomPenalty: -0.25, mpBonus: 2, anomalyAvoidanceBonus: 2, weightKg: 0.5, description: "+2 MP and +2 Anomaly Avoidance" },

	// Tier 6 Legendaries
	heartOfTheOasis: { name: "Heart of the Oasis", type: "Legendary", tier: 6, anomPenalty: -0.30, hpRegen: 10, immuneBleed: true, weightKg: 0.8, description: "Heals 10 HP/turn, immune to bleed" },
	theCompass: { name: "The Compass", type: "Legendary", tier: 6, anomPenalty: -0.30, passAllAnomalies: true, weightKg: 0.8, description: "Pass all Anomaly Avoidance checks automatically" },
	lucifer: { name: "Lucifer", type: "Legendary", tier: 6, anomPenalty: -0.40, apBonus: 1, physDRBonus: 0.10, anomDRBonus: 0.10, maxHpPenalty: 25, weightKg: 0.8, description: "+1 AP, +10% Phys/Anom-DR, Max HP -25" },
	theBlackStar: { name: "The Black Star (Awakened)", type: "Legendary", tier: 6, anomPenalty: -0.35, bypassPhysDR: 0.30, killRefundAp: true, carryWeightBonus: -10, weightKg: 0.8, description: "Bypasses 30% Phys-DR, kills refund 1 AP, Carry -10kg" },
};

const ARMOR_DB = {
	tier1: {
		LeatherJacket: { name: 'Leather Jacket', physDR: 0.1, anomDR: 0.05, beltSlots: 1, modSlots: 1, mp: 4 },
		RaiderJacket: { name: 'Raider Jacket', physDR: 0.1, anomDR: 0.1, beltSlots: 1, modSlots: 1, mp: 4, weightKg: 5 },
		HeavyTrenchcoat: { name: 'Heavy Trenchcoat', physDR: 0.15, anomDR: 0.1, beltSlots: 2, modSlots: 1, mp: 4 },
		CSNoviceSuit: { name: 'CS Novice Suit', physDR: 0.12, anomDR: 0.2, beltSlots: 2, modSlots: 1, mp: 4 },
		ScrapPlatedVest: { name: 'Scrap-Plated Vest', physDR: 0.2, anomDR: 0.05, beltSlots: 0, modSlots: 1, mp: 3 },
	},
	tier2: {
		WindOfLiberty: { name: 'Wind of Liberty', physDR: 0.15, anomDR: 0.25, beltSlots: 3, modSlots: 2, mp: 4 },
		CS1Recon: { name: 'CS-1 Recon', physDR: 0.2, anomDR: 0.3, beltSlots: 3, modSlots: 2, mp: 4 },
		MercLight: { name: 'Merc Light', physDR: 0.2, anomDR: 0.15, beltSlots: 2, modSlots: 2, mp: 4 },
		SunriseSuit: { name: 'Sunrise Suit', physDR: 0.25, anomDR: 0.25, beltSlots: 2, modSlots: 2, mp: 4 },
		RaiderStitchedCoat: { name: 'Raider Stitched Coat', physDR: 0.25, anomDR: 0.15, beltSlots: 1, modSlots: 2, mp: 4 },
		PS5MUniversal: { name: 'PS5-M Universal', physDR: 0.3, anomDR: 0.1, beltSlots: 1, modSlots: 2, mp: 4 },
		NBCSuit: { name: 'NBC Suit', physDR: 0.25, anomDR: 0.5, beltSlots: 1, modSlots: 1, mp: 3, note: 'Gas Hood' },
		ObeliskPatrol: { name: 'Obelisk Patrol', physDR: 0.35, anomDR: 0.4, beltSlots: 1, modSlots: 1, mp: 3 },
	},
	tier3: {
		SSP99Ecologist: { name: 'SSP-99 Ecologist', physDR: 0.1, anomDR: 0.7, beltSlots: 4, modSlots: 1, mp: 4, immuneToToxic: true },
		IZCScout: { name: 'IZC Scout', physDR: 0.25, anomDR: 0.3, beltSlots: 3, modSlots: 2, mp: 4 },
		SEVASuit: { name: 'SEVA Suit', physDR: 0.3, anomDR: 0.8, beltSlots: 3, modSlots: 3, mp: 4, note: 'Integrated Thermal' },
		GuardianOfLiberty: { name: 'Guardian of Liberty', physDR: 0.35, anomDR: 0.35, beltSlots: 3, modSlots: 2, mp: 4 },
		MercACEBase: { name: 'Merc ACE Base', physDR: 0.35, anomDR: 0.3, beltSlots: 3, modSlots: 3, mp: 4 },
		ObeliskScientific: { name: 'Obelisk Scientific', physDR: 0.35, anomDR: 0.6, beltSlots: 2, modSlots: 2, mp: 4 },
		PSZ9dSentinel: { name: 'PSZ-9d Sentinel', physDR: 0.45, anomDR: 0.15, beltSlots: 1, modSlots: 2, mp: 3 },
		Berill5M: { name: 'Berill-5M', physDR: 0.5, anomDR: 0.15, beltSlots: 1, modSlots: 2, mp: 3 },
		RaiderVeteranCoat: { name: 'Raider Veteran Coat', physDR: 0.35, anomDR: 0.2, beltSlots: 2, modSlots: 2, mp: 4 },
	},
	tier4: {
		SSP99MEmerald: { name: 'SSP-99M Emerald', physDR: 0.2, anomDR: 0.8, beltSlots: 5, modSlots: 2, mp: 4 },
		CS3aPathfinder: { name: 'CS-3a Pathfinder', physDR: 0.3, anomDR: 0.6, beltSlots: 4, modSlots: 3, mp: 4 },
		MercACEScientific: { name: 'Merc ACE Scientific', physDR: 0.4, anomDR: 0.45, beltSlots: 4, modSlots: 3, mp: 4 },
		SentinelVanguard: { name: 'Sentinel Vanguard', physDR: 0.45, anomDR: 0.3, beltSlots: 2, modSlots: 3, mp: 4 },
		IZCOperative: { name: 'IZC Operative', physDR: 0.42, anomDR: 0.35, beltSlots: 3, modSlots: 3, mp: 4 },
		CartelRadSuit: { name: 'Cartel Rad-Suit', physDR: 0.4, anomDR: 0.65, beltSlots: 4, modSlots: 2, mp: 4 },
		BulatSkat9M: { name: 'Bulat/Skat-9M', physDR: 0.55, anomDR: 0.4, beltSlots: 2, modSlots: 3, mp: 3, immuneToCrits: true },
		ProtoExoskeleton: { name: 'Proto-Exoskeleton', physDR: 0.6, anomDR: 0.2, beltSlots: 2, modSlots: 2, mp: 3, weightKg: 20 },
		ObeliskHeavy: { name: 'Obelisk Heavy', physDR: 0.62, anomDR: 0.8, beltSlots: 1, modSlots: 2, mp: 3 },
		RaiderBossCoat: { name: 'Raider Boss Coat', physDR: 0.45, anomDR: 0.25, beltSlots: 3, modSlots: 2, mp: 4 },
	},
	tier5: {
		RadiantSEVA: { name: 'Radiant SEVA', physDR: 0.5, anomDR: 0.8, beltSlots: 4, modSlots: 3, mp: 4, anomalyAdvantage: true },
		LiberatorExoskeleton: { name: 'Liberator Exoskeleton', physDR: 0.65, anomDR: 0.35, beltSlots: 2, modSlots: 3, mp: 3 },
		WandererExoskeleton: { name: 'Wanderer Exoskeleton', physDR: 0.7, anomDR: 0.25, beltSlots: 2, modSlots: 2, mp: 2, weightKg: 40, immuneToProne: true },
		ObeliskExoskeleton: { name: 'Obelisk Exoskeleton', physDR: 0.75, anomDR: 0.9, beltSlots: 1, modSlots: 2, mp: 2, weightKg: 40, immuneToProne: true },
		SentinelNosorog: { name: 'Sentinel Nosorog', physDR: 0.85, anomDR: 0.2, beltSlots: 1, modSlots: 2, mp: 2, weightKg: 50, halvesAPDamage: true },
	},
};

const MUTANT_DB = {
	tier1: {
		BlindMaw: { name: 'Blind Maw', hp: 40, physDR: 0.05, anomDR: 0.05, ap: 4, mp: 5, ac: 11, attackDamage: 8, agilityMod: 1, behavior: 'pack', packTactics: true },
		FleshStalker: { name: 'Flesh Stalker', hp: 45, physDR: 0.1, anomDR: 0.1, ap: 4, mp: 4, ac: 11, attackDamage: 9, agilityMod: 0, behavior: 'pack', packTactics: true, toxicBite: true },
		RotSwarm: { name: 'Rot Swarm', hp: 30, physDR: 0.0, anomDR: 0.1, ap: 4, mp: 6, ac: 10, attackDamage: 6, agilityMod: 2, behavior: 'swarm', packTactics: true },
	},
	tier2: {
		VeilStalker: { name: 'Veil Stalker', hp: 60, physDR: 0.15, anomDR: 0.2, ap: 4, mp: 5, ac: 12, attackDamage: 11, agilityMod: 1, behavior: 'ambush', activeCamouflage: true, throatLacerationChance: 0.25, panicThreshold: 0.3 },
	},
	tier3: {
		AlphaStalker: { name: 'Alpha Stalker', hp: 85, physDR: 0.25, anomDR: 0.25, ap: 5, mp: 5, ac: 13, attackDamage: 16, agilityMod: 2, behavior: 'ambush', activeCamouflage: true, throatLacerationChance: 0.4, armorPierce: 0.2, panicThreshold: 0.2 },
		MindWeaver: { name: 'Mind Weaver', hp: 85, physDR: 0.2, anomDR: 0.3, ap: 5, mp: 4, ac: 13, attackDamage: 10, agilityMod: 2, behavior: 'ranged', psiBlast: true, panicThreshold: 0.2 },
	},
	tier4: {
		BlightBrute: { name: 'Blight Brute', hp: 120, physDR: 0.35, anomDR: 0.25, ap: 4, mp: 3, ac: 14, attackDamage: 20, agilityMod: -1, behavior: 'berserk', groundSlam: true, panicThreshold: 0.1 },
		DreadStalker: { name: 'Dread Stalker', hp: 130, physDR: 0.3, anomDR: 0.3, ap: 6, mp: 6, ac: 14, attackDamage: 22, agilityMod: 2, behavior: 'berserk', triplePounce: true },
	},
	tier5: {
		VoidWeaver: { name: 'Void Weaver', hp: 140, physDR: 0.3, anomDR: 0.6, ap: 6, mp: 5, ac: 15, attackDamage: 25, agilityMod: 3, behavior: 'ranged', activeCamouflage: true, neuralOverload: true },
	},
};

// database.js - Handcrafted Tactical Map Layouts
//
// Optional authored terrain for the tactical grid, keyed by MACRO_MAP_DB zone id. If a zone
// has no entry here (the common case for now), the game falls back to the existing random
// obstacle scatter — nothing needs an authored layout to keep working.
//
// Format: { tiles: [ [rowOfTileStrings...], ... ] }
//   - tiles must be exactly GRID_HEIGHT rows of exactly GRID_WIDTH strings each
//     (currently 24 rows x 32 columns, i.e. canvas 800x600 at 25px tiles).
//   - valid tile strings: 'Empty', 'Solid', 'ScatterCover'
//   - if dimensions don't match, the game logs a warning and falls back to procedural terrain
//     for that encounter rather than crashing.
//
// Hand-authoring a 32x24 grid by typing strings is tedious — a small in-browser map editor
// (paint tiles on a grid, export this exact JSON shape) is the intended way to fill this in.
const MAP_LAYOUTS = {
  // Example (disabled until uncommented + verified 32 wide x 24 tall):
  // perimeter: {
  //   tiles: [
  //     ['Empty', 'Empty', 'Solid', /* ...32 total... */],
  //     /* ...24 total rows... */
  //   ],
  // },
};

// database.js - Macro Map Network & Hidden Sub-Nodes
const MACRO_MAP_DB = [
    // Lower Tier (T1)
    { id: "perimeter", name: "The Perimeter", tier: 1, baseHazardModifier: 0, connectedZones: ["marshes", "smugglers_run"], allowedFactions: ["Rookie", "Raiders"], hiddenConnections: ["secret_cave"] },
    { id: "marshes", name: "Toxic Marshes", tier: 1, baseHazardModifier: 0, connectedZones: ["perimeter", "scrapyard"], allowedFactions: ["Rookie", "Raiders"] },
    { id: "smugglers_run", name: "Smuggler's Run", tier: 1, baseHazardModifier: 0, connectedZones: ["perimeter", "industrial_basin"], allowedFactions: ["Rookie", "Raiders"] },

    // Low-Mid Tier (T2)
    { id: "scrapyard", name: "The Scrapyard", tier: 2, baseHazardModifier: 1, connectedZones: ["marshes", "industrial_basin", "black_valley"], allowedFactions: ["Raiders", "Stalker"] },
    { id: "industrial_basin", name: "Industrial Basin", tier: 2, baseHazardModifier: 1, connectedZones: ["smugglers_run", "scrapyard"], allowedFactions: ["Stalker", "Garrison"], hiddenConnections: ["secret_lab_alpha"] },
    { id: "black_valley", name: "Black Valley", tier: 2, baseHazardModifier: 1, connectedZones: ["scrapyard", "scavengers_hub"], allowedFactions: ["Raiders", "Liberators"] },

    // Middle Tier (T3)
    { id: "scavengers_hub", name: "Scavenger's Hub", tier: 3, baseHazardModifier: 0, connectedZones: ["black_valley", "rail_yards", "dried_lake"], allowedFactions: ["Sentinels", "Stalker"], isSafeZone: true },
    { id: "rail_yards", name: "The Rail-Yards", tier: 3, baseHazardModifier: 2, connectedZones: ["scavengers_hub", "vanguard_barracks"], allowedFactions: ["Contractors", "Sentinels"], hiddenConnections: ["maintenance_tunnels"] },
    { id: "dried_lake", name: "Dried Lake Sub-Station", tier: 3, baseHazardModifier: 2, connectedZones: ["scavengers_hub", "dead_city"], allowedFactions: ["Ecologist", "Zombie"], hiddenConnections: ["sub_station_depths"] },

    // High-Mid Tier (T4)
    { id: "vanguard_barracks", name: "Vanguard Barracks", tier: 4, baseHazardModifier: 3, connectedZones: ["rail_yards", "red_forest"], allowedFactions: ["Liberators", "Sentinels"] },
    { id: "dead_city", name: "Ghost Town", tier: 4, baseHazardModifier: 3, connectedZones: ["dried_lake", "red_forest"], allowedFactions: ["Contractors", "Raiders"], hiddenConnections: ["secret_lab_beta"] },
    { id: "red_forest", name: "Crimson Woods", tier: 4, baseHazardModifier: 3, connectedZones: ["vanguard_barracks", "dead_city", "quarry_basin"], allowedFactions: ["Obelisk", "Mutant"], hiddenConnections: ["deep_caverns"] },

    // High Tier (T5)
    { id: "quarry_basin", name: "Quarry Basin", tier: 5, baseHazardModifier: 4, connectedZones: ["red_forest", "ship_graveyard", "antenna_grid"], allowedFactions: ["Contractors", "Obelisk"], hiddenConnections: ["underground_labyrinth"] },
    { id: "ship_graveyard", name: "Ship Graveyard", tier: 5, baseHazardModifier: 4, connectedZones: ["quarry_basin", "antenna_grid"], allowedFactions: ["Stalker", "Raiders"] },
    { id: "antenna_grid", name: "The Antenna Grid", tier: 5, baseHazardModifier: 4, connectedZones: ["quarry_basin", "ship_graveyard", "abandoned_city"], allowedFactions: ["Obelisk", "Zombie"], hiddenConnections: ["secret_lab_gamma"] },

    // Extreme Tier (T6)
    { id: "abandoned_city", name: "Abandoned City", tier: 6, baseHazardModifier: 5, connectedZones: ["antenna_grid", "outskirts", "hospital"], allowedFactions: ["Obelisk", "Garrison"], hiddenConnections: ["underground_bunker"] },
    { id: "outskirts", name: "Anomalous Epicenter", tier: 6, baseHazardModifier: 5, connectedZones: ["abandoned_city"], allowedFactions: ["Obelisk"] },
    { id: "hospital", name: "The Siege Ward", tier: 6, baseHazardModifier: 5, connectedZones: ["abandoned_city", "reactor_core"], allowedFactions: ["Obelisk", "Garrison"], hiddenConnections: ["siege_catacombs"] },

    // Certain Death (T7)
    { id: "reactor_core", name: "The Reactor Core", tier: 7, baseHazardModifier: 6, connectedZones: ["hospital"], allowedFactions: ["Obelisk"] },

    // Hidden Sub-Nodes
    { id: "secret_cave", name: "Secret Cave Area", tier: 1, baseHazardModifier: 1, connectedZones: ["perimeter"], accessCondition: { requiresCheck: "Perception", DC: 14 } },
    { id: "secret_lab_alpha", name: "Secret Lab Alpha", tier: 2, baseHazardModifier: 2, connectedZones: ["industrial_basin"], accessCondition: { requiresCheck: "Perception", DC: 15 } },
    { id: "sub_station_depths", name: "Sub-Station Depths", tier: 3, baseHazardModifier: 3, connectedZones: ["dried_lake"], accessCondition: { requiresCheck: "Perception", DC: 16 } },
    { id: "maintenance_tunnels", name: "Maintenance Tunnels", tier: 3, baseHazardModifier: 3, connectedZones: ["rail_yards"], accessCondition: { requiresCheck: "Perception", DC: 15 } },
    { id: "secret_lab_beta", name: "Secret Lab Beta", tier: 4, baseHazardModifier: 4, connectedZones: ["dead_city"], accessCondition: { requiresCheck: "Perception", DC: 17 } },
    { id: "deep_caverns", name: "Deep Caverns", tier: 4, baseHazardModifier: 4, connectedZones: ["red_forest"], accessCondition: { requiresCheck: "Perception", DC: 16 } },
    { id: "underground_labyrinth", name: "Underground Labyrinth", tier: 5, baseHazardModifier: 5, connectedZones: ["quarry_basin"], accessCondition: { requiresCheck: "Perception", DC: 18 } },
    { id: "secret_lab_gamma", name: "Secret Lab Gamma", tier: 5, baseHazardModifier: 5, connectedZones: ["antenna_grid"], accessCondition: { requiresCheck: "Perception", DC: 18 } },
    { id: "underground_bunker", name: "Underground Bunker", tier: 6, baseHazardModifier: 6, connectedZones: ["abandoned_city"], accessCondition: { requiresCheck: "Perception", DC: 19 } },
    { id: "siege_catacombs", name: "Siege Catacombs", tier: 6, baseHazardModifier: 6, connectedZones: ["hospital"], accessCondition: { requiresCheck: "Perception", DC: 19 } }
];

// Advanced Load-time Integrity Validator
function validateMapDatabase() {
    let isValid = true;
    const ids = new Set(MACRO_MAP_DB.map(zone => zone.id));
    const zoneMap = new Map(MACRO_MAP_DB.map(zone => [zone.id, zone]));

    if (ids.size !== MACRO_MAP_DB.length) {
        console.error("FATAL: Duplicate Zone IDs detected in MACRO_MAP_DB.");
        isValid = false;
    }

    MACRO_MAP_DB.forEach(zone => {
        if (zone.tier < 1 || zone.tier > 7) {
            console.error(`FATAL: Zone ${zone.id} has invalid tier ${zone.tier}.`);
            isValid = false;
        }

        // 1. Check existence of standard connectedZones
        if (zone.connectedZones) {
            zone.connectedZones.forEach(targetId => {
                if (!ids.has(targetId)) {
                    console.error(`FATAL: Broken link from ${zone.id} to non-existent zone ${targetId}.`);
                    isValid = false;
                }
            });
        }

        // 2. Check hidden-node consistency (parent references hidden node, hidden node points back)
        if (zone.hiddenConnections) {
            zone.hiddenConnections.forEach(hiddenId => {
                if (!ids.has(hiddenId)) {
                    console.error(`FATAL: Broken hidden link from ${zone.id} to non-existent sub-node ${hiddenId}.`);
                    isValid = false;
                } else {
                    const hiddenNode = zoneMap.get(hiddenId);
                    if (!hiddenNode.connectedZones || !hiddenNode.connectedZones.includes(zone.id)) {
                        console.error(`FATAL: Hidden node ${hiddenId} does not point back to parent ${zone.id} in connectedZones.`);
                        isValid = false;
                    }
                }
            });
        }
    });

    // 3. Check reverse-link symmetry for standard surface mesh nodes
    MACRO_MAP_DB.forEach(zone => {
        if (zone.accessCondition) return; // Skip hidden sub-nodes for standard symmetry checks

        if (zone.connectedZones) {
            zone.connectedZones.forEach(targetId => {
                const targetZone = zoneMap.get(targetId);
                if (targetZone && !targetZone.accessCondition) {
                    if (!targetZone.connectedZones || !targetZone.connectedZones.includes(zone.id)) {
                        console.error(`FATAL: Asymmetric link error: ${zone.id} connects to ${targetId}, but ${targetId} does not link back.`);
                        isValid = false;
                    }
                }
            });
        }
    });

    if (isValid) {
        console.log("Macro Map Database integrity check passed.");
    } else {
        console.error("Macro Map Database integrity check FAILED.");
    }
    return isValid;
}

// Execute validation on initialization
validateMapDatabase();
