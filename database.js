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
	Dart: {
		name: 'Dart',
		effect: "Target's Phys-DR is calculated at 40% value during damage mitigation.",
	},
};

// Medkits grant ablative Temporary HP; stimpacks convert health into Permanent HP.
const CONSUMABLES_DB = {
	basicMedkit: { id: 'basicMedkit', name: 'Basic Medkit', type: 'consumable', healingTemp: 40, apCost: 2, weightKg: 1.0, price: 150, description: 'Grants 40 temporary HP for 4 turns.' },
	militaryMedkit: { id: 'militaryMedkit', name: 'Military Medkit', type: 'consumable', healingTemp: 60, cureBleeding: true, apCost: 2, weightKg: 1.0, price: 300, description: 'Grants 60 temporary HP and stops bleeding.' },
	scientificMedkit: { id: 'scientificMedkit', name: 'Scientific Medkit', type: 'consumable', healingTemp: 80, radiationPurgePercent: 25, apCost: 2, weightKg: 1.0, price: 500, description: 'Grants 80 temporary HP and purges 25% radiation.' },
	basicStimpak: { id: 'basicStimpak', name: 'Basic Stimpack', type: 'consumable', healingPermanent: 20, apCost: 2, weightKg: 0.5, price: 800, description: 'Restores 20 permanent HP.' },
	militaryStimpak: { id: 'militaryStimpak', name: 'Military Stimpack', type: 'consumable', healingPermanent: 40, cureBleeding: true, apCost: 2, weightKg: 0.5, price: 1200, description: 'Restores 40 permanent HP and stops bleeding.' },
	scientificStimpak: { id: 'scientificStimpak', name: 'Scientific Stimpack', type: 'consumable', healingPermanent: 60, radiationPurgePercent: 100, apCost: 2, weightKg: 0.5, price: 1600, description: 'Restores 60 permanent HP and purges all radiation.' },
	bandage: { id: 'bandage', name: 'Bandage', type: 'consumable', healingTemp: 10, cureBleeding: true, apCost: 2, weightKg: 0.2, price: 50, description: 'Grants 10 temporary HP and stops bleeding.' },
	tourniquet: { id: 'tourniquet', name: 'Tourniquet', type: 'consumable', healingTemp: 20, cureBleeding: true, apCost: 2, weightKg: 0.2, price: 50, description: 'Grants 20 temporary HP and stops bleeding.' },
	antiradPill: { id: 'antiradPill', name: 'Antirad Pills', type: 'consumable', radiationPurgePercent: 50, apCost: 2, weightKg: 0.2, price: 50, description: 'Purges 50% of accumulated radiation.' },
	mre: { id: 'mre', name: 'MRE', type: 'consumable', healingPermanent: 10, removesHunger: true, apCost: 2, weightKg: 0.5, price: 50, description: 'Removes hunger and restores 10 permanent HP.' },
	energyDrink: { id: 'energyDrink', name: 'Energy Drink', type: 'consumable', mpRestore: 2, apCost: 2, weightKg: 0.3, price: 50, description: 'Restores 2 MP.' },
};

// Attachments. Max 2 slots per weapon; toHit bonuses are conditional on range in cm.
const ATTACHMENT_DB = {
	Suppressor: { id: 'Suppressor', name: 'Suppressor', silent: true, price: 2000, weightKg: 0.4, description: 'Silent firing. Does not trigger adjacent sector encounters.' },
	RedDot: { id: 'RedDot', name: 'Red Dot Sight', toHit: 1, maxRangeCm: 30, price: 2000, weightKg: 0.2, description: '+1 to attack rolls within 30cm.' },
	Scope4x: { id: 'Scope4x', name: '4x Scope', toHit: 2, minRangeCm: 20, price: 2000, weightKg: 0.6, description: '+2 to attack rolls beyond 20cm.' },
	Scope8x: { id: 'Scope8x', name: '8x Scope', toHit: 3, minRangeCm: 40, disadvantageUnderCm: 10, price: 2000, weightKg: 0.8, description: '+3 beyond 40cm. Disadvantage under 10cm.' },
	ThermalScope: { id: 'ThermalScope', name: 'Thermal Scope', toHit: 2, ignoresObscurants: true, price: 2000, weightKg: 0.8, description: '+2 to attack rolls. Ignores smoke, fog and foliage.' },
	LaserSight: { id: 'LaserSight', name: 'Laser Sight', toHit: 1, price: 2000, weightKg: 0.2, description: '+1 to attack rolls. Stacks with optics.' },
	UBGL: { id: 'UBGL', name: 'UBGL', grenadeLauncher: true, apCost: 2, aoeRadiusCm: 5, damage: 60, price: 2000, weightKg: 1.5, description: 'Fires 40mm grenades. 2 AP, 5cm AoE explosive damage.' },
};

// Number of perk slots unlocked at each stalker rank.
const PERK_SLOTS_BY_RANK = {
	Rookie: 0,
	Experienced: 1,
	Professional: 2,
	Veteran: 3,
	Expert: 4,
	Master: 5,
	Legend: 5,
};

const WEAPON_DB = {
	melee: {
		HuntingKnife: { name: 'Hunting Knife', baseDamage: 20, range: 'Adjacent', weightKg: 0.5, tier: 1, lightBlade: true },
		SpetsnazSwitchblade: { name: 'Spetsnaz Switchblade', baseDamage: 22, range: 'Adjacent', weightKg: 0.5, tier: 2, lightBlade: true },
		TacticalAxe: { name: 'Tactical Axe', baseDamage: 28, range: '3.5cm', weightKg: 1.5, tier: 3 },
		Machete: { name: 'Machete', baseDamage: 30, range: 'Adjacent', weightKg: 1.0, tier: 4 },
	},
	sidearm: {
		PMm: { name: 'PMm', baseDamage: 12, ammoType: '9x18mm', magCapacity: 8, range: '15cm', tier: 1 },
		WalkerP9m: { name: 'Walker P9m', baseDamage: 15, ammoType: '9x19mm', magCapacity: 16, range: '20cm', tier: 2 },
		ColtM1911: { name: 'Colt M1911', baseDamage: 16, ammoType: '.45 ACP', magCapacity: 7, range: '15cm', tier: 2 },
		M1917Revolver: { name: 'M1917 Revolver', baseDamage: 18, ammoType: '.45 ACP', cylinderCapacity: 6, range: '20cm', tier: 1 },
		SP21Gyurza: { name: 'SP-21 Gyurza', baseDamage: 15, ammoType: '9x21mm', magCapacity: 18, range: '20cm', tier: 3, ignorePhysDRPercent: 0.10 },
		FN57: { name: 'FN Five-seveN', baseDamage: 14, ammoType: '5.7x28mm', magCapacity: 20, range: '25cm', tier: 4, ignorePhysDRPercent: 0.10 },
	},
	// Magnum-calibre pistols. They hit like a carbine but cost a full 2 AP a shot,
	// unless the frame tames the recoil (lowBoreAxis).
	handcannon: {
		BlackKite: { name: 'Black Kite', baseDamage: 22, ammoType: '.357 Mag', magCapacity: 9, range: '20cm', tier: 3, highRecoil: true },
		ChiappaRhino: { name: 'Chiappa Rhino', baseDamage: 20, ammoType: '.357 Mag', cylinderCapacity: 6, range: '25cm', tier: 4, lowBoreAxis: true },
		SteppeEagle: { name: 'Steppe Eagle', baseDamage: 25, ammoType: '.44 Mag', magCapacity: 8, range: '20cm', tier: 4, highRecoil: true },
		RSh12: { name: 'RSh-12', baseDamage: 40, ammoType: '12.7x55mm', cylinderCapacity: 5, range: '25cm', tier: 5, ignorePhysDRPercent: 0.20, highRecoil: true },
	},
	smg: {
		SkorpionVz61: { name: 'Skorpion vz. 61', baseDamage: 11, ammoType: '.32 ACP', magCapacity: 20, range: '15cm', tier: 1, automatic: true },
		PP19Bizon: { name: 'PP-19 Bizon', baseDamage: 12, ammoType: '9x18mm', magCapacity: 64, range: '20cm', tier: 2, automatic: true },
		Viper5: { name: 'Viper 5 (MP5)', baseDamage: 14, ammoType: '9x19mm', magCapacity: 30, range: '25cm', tier: 3, automatic: true },
		UMP45: { name: 'UMP-45', baseDamage: 16, ammoType: '.45 ACP', magCapacity: 25, range: '20cm', tier: 3, automatic: true },
		MP7: { name: 'MP7', baseDamage: 13, ammoType: '4.6x30mm', magCapacity: 40, range: '25cm', tier: 4, ignorePhysDRPercent: 0.10, automatic: true },
	},
	shotgun: {
		SawedOffTOZ66: { name: 'Sawed-off TOZ-66', baseDamage: 35, ammoType: '12g', actionType: 'Break', magCapacity: 2, range: '10cm', tier: 1 },
		Winchester1887: { name: 'Winchester 1887', baseDamage: 32, ammoType: '12g', magCapacity: 5, range: '15cm', tier: 2 },
		Chaser13: { name: 'Chaser 13', baseDamage: 30, ammoType: '12g', magCapacity: 6, range: '15cm', tier: 2 },
		Remington870: { name: 'Remington 870', baseDamage: 30, ammoType: '12g', magCapacity: 7, range: '15cm', tier: 2 },
		Mossberg590: { name: 'Mossberg 590', baseDamage: 30, ammoType: '12g', magCapacity: 8, range: '15cm', tier: 3 },
		TOZ34: { name: 'TOZ-34', baseDamage: 35, ammoType: '12g', actionType: 'Break', magCapacity: 2, range: '20cm', tier: 3 },
		Protecta: { name: 'Protecta', baseDamage: 28, ammoType: '12g', cylinderCapacity: 12, range: '15cm', tier: 4, reloadApCost: 2 },
		SPSA14: { name: 'SPSA14', baseDamage: 30, ammoType: '12g', magCapacity: 8, range: '15cm', tier: 4, automatic: true },
		Saiga12: { name: 'Saiga-12', baseDamage: 28, ammoType: '12g', magCapacity: 10, range: '15cm', tier: 4, magFed: true, automatic: true },
		Vepr12: { name: 'Vepr-12', baseDamage: 28, ammoType: '12g', magCapacity: 10, range: '20cm', tier: 4, magFed: true, automatic: true },
	},
	assault: {
		AKS74U: { name: 'AKS-74U', baseDamage: 18, ammoType: '5.45x39mm', magCapacity: 30, range: '30cm', tier: 1, automatic: true },
		SR3MVikhr: { name: 'SR-3M Vikhr', baseDamage: 26, ammoType: '9x39mm', magCapacity: 30, range: '25cm', tier: 2, automatic: true },
		AK74: { name: 'AK-74', baseDamage: 22, ammoType: '5.45x39mm', magCapacity: 30, range: '40cm', tier: 2, automatic: true },
		AKM: { name: 'AKM', baseDamage: 25, ammoType: '7.62x39mm', magCapacity: 30, range: '40cm', tier: 2, automatic: true },
		VLA_ASVal: { name: 'VLA (AS Val)', baseDamage: 28, ammoType: '9x39mm', magCapacity: 20, range: '35cm', tier: 3, innateSuppressor: true, automatic: true },
		TRs301: { name: 'TRs-301', baseDamage: 24, ammoType: '5.56x45mm', magCapacity: 30, range: '45cm', tier: 3, automatic: true },
		G36K: { name: 'G36K', baseDamage: 24, ammoType: '5.56x45mm', magCapacity: 30, range: '45cm', tier: 3, automatic: true },
		AK103: { name: 'AK-103', baseDamage: 25, ammoType: '7.62x39mm', magCapacity: 30, range: '45cm', tier: 3, automatic: true },
		IL86: { name: 'IL86 (L85A1)', baseDamage: 24, ammoType: '5.56x45mm', magCapacity: 30, range: '45cm', tier: 4, automatic: true },
		AK74MONOLITH: { name: 'AK-74 MONOLITH', baseDamage: 22, ammoType: '5.45x39mm', magCapacity: 30, range: '45cm', tier: 4, preAttached: ['Laser','Red Dot'], automatic: true },
		// Hyperburst: two rounds land before recoil is felt, so no Disadvantage.
		AN94: { name: 'AN-94 Abakan', baseDamage: 22, ammoType: '5.45x39mm', magCapacity: 30, range: '45cm', tier: 4, hyperburst: true, hyperburstRounds: 2, automatic: true },
		FT200M: { name: 'FT-200M (F2000)', baseDamage: 26, ammoType: '5.56x45mm', magCapacity: 30, range: '50cm', tier: 5, automatic: true },
		FN_FAL: { name: 'FN FAL', baseDamage: 30, ammoType: '7.62x51mm', magCapacity: 20, range: '50cm', tier: 4, automatic: true },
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
		M249SAW: { name: 'M249 SAW', baseDamage: 22, ammoType: '5.56x45mm', magCapacity: 200, range: '40cm', tier: 3, maxMpWhileHeld: 2, automatic: true },
		RPD: { name: 'RPD', baseDamage: 24, ammoType: '7.62x39mm', magCapacity: 100, range: '40cm', tier: 3, maxMpWhileHeld: 2, automatic: true },
		RP74_PKM: { name: 'RP-74 (PKM)', baseDamage: 28, ammoType: '7.62x54mmR', magCapacity: 100, range: '45cm', tier: 4, maxMpWhileHeld: 2, automatic: true },
		PKP_Pecheneg: { name: 'PKP Pecheneg', baseDamage: 28, ammoType: '7.62x54mmR', magCapacity: 100, range: '50cm', tier: 4, maxMpWhileHeld: 2, immuneToBurstJams: true, automatic: true },
		PKP_Pecheneg_Zulu: { name: 'PKP Pecheneg Zulu', baseDamage: 28, ammoType: '7.62x54mmR', magCapacity: 100, range: '50cm', tier: 5, maxMpWhileHeld: 2, preAttached: ['4x Scope','Laser'], automatic: true },
	},
};

// physDRAdd / anomDRAdd are percentage points added to the suit's DR.
// vsAttacker / vsAnomalyTypes restrict a mod to a specific damage source.
const ARMOR_MOD_DB = {
  KevlarWeave: { name: 'Kevlar Weave', physDRAdd: 0.10, description: '+10% Phys-DR' },
  CeramicPlates: { name: 'Ceramic Plates', physDRAdd: 0.20, description: '+20% Phys-DR' },
  TreatedMutantHide: { name: 'Treated Mutant Hide', physDRAdd: 0.15, vsAttacker: 'mutant', description: '+15% Phys-DR vs mutants' },
  TitaniumGrid: { name: 'Titanium Grid', physDRAdd: 0.15, mpModifier: -1, description: '+15% Phys-DR, -1 MP' },
  LeadLinedFabric: { name: 'Lead-Lined Fabric', anomDRAdd: 0.30, vsAnomalyTypes: ['Rad', 'Chem'], description: '+30% Anom-DR vs Rad/Chem' },
  AsbestosCoating: { name: 'Asbestos Coating', anomDRAdd: 0.30, vsAnomalyTypes: ['Burn'], description: '+30% Anom-DR vs Burn' },
  FaradayMesh: { name: 'Faraday Mesh', anomDRAdd: 0.30, vsAnomalyTypes: ['Electro'], description: '+30% Anom-DR vs Electro' },
  PsiStimulatorEarpiece: { name: 'Psi-Stimulator Earpiece', anomDRAdd: 0.20, vsAnomalyTypes: ['Psi'], description: '+20% Anom-DR vs Psi' },
  ArtifactPouch: { name: 'Artifact Pouch', beltSlotBonus: 1, description: '+1 Belt Slot' },
  Servomotors: { name: 'Servomotors', carryCapacityBonus: 10, description: '+10kg carry capacity' },
  AdvancedHydraulics: { name: 'Advanced Hydraulics', carryCapacityBonus: 20, description: '+20kg carry capacity, cancels heavy armor MP penalty' },
  AutoInjector: { name: 'Auto-Injector', medicalApCost: 1, description: 'Medical items cost 1 AP' },
  ClosedBreathing: { name: 'Closed-Breathing', immuneToToxic: true, description: 'Immune to toxic gas and radiation pockets' }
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
    drCategory: 'Burn',
    effects: { burn: true },
    description: 'Burner anomaly that deals raw anomalous damage on failure.'
  },
  Electro: {
    name: 'Electro',
    dc: 14,
    damage: 60,
    anomalyType: 'Electro',
    damageKind: 'Anom',
    drCategory: 'Electro',
    effects: { apDrain: 2 },
    description: 'Electro anomaly that drains AP on failure.'
  },
  FruitPunch: {
    name: 'Fruit Punch',
    dc: 11,
    damage: 30,
    anomalyType: 'Fruit Punch',
    damageKind: 'Anom',
    drCategory: 'Chem',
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
    drCategory: 'Rad',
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

// category is used to group perks in the character panel.
// activeAction: true marks perks that add their own button to the combat panel.
const PERK_DB = {
  // Sniper / DMR
  MarksmansFocus: { name: "Marksman's Focus", category: 'Sniper', description: '+2 to attack rolls with sniper rifles.' },
  HighVelocityImpact: { name: 'High-Velocity Impact', category: 'Sniper', description: 'Sniper shots beyond 30cm ignore an extra 20% Phys-DR.' },
  Overwatch: { name: 'Overwatch', category: 'Sniper', description: 'Hold the weapon\'s shot cost in AP for a reaction shot when an enemy enters line of sight.', activeAction: true },

  // Assault rifles
  RecoilControl: { name: 'Recoil Control', category: 'Assault Rifles', description: 'Burst fire loses Disadvantage.' },
  ControlledTaps: { name: 'Controlled Taps', category: 'Assault Rifles', description: 'Regain 1 AP on attack rolls of natural 15+.' },
  SuppressiveFire: { name: 'Suppressive Fire', category: 'Assault Rifles', description: '3 AP, 10cm AoE. Targets fail an Agility check or lose 2 AP.', activeAction: true },

  // SMG
  BulletHose: { name: 'Bullet Hose', category: 'SMG', description: 'SMG bursts within 10cm lose Disadvantage.' },
  RunAndGun: { name: 'Run and Gun', category: 'SMG', description: 'Spend 2 AP to move 2 MP and shoot mid-stride.', activeAction: true },
  HitAndRun: { name: 'Hit and Run', category: 'SMG', description: 'Gain 1 free MP after attacking.' },

  // HMG
  Entrenched: { name: 'Entrenched', category: 'HMG', description: '+20% frontal Phys-DR if no MP was used this turn.' },
  Shredder: { name: 'Shredder', category: 'HMG', description: 'Burst fire rolls with Advantage at double ammo cost.' },
  WalkingTank: { name: 'Walking Tank', category: 'HMG', description: 'Ignores heavy machinegun movement penalties.' },

  // Shotguns
  Breacher: { name: 'Breacher', category: 'Shotguns', description: '+4 raw damage to targets within 10cm.' },
  BuckshotSpread: { name: 'Buckshot Spread', category: 'Shotguns', description: 'A single shot also hits one adjacent target.' },
  StaggeringBlast: { name: 'Staggering Blast', category: 'Shotguns', description: 'Hits within 10cm drain 2 MP from the target.' },

  // Sidearms & hand cannons
  QuickDraw: { name: 'Quick-Draw', category: 'Sidearms', description: 'Swapping weapons costs 0 AP.' },
  DoubleTap: { name: 'Double Tap', category: 'Sidearms', description: 'Once per turn, fire twice for one AP less than two separate shots (1 AP with a sidearm, 3 AP with a hand cannon).', activeAction: true },
  PointBlankExecution: { name: 'Point-Blank Execution', category: 'Sidearms', description: 'Adjacent attacks bypass scatter cover DR.' },

  // Melee
  BladeDancer: { name: 'Blade Dancer', category: 'Melee', description: 'Light blades (knife, switchblade) cost 1 AP a swing.' },
  SilentTakedown: { name: 'Silent Takedown', category: 'Melee', description: 'Melee attacks on unaware or fleeing targets hit automatically, deal +50% damage and ignore half the target\'s Phys-DR.' },
  DesperateParry: { name: 'Desperate Parry', category: 'Melee', description: '1 AP reaction. Agility check to negate incoming melee damage.' },

  // Action, economy & survival
  CombatMedic: { name: 'Combat Medic', category: 'Survival', description: 'Medkits and stimpacks cost 1 AP and restore +20 HP.' },
  QuickHands: { name: 'Quick Hands', category: 'Survival', description: 'First reload each combat costs 0 AP.' },
  Gunsmith: { name: 'Gunsmith', category: 'Survival', description: 'Clearing a jam costs 0 AP.' },
  Sprinter: { name: 'Sprinter', category: 'Survival', description: 'Sprint grants +6 MP instead of +4.' },
  TacticalReposition: { name: 'Tactical Reposition', category: 'Survival', description: 'Gain 1 free MP per turn, usable only to reach 2D cover.' },
  AdrenalineSurge: { name: 'Adrenaline Surge', category: 'Survival', description: 'Gain 1 AP once per combat when HP drops below 30.' },
  Vault: { name: 'Vault', category: 'Survival', description: 'Moving over low scatter cover costs 0 MP.' },
  PackMule: { name: 'Pack Mule', category: 'Survival', description: 'Base carry capacity increases to 50 kg.' },
  IronStomach: { name: 'Iron Stomach', category: 'Survival', description: 'Food and water remove double fatigue.' },
  AnomalyWhisperer: { name: 'Anomaly Whisperer', category: 'Survival', description: '+2 to anomaly avoidance checks.' },
  Scavenger: { name: 'Scavenger', category: 'Survival', description: 'Recover one extra unit from every loot cache.' },
  IronWill: { name: 'Iron Will', category: 'Survival', description: 'Temporary HP lasts 8 turns instead of 4.' },
  ArtifactHandler: { name: 'Artifact Handler', category: 'Survival', description: 'Artifact Anom-DR penalties are halved.' },
  FieldTechnician: { name: 'Field Technician', category: 'Survival', description: 'Install mods or swap attachments for 0 AP mid-combat.' },
  Haggler: { name: 'Haggler', category: 'Survival', description: '20% better prices when buying and selling.' },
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
	droplets: { name: "Droplets", type: "Thermal", tier: 1, anomPenalty: -0.05, bleedReduction: 1, weightKg: 0.5, description: "Reduces bleed damage by 1 per turn" },
	stoneBlood: { name: "Stone Blood", type: "Thermal", tier: 2, anomPenalty: -0.10, bleedReduction: 3, weightKg: 0.5, description: "Reduces bleed damage by 3 per turn" },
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
		BanditJacket: { name: 'Bandit Jacket', physDR: 0.1, anomDR: 0.1, beltSlots: 1, modSlots: 1, mp: 4, weightKg: 5 },
		HeavyTrenchcoat: { name: 'Heavy Trenchcoat', physDR: 0.15, anomDR: 0.1, beltSlots: 2, modSlots: 1, mp: 4 },
		CSNoviceSuit: { name: 'CS Novice Suit', physDR: 0.12, anomDR: 0.2, beltSlots: 2, modSlots: 1, mp: 4 },
		ScrapPlatedVest: { name: 'Scrap-Plated Vest', physDR: 0.2, anomDR: 0.05, beltSlots: 0, modSlots: 1, mp: 3 },
	},
	tier2: {
		WindOfFreedom: { name: 'Wind of Freedom', physDR: 0.15, anomDR: 0.25, beltSlots: 3, modSlots: 2, mp: 4 },
		CS1Recon: { name: 'CS-1 Recon', physDR: 0.2, anomDR: 0.3, beltSlots: 3, modSlots: 2, mp: 4 },
		MercLight: { name: 'Merc Light', physDR: 0.2, anomDR: 0.15, beltSlots: 2, modSlots: 2, mp: 4 },
		SunriseSuit: { name: 'Sunrise Suit', physDR: 0.25, anomDR: 0.25, beltSlots: 2, modSlots: 2, mp: 4 },
		BanditStitchedCoat: { name: 'Bandit Stitched Coat', physDR: 0.25, anomDR: 0.15, beltSlots: 1, modSlots: 2, mp: 4 },
		PS5MUniversal: { name: 'PS5-M Universal', physDR: 0.3, anomDR: 0.1, beltSlots: 1, modSlots: 2, mp: 4 },
		NBCSuit: { name: 'NBC Suit', physDR: 0.25, anomDR: 0.5, beltSlots: 1, modSlots: 1, mp: 3, note: 'Gas Hood' },
		MonolithPatrol: { name: 'Monolith Patrol', physDR: 0.35, anomDR: 0.4, beltSlots: 1, modSlots: 1, mp: 3 },
	},
	tier3: {
		SSP99Ecologist: { name: 'SSP-99 Ecologist', physDR: 0.1, anomDR: 0.7, beltSlots: 4, modSlots: 1, mp: 4, immuneToToxic: true },
		UNISGScout: { name: 'UNISG Scout', physDR: 0.25, anomDR: 0.3, beltSlots: 3, modSlots: 2, mp: 4 },
		SEVASuit: { name: 'SEVA Suit', physDR: 0.3, anomDR: 0.8, beltSlots: 3, modSlots: 3, mp: 4, note: 'Integrated Thermal' },
		GuardianOfFreedom: { name: 'Guardian of Freedom', physDR: 0.35, anomDR: 0.35, beltSlots: 3, modSlots: 2, mp: 4 },
		MercACEBase: { name: 'Merc ACE Base', physDR: 0.35, anomDR: 0.3, beltSlots: 3, modSlots: 3, mp: 4 },
		MonolithScientific: { name: 'Monolith Scientific', physDR: 0.35, anomDR: 0.6, beltSlots: 2, modSlots: 2, mp: 4 },
		PSZ9dDuty: { name: 'PSZ-9d Duty', physDR: 0.45, anomDR: 0.15, beltSlots: 1, modSlots: 2, mp: 3 },
		Berill5M: { name: 'Berill-5M', physDR: 0.5, anomDR: 0.15, beltSlots: 1, modSlots: 2, mp: 3 },
		BanditVeteranCoat: { name: 'Bandit Veteran Coat', physDR: 0.35, anomDR: 0.2, beltSlots: 2, modSlots: 2, mp: 4 },
	},
	tier4: {
		SSP99MEmerald: { name: 'SSP-99M Emerald', physDR: 0.2, anomDR: 0.8, beltSlots: 5, modSlots: 2, mp: 4 },
		CS3aPathfinder: { name: 'CS-3a Pathfinder', physDR: 0.3, anomDR: 0.6, beltSlots: 4, modSlots: 3, mp: 4 },
		MercACEScientific: { name: 'Merc ACE Scientific', physDR: 0.4, anomDR: 0.45, beltSlots: 4, modSlots: 3, mp: 4 },
		DutyVanguard: { name: 'Duty Vanguard', physDR: 0.45, anomDR: 0.3, beltSlots: 2, modSlots: 3, mp: 4 },
		UNISGOperative: { name: 'UNISG Operative', physDR: 0.42, anomDR: 0.35, beltSlots: 3, modSlots: 3, mp: 4 },
		SinRadSuit: { name: 'Sin Rad-Suit', physDR: 0.4, anomDR: 0.65, beltSlots: 4, modSlots: 2, mp: 4 },
		BulatSkat9M: { name: 'Bulat/Skat-9M', physDR: 0.55, anomDR: 0.4, beltSlots: 2, modSlots: 3, mp: 3, immuneToCrits: true },
		ProtoExoskeleton: { name: 'Proto-Exoskeleton', physDR: 0.6, anomDR: 0.2, beltSlots: 2, modSlots: 2, mp: 3, weightKg: 20 },
		MonolithHeavy: { name: 'Monolith Heavy', physDR: 0.62, anomDR: 0.8, beltSlots: 1, modSlots: 2, mp: 3 },
		BanditBossCoat: { name: 'Bandit Boss Coat', physDR: 0.45, anomDR: 0.25, beltSlots: 3, modSlots: 2, mp: 4 },
	},
	tier5: {
		RadiantSEVA: { name: 'Radiant SEVA', physDR: 0.5, anomDR: 0.8, beltSlots: 4, modSlots: 3, mp: 4, anomalyAdvantage: true },
		FreedomExoskeleton: { name: 'Freedom Exoskeleton', physDR: 0.65, anomDR: 0.35, beltSlots: 2, modSlots: 3, mp: 3 },
		LonerExoskeleton: { name: 'Loner Exoskeleton', physDR: 0.7, anomDR: 0.25, beltSlots: 2, modSlots: 2, mp: 2, weightKg: 40, immuneToProne: true },
		MonolithExoskeleton: { name: 'Monolith Exoskeleton', physDR: 0.75, anomDR: 0.9, beltSlots: 1, modSlots: 2, mp: 2, weightKg: 40, immuneToProne: true },
		DutyNosorog: { name: 'Duty Nosorog', physDR: 0.85, anomDR: 0.2, beltSlots: 1, modSlots: 2, mp: 2, weightKg: 50, halvesAPDamage: true },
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

// database.js - Macro Map Network & Hidden Sub-Nodes
const MACRO_MAP_DB = [
    // Lower Tier (T1)
    { id: "perimeter", name: "The Perimeter", tier: 1, baseHazardModifier: 0, connectedZones: ["marshes", "smugglers_run"], allowedFactions: ["Rookie", "Bandit"], hiddenConnections: ["secret_cave"] },
    { id: "marshes", name: "Toxic Marshes", tier: 1, baseHazardModifier: 0, connectedZones: ["perimeter", "scrapyard"], allowedFactions: ["Rookie", "Bandit"] },
    { id: "smugglers_run", name: "Smuggler's Run", tier: 1, baseHazardModifier: 0, connectedZones: ["perimeter", "industrial_basin"], allowedFactions: ["Rookie", "Bandit"] },

    // Low-Mid Tier (T2)
    { id: "scrapyard", name: "The Scrapyard", tier: 2, baseHazardModifier: 1, connectedZones: ["marshes", "industrial_basin", "dark_valley"], allowedFactions: ["Bandit", "Stalker"] },
    { id: "industrial_basin", name: "Industrial Basin", tier: 2, baseHazardModifier: 1, connectedZones: ["smugglers_run", "scrapyard"], allowedFactions: ["Stalker", "Military"], hiddenConnections: ["secret_lab_alpha"] },
    { id: "dark_valley", name: "Black Valley", tier: 2, baseHazardModifier: 1, connectedZones: ["scrapyard", "rostok"], allowedFactions: ["Bandit", "Freedom"] },

    // Middle Tier (T3)
    { id: "rostok", name: "Scavenger's Hub", tier: 3, baseHazardModifier: 0, connectedZones: ["dark_valley", "rail_yards", "yantar"], allowedFactions: ["Duty", "Stalker"], isSafeZone: true },
    { id: "rail_yards", name: "The Rail-Yards", tier: 3, baseHazardModifier: 2, connectedZones: ["rostok", "army_warehouses"], allowedFactions: ["Mercenary", "Duty"], hiddenConnections: ["maintenance_tunnels"] },
    { id: "yantar", name: "Dried Lake Sub-Station", tier: 3, baseHazardModifier: 2, connectedZones: ["rostok", "dead_city"], allowedFactions: ["Ecologist", "Zombie"], hiddenConnections: ["sub_station_depths"] },

    // High-Mid Tier (T4)
    { id: "army_warehouses", name: "Vanguard Barracks", tier: 4, baseHazardModifier: 3, connectedZones: ["rail_yards", "red_forest"], allowedFactions: ["Freedom", "Duty"] },
    { id: "dead_city", name: "Ghost Town", tier: 4, baseHazardModifier: 3, connectedZones: ["yantar", "red_forest"], allowedFactions: ["Mercenary", "Bandit"], hiddenConnections: ["secret_lab_beta"] },
    { id: "red_forest", name: "Crimson Woods", tier: 4, baseHazardModifier: 3, connectedZones: ["army_warehouses", "dead_city", "jupiter"], allowedFactions: ["Monolith", "Mutant"], hiddenConnections: ["deep_caverns"] },

    // High Tier (T5)
    { id: "jupiter", name: "Quarry Basin", tier: 5, baseHazardModifier: 4, connectedZones: ["red_forest", "zaton", "radar"], allowedFactions: ["Mercenary", "Monolith"], hiddenConnections: ["underground_labyrinth"] },
    { id: "zaton", name: "Ship Graveyard", tier: 5, baseHazardModifier: 4, connectedZones: ["jupiter", "radar"], allowedFactions: ["Stalker", "Bandit"] },
    { id: "radar", name: "The Antenna Grid", tier: 5, baseHazardModifier: 4, connectedZones: ["jupiter", "zaton", "pripyat"], allowedFactions: ["Monolith", "Zombie"], hiddenConnections: ["secret_lab_gamma"] },

    // Extreme Tier (T6)
    { id: "pripyat", name: "Abandoned City", tier: 6, baseHazardModifier: 5, connectedZones: ["radar", "outskirts", "hospital"], allowedFactions: ["Monolith", "Military"], hiddenConnections: ["underground_bunker"] },
    { id: "outskirts", name: "Anomalous Epicenter", tier: 6, baseHazardModifier: 5, connectedZones: ["pripyat"], allowedFactions: ["Monolith"] },
    { id: "hospital", name: "The Siege Ward", tier: 6, baseHazardModifier: 5, connectedZones: ["pripyat", "cnpp"], allowedFactions: ["Monolith", "Military"], hiddenConnections: ["siege_catacombs"] },

    // Certain Death (T7)
    { id: "cnpp", name: "The Reactor Core", tier: 7, baseHazardModifier: 6, connectedZones: ["hospital"], allowedFactions: ["Monolith"] },

    // Hidden Sub-Nodes
    { id: "secret_cave", name: "Secret Cave Area", tier: 1, baseHazardModifier: 1, connectedZones: ["perimeter"], accessCondition: { requiresCheck: "Perception", DC: 14 } },
    { id: "secret_lab_alpha", name: "Secret Lab Alpha", tier: 2, baseHazardModifier: 2, connectedZones: ["industrial_basin"], accessCondition: { requiresCheck: "Perception", DC: 15 } },
    { id: "sub_station_depths", name: "Sub-Station Depths", tier: 3, baseHazardModifier: 3, connectedZones: ["yantar"], accessCondition: { requiresCheck: "Perception", DC: 16 } },
    { id: "maintenance_tunnels", name: "Maintenance Tunnels", tier: 3, baseHazardModifier: 3, connectedZones: ["rail_yards"], accessCondition: { requiresCheck: "Perception", DC: 15 } },
    { id: "secret_lab_beta", name: "Secret Lab Beta", tier: 4, baseHazardModifier: 4, connectedZones: ["dead_city"], accessCondition: { requiresCheck: "Perception", DC: 17 } },
    { id: "deep_caverns", name: "Deep Caverns", tier: 4, baseHazardModifier: 4, connectedZones: ["red_forest"], accessCondition: { requiresCheck: "Perception", DC: 16 } },
    { id: "underground_labyrinth", name: "Underground Labyrinth", tier: 5, baseHazardModifier: 5, connectedZones: ["jupiter"], accessCondition: { requiresCheck: "Perception", DC: 18 } },
    { id: "secret_lab_gamma", name: "Secret Lab Gamma", tier: 5, baseHazardModifier: 5, connectedZones: ["radar"], accessCondition: { requiresCheck: "Perception", DC: 18 } },
    { id: "underground_bunker", name: "Underground Bunker", tier: 6, baseHazardModifier: 6, connectedZones: ["pripyat"], accessCondition: { requiresCheck: "Perception", DC: 19 } },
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
