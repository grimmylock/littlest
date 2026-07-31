const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const TILE_SIZE = 25;
const GRID_WIDTH = canvas.width / TILE_SIZE;
const GRID_HEIGHT = canvas.height / TILE_SIZE;

// One tile of the tactical grid represents 2.5cm on the tabletop.
const CM_PER_TILE = 2.5;

// A full-width crossing of the map (GRID_WIDTH tiles) represents ~1km.
// These per-tile rates are calibrated so crossing the entire map costs
// ~1.5 hunger, ~1.5 thirst, and ~1 tiredness.
const HUNGER_PER_TILE = 1.5 / GRID_WIDTH;
const THIRST_PER_TILE = 1.5 / GRID_WIDTH;
const TIREDNESS_PER_TILE = 1 / GRID_WIDTH;

// Sector-to-sector travel (leaving one map for another) costs about the
// same as a full crossing, since it represents an off-screen journey.
const HUNGER_PER_TRAVEL = 1.5;
const THIRST_PER_TRAVEL = 1.5;
const TIREDNESS_PER_TRAVEL = 1;

const hpValue = document.getElementById('hpValue');
const apValue = document.getElementById('apValue');
const mpValue = document.getElementById('mpValue');
const turnValue = document.getElementById('turnValue');
const weaponAmmoValue = document.getElementById('weaponAmmoValue');
const weaponReserveValue = document.getElementById('weaponReserveValue');
const weaponStatusValue = document.getElementById('weaponStatusValue');
const weaponSelect = document.getElementById('weapon-select') || document.getElementById('primaryWeaponSelect') || document.getElementById('primaryWeapon');
const armorSelect = document.getElementById('armor-select') || document.getElementById('bodySuitSelect') || document.getElementById('armorSelect');
const attackButton = document.getElementById('attackButton');
const throwBoltButton = document.getElementById('throwBoltButton');
const interactButton = document.getElementById('interactButton');
const reloadButton = document.getElementById('reloadButton');
const clearJamButton = document.getElementById('clearJamButton');
const sprintButton = document.getElementById('sprintButton');
const overwatchButton = document.getElementById('overwatchButton');
const suppressiveFireButton = document.getElementById('suppressiveFireButton');
const runAndGunButton = document.getElementById('runAndGunButton');
const doubleTapButton = document.getElementById('doubleTapButton');
const endTurnButton = document.getElementById('endTurnButton');
const combatLog = document.getElementById('combatLog');
const openTraderBtn = document.getElementById('openTraderBtn');
const traderUI = document.getElementById('traderUI');
const ruValueSpan = document.getElementById('ruValue');
const shopListDiv = document.getElementById('shopList');
const playerInventoryDiv = document.getElementById('playerInventory');

// Apenas UM gameState correto:
const gameState = {
  currentTurn: 'player',
  boltMode: false,
};

let terrainMap = [];

let macroState = {
  currentZoneId: 'perimeter',
  discoveredHiddenNodes: [],
  artifactRolledZones: [],
};

function hasPerk(unit, perk) {
  if (!unit) return false;
  if (Array.isArray(unit.activePerks)) return unit.activePerks.includes(perk);
  if (Array.isArray(unit.perks)) return unit.perks.includes(perk);
  return false;
}

// Damage reduction is capped so no build becomes immune to a damage type.
const MAX_DR = 0.90;

// Suppressive Fire covers a 10cm bubble; pinned targets fail an Agility check.
const SUPPRESSION_RADIUS_CM = 10;
const SUPPRESSION_DC = 12;

// Overwatch reaction: the held shot goes off the moment an enemy steps into
// line of sight and weapon range during the enemy turn.
function triggerOverwatch(enemy) {
  if (!player || !player.overwatchReady || !enemy || !enemy.isAlive()) return;
  const weapon = player.equippedWeapon;
  if (!weapon || weapon.isJammed || !weapon.isLoaded) return;
  if (distance(player, enemy) > (weapon.rangeTiles || 1)) return;
  if (!checkLineOfSight(player.x, player.y, enemy.x, enemy.y)) return;

  player.overwatchReady = false;
  log(`Overwatch triggers: ${enemy.name} steps into the crosshairs.`);
  weapon.fire(enemy, 'Single', player.agilityMod);
  if (!enemy.isAlive()) player.registerKill(enemy);
  updateUI();
  render();
}

// A target that has not spotted its attacker, or is running away from one,
// counts as being attacked from behind.
function isUnawareOf(target) {
  if (!target || target === player) return false;
  if (target.state === 'fleeing') return true;
  return !target.isAggroed;
}

// Desperate Parry: a 1 AP reaction that negates an incoming melee hit.
function tryDesperateParry(attacker, defender) {
  if (defender !== player || !hasPerk(defender, 'DesperateParry')) return false;
  if (defender.ap < 1) {
    log('Desperate Parry is unavailable: no AP left to react.');
    return false;
  }
  defender.ap -= 1;
  const dc = 10 + (attacker.agilityMod || 0);
  const roll = rollD20();
  const total = roll.chosen + getStatModifier(defender, 'A');
  log(`Desperate Parry (1 AP): Agility check ${total} vs DC ${dc}.`);
  if (total >= dc) {
    log(`The blow from ${attacker.name} is parried and deals no damage.`);
    return true;
  }
  log('The parry fails and the blow lands.');
  return false;
}

function tilesToCm(tiles) {
  return tiles * CM_PER_TILE;
}

function cmToTiles(cm) {
  return cm / CM_PER_TILE;
}

// Tag every weapon entry with the arsenal category it lives under so perks
// and attachments can be gated by weapon class.
Object.keys(WEAPON_DB || {}).forEach((category) => {
  Object.keys(WEAPON_DB[category]).forEach((key) => {
    WEAPON_DB[category][key].category = category;
  });
});

function getWeaponCategory(weapon) {
  return (weapon && weapon.db && weapon.db.category) || null;
}

// AP charged for one aimed shot / swing, before perks and depletion surcharges.
const SINGLE_SHOT_AP = {
  melee: 2,
  sidearm: 1,
  handcannon: 2,
  smg: 1,
  shotgun: 2,
  assault: 2,
  sniper: 3,
  heavy: 2,
};

// Sidearm perks cover both pistol classes.
function isPistolCategory(category) {
  return category === 'sidearm' || category === 'handcannon';
}

function getSingleShotApCost(weapon, unit) {
  const category = getWeaponCategory(weapon);
  let cost = SINGLE_SHOT_AP[category];
  if (typeof cost !== 'number') cost = 2;
  // A low bore axis keeps a magnum controllable enough to fire like a service pistol.
  if (weapon && weapon.db && weapon.db.lowBoreAxis) cost = 1;
  if (category === 'melee' && hasPerk(unit, 'BladeDancer') && weapon && weapon.db && weapon.db.lightBlade) {
    cost = 1;
  }
  return cost;
}

// Double Tap fires twice for one shot less than the two shots would cost.
function getDoubleTapApCost(weapon, unit) {
  return Math.max(1, getSingleShotApCost(weapon, unit) * 2 - 1);
}

// Only automatic weapons can cycle fast enough to burst.
function isBurstCapable(weapon) {
  return !!(weapon && weapon.db && weapon.db.automatic);
}

// How long a weapon can hold the trigger down before recoil walks it off target.
const BURST_ROUND_CAP = { smg: 8, assault: 6, shotgun: 3, heavy: 8, sniper: 3, sidearm: 3, handcannon: 3 };
const BURST_MAG_FRACTION = 0.2;
const BURST_DAMAGE_PER_EXTRA_ROUND = 0.2;

// Burst length comes from the magazine, so a deep magazine is what makes a
// weapon feel automatic. Shredder burns double the ammo for Advantage without
// making the burst itself longer on target.
function getBurstRounds(weapon, unit) {
  if (!weapon) return 1;
  if (weapon.db && weapon.db.hyperburst) return weapon.db.hyperburstRounds || 2;
  const cap = BURST_ROUND_CAP[getWeaponCategory(weapon)] || 3;
  const fromMag = Math.ceil((weapon.magCapacity || 0) * BURST_MAG_FRACTION);
  return Math.max(1, Math.min(cap, Math.max(3, fromMag)));
}

function getBurstAmmoCost(weapon, unit) {
  const shredder = hasPerk(unit, 'Shredder') && getWeaponCategory(weapon) === 'heavy';
  return getBurstRounds(weapon, unit) * (shredder ? 2 : 1);
}

// Every round after the first adds 20% of the weapon's base damage.
function getBurstDamageMultiplier(weapon, unit) {
  return 1 + BURST_DAMAGE_PER_EXTRA_ROUND * (getBurstRounds(weapon, unit) - 1);
}

function getBurstApCost(weapon) {
  if (weapon && weapon.db && typeof weapon.db.burstFireApCost === 'number') return weapon.db.burstFireApCost;
  return getWeaponCategory(weapon) === 'heavy' ? 3 : 2;
}

function getEquippedArmorMods(unit) {
  if (!unit || !unit.armorMods) return [];
  return [unit.armorMods.slotA, unit.armorMods.slotB]
    .filter(Boolean)
    .map((id) => ARMOR_MOD_DB[id])
    .filter(Boolean);
}

// Phys-DR of a unit against a specific attacker, including conditional mods.
function getEffectivePhysDR(unit, attacker = null) {
  if (!unit) return 0;
  let dr = unit.physDR || 0;
  const attackerIsMutant = attacker instanceof Mutant && !(attacker instanceof HumanEnemy);
  getEquippedArmorMods(unit).forEach((mod) => {
    if (typeof mod.physDRAdd !== 'number') return;
    if (mod.vsAttacker === 'mutant' && !attackerIsMutant) return;
    dr += mod.physDRAdd;
  });
  if (hasPerk(unit, 'Entrenched') && getWeaponCategory(unit.equippedWeapon) === 'heavy' && unit.mpSpentThisTurn === 0) {
    dr += 0.20;
  }
  return Math.min(MAX_DR, dr);
}

// Anom-DR of a unit against a damage category ('Burn', 'Electro', 'Chem', 'Rad', 'Psi').
function getEffectiveAnomDR(unit, drCategory = null) {
  if (!unit) return 0;
  let dr = unit.anomDR || 0;
  getEquippedArmorMods(unit).forEach((mod) => {
    if (typeof mod.anomDRAdd !== 'number') return;
    if (mod.vsAnomalyTypes && !mod.vsAnomalyTypes.includes(drCategory)) return;
    dr += mod.anomDRAdd;
  });
  return Math.min(MAX_DR, dr);
}

function createEmptyTerrainMap() {
  terrainMap = Array.from({ length: GRID_HEIGHT }, () => Array.from({ length: GRID_WIDTH }, () => ({ type: 'Empty' })));
}

function getTerrainTile(x, y) {
  if (x < 0 || x >= GRID_WIDTH || y < 0 || y >= GRID_HEIGHT) return { type: 'Solid' };
  return terrainMap[y][x] || { type: 'Empty' };
}

function isSolidTile(x, y) {
  return getTerrainTile(x, y).type === 'Solid';
}

function isScatterCoverTile(x, y) {
  return getTerrainTile(x, y).type === 'ScatterCover';
}

function canEnterTile(x, y) {
  return x >= 0 && x < GRID_WIDTH && y >= 0 && y < GRID_HEIGHT && !isSolidTile(x, y);
}

function getMoveCost(unit, x, y) {
  if (isScatterCoverTile(x, y)) {
    return hasPerk(unit, 'Vault') ? 0 : 2;
  }
  return 1;
}

function getAdjacentCoords(x, y) {
  const coords = [];
  for (let dx = -1; dx <= 1; dx += 1) {
    for (let dy = -1; dy <= 1; dy += 1) {
      if (dx === 0 && dy === 0) continue;
      coords.push({ x: x + dx, y: y + dy });
    }
  }
  return coords;
}

function generateTerrainMap() {
  createEmptyTerrainMap();
  const reserved = [{ x: player.x, y: player.y }];
  enemies.forEach((enemy) => reserved.push({ x: enemy.x, y: enemy.y }));

  const randomCoords = () => ({
    x: Math.floor(Math.random() * GRID_WIDTH),
    y: Math.floor(Math.random() * GRID_HEIGHT),
  });

  let count = 0;
  while (count < 10) {
    const coord = randomCoords();
    if (reserved.some((pos) => pos.x === coord.x && pos.y === coord.y) || !canEnterTile(coord.x, coord.y)) {
      continue;
    }
    terrainMap[coord.y][coord.x].type = 'Solid';
    count += 1;
  }

  count = 0;
  while (count < 18) {
    const coord = randomCoords();
    if (reserved.some((pos) => pos.x === coord.x && pos.y === coord.y) || !canEnterTile(coord.x, coord.y)) {
      continue;
    }
    terrainMap[coord.y][coord.x].type = 'ScatterCover';
    count += 1;
  }
  spawnInteractiveObjects(3);
}

function attemptMove(unit, newX, newY) {
  if (!canEnterTile(newX, newY)) {
    log(`${unit === player ? 'Player' : unit.name} cannot move: blocked by solid obstacle.`);
    return false;
  }

  const cost = getMoveCost(unit, newX, newY);
  if (unit.mp < cost) {
    log(`${unit === player ? 'Player' : unit.name} cannot move: not enough MP to enter tile.`);
    return false;
  }

  unit.x = newX;
  unit.y = newY;
  unit.mp -= cost;

  if (cost > 1) {
    log(`${unit === player ? 'Player' : unit.name} moves through scatter cover for ${cost} MP.`);
  }

  triggerAnomalyIfPresent(unit);
  if (unit !== player) {
    triggerOverwatch(unit);
  }
  return true;
}

function checkLineOfSight(startX, startY, targetX, targetY) {
  const path = getStraightLinePath({ x: startX, y: startY }, { x: targetX, y: targetY });
  for (let i = 1; i < path.length - 1; i += 1) {
    if (isSolidTile(path[i].x, path[i].y)) {
      return false;
    }
  }
  return true;
}

function isMeleeAttack(attacker, target, weapon) {
  if (distance(attacker, target) <= 1) return true;
  if (weapon && weapon.rangeTiles <= 1) return true;
  return false;
}

function getCoverBonus(attacker, target, weapon) {
  if (isMeleeAttack(attacker, target, weapon)) return 0;
  if (hasPerk(attacker, 'PointBlankExecution')) return 0;

  const line = getStraightLinePath({ x: attacker.x, y: attacker.y }, { x: target.x, y: target.y });
  for (const point of line) {
    if (point.x === target.x && point.y === target.y) continue;
    if (!isScatterCoverTile(point.x, point.y)) continue;
    if (getAdjacentCoords(target.x, target.y).some((adj) => adj.x === point.x && adj.y === point.y)) {
      return 0.2;
    }
  }

  return 0;
}

// Game mode: 'TACTICAL' or 'OVERWORLD'
let gameMode = 'TACTICAL';
function updateSectorUI() {
  if (typeof renderMapUI === 'function') renderMapUI();
  if (typeof updateUI === 'function') updateUI();
}

const toggleViewButton = document.getElementById('toggleViewButton');
if (toggleViewButton) {
  toggleViewButton.addEventListener('click', () => {
    gameMode = gameMode === 'TACTICAL' ? 'OVERWORLD' : 'TACTICAL';
    log(gameMode === 'OVERWORLD' ? 'Switched to Overworld view.' : 'Switched to Tactical view.');
    render();
  });
}

const BOLT_MAX_RANGE = 6;

function rollD20(options = {}) {
  const roll1 = Math.floor(Math.random() * 20) + 1;
  const roll2 = Math.floor(Math.random() * 20) + 1;
  let advantage = false;
  let disadvantage = false;

  if (typeof options === 'string') {
    advantage = options === 'advantage';
    disadvantage = options === 'disadvantage';
  } else if (typeof options === 'object' && options !== null) {
    advantage = !!options.advantage;
    disadvantage = !!options.disadvantage;
  }

  if (advantage) {
    return {
      roll1,
      roll2,
      chosen: Math.max(roll1, roll2),
      advantage: true,
      disadvantage: false,
    };
  }

  if (disadvantage) {
    return {
      roll1,
      roll2,
      chosen: Math.min(roll1, roll2),
      advantage: false,
      disadvantage: true,
    };
  }

  return {
    roll1,
    roll2: null,
    chosen: roll1,
    advantage: false,
    disadvantage: false,
  };
}

function formatRollLog(roll, modifier, targetAC) {
  if (roll.advantage) {
    return `Rolled ${roll.roll1} and ${roll.roll2} (Advantage) + ${modifier} = ${roll.chosen + modifier} vs AC ${targetAC}`;
  }

  if (roll.disadvantage) {
    return `Rolled ${roll.roll1} and ${roll.roll2} (Disadvantage) + ${modifier} = ${roll.chosen + modifier} vs AC ${targetAC}`;
  }

  return `Rolled ${roll.chosen} + ${modifier} = ${roll.chosen + modifier} vs AC ${targetAC}`;
}

function rollAttack(advantageState = 'standard', modifier = 0, targetAC = 10) {
  const roll = rollD20(advantageState);
  const total = roll.chosen + modifier;
  const hit = total >= targetAC;
  log(formatRollLog(roll, modifier, targetAC));
  return {hit, total, roll};
}

// Physical damage is mitigated by Phys-DR only, anomalous damage by Anom-DR only.
// physDRBypass is a fraction of the target's Phys-DR ignored by the weapon.
function calculateDamage(baseDamage, ammoType, targetPhysDR = 0, targetAnomDR = 0, options = {}) {
  const kind = options.kind || 'Phys';
  if (kind === 'Anom') {
    const afterAnom = baseDamage * (1 - Math.min(1, targetAnomDR));
    return Math.max(1, Math.ceil(afterAnom));
  }

  let rawDamage = baseDamage;
  let effectivePhysDR = Math.min(1, targetPhysDR);

  if (ammoType === 'HollowPoint') {
    rawDamage = targetPhysDR === 0 ? baseDamage * 1.5 : baseDamage * 0.5;
  }

  if (ammoType === 'ArmorPiercing') {
    effectivePhysDR *= 0.5;
  }

  if (ammoType === 'Dart') {
    effectivePhysDR *= 0.4;
  }

  const bypass = Math.min(1, Math.max(0, options.physDRBypass || 0));
  effectivePhysDR = Math.max(0, effectivePhysDR * (1 - bypass));

  return Math.max(1, Math.ceil(rawDamage * (1 - effectivePhysDR)));
}

function getSelectedFireMode() {
  const fireSelect = document.getElementById('fireModePrimary');
  if (!fireSelect) return 'Single';
  return fireSelect.value || 'Single';
}

function getSelectedAmmoType() {
  const ammoSelect = document.getElementById('ammoTypePrimary');
  if (!ammoSelect) return 'Standard';
  return ammoSelect.value || 'Standard';
}

// Stats are stored as S/P/A/I, while databases refer to them by full name.
const STAT_KEYS = {
  Strength: 'S',
  Perception: 'P',
  Agility: 'A',
  Intelligence: 'I',
};

function resolveStatKey(stat) {
  if (typeof stat !== 'string') return null;
  return STAT_KEYS[stat] || stat;
}

function getStatModifier(unit, stat) {
  const key = resolveStatKey(stat);
  if (!unit || !unit.stats || !key) return 0;
  const value = unit.stats[key] || 0;
  return Math.floor((value - 10) / 2);
}

function rollSkillCheck(unit, stat, targetDC, options = {}) {
  const statName = Array.isArray(stat) ? stat : [stat];
  const selectedStat = statName.find((s) => unit.stats && typeof unit.stats[resolveStatKey(s)] === 'number');
  const modifier = getStatModifier(unit, selectedStat || statName[0]);
  const roll = rollD20(options);
  const total = roll.chosen + modifier;
  const success = total >= targetDC;
  const logText = `${unit === player ? 'Player' : unit.name || 'Unit'} attempts ${selectedStat || statName[0]} check: ${formatRollLog(roll, modifier, targetDC)} -> ${success ? 'Success' : 'Failure'}`;
  log(logText);
  return { roll, modifier, total, success, stat: selectedStat || statName[0] };
}

function getInteractiveObjectAt(x, y) {
  return interactiveObjects.find((obj) => obj.x === x && obj.y === y);
}

function getNearbyInteractiveObject(unit) {
  const allNearby = interactiveObjects.filter((obj) => distance(unit, obj) <= 1);
  return allNearby.length ? allNearby[0] : null;
}

function attemptInteract(unit) {
  if (gameState.currentTurn !== 'player') {
    log('Cannot interact outside your turn.');
    return;
  }
  if (unit.ap < 2) {
    log('Not enough AP to interact.');
    return;
  }
  const obj = getNearbyInteractiveObject(unit);
  if (!obj) {
    log('No interactive object nearby to interact with.');
    return;
  }
  unit.ap -= 2;
  const check = rollSkillCheck(unit, obj.stat, obj.dc);
  if (check.success) {
    log(`${obj.name} successfully interacted with.`);
    if (obj.reward) {
      if (typeof obj.reward.ru === 'number') {
        unit.ru = (unit.ru || 0) + obj.reward.ru;
        log(`Gained ${obj.reward.ru} RU.`);
      }
      if (obj.reward.loot) {
        const bonusQty = hasPerk(unit, 'Scavenger') ? 1 : 0;
        const loot = Object.assign({}, obj.reward.loot);
        loot.qty = (loot.qty || 1) + bonusQty;
        unit.addItem(loot);
        log(`Recovered loot: ${loot.name} x${loot.qty}.`);
      }
      if (obj.reward.openPath) {
        obj.opened = true;
        log('A new path has been opened.');
      }
    }
    interactiveObjects.splice(interactiveObjects.indexOf(obj), 1);
  } else {
    log(`${obj.name} interaction failed.`);
    if (Math.random() < 0.25) {
      const hazard = Math.max(1, Math.floor(Math.random() * 6));
      unit.hp = Math.max(0, unit.hp - hazard);
      log(`Failed interaction causes ${hazard} damage.`);
    }
  }
  updateUI();
  render();
}

const interactiveObjects = [];

function spawnInteractiveObjects(count = 3) {
  interactiveObjects.length = 0;
  const keys = Object.keys(INTERACTIVE_OBJECT_DB || {});
  let attempts = 0;
  while (interactiveObjects.length < count && attempts < 200) {
    const x = Math.floor(Math.random() * GRID_WIDTH);
    const y = Math.floor(Math.random() * GRID_HEIGHT);
    if ((x === player.x && y === player.y) || isSolidTile(x, y) || getInteractiveObjectAt(x, y)) {
      attempts += 1;
      continue;
    }
    const db = INTERACTIVE_OBJECT_DB[keys[Math.floor(Math.random() * keys.length)]];
    interactiveObjects.push({ x, y, name: db.name, stat: db.stat, dc: db.dc, reward: db.reward, description: db.description });
  }
}

function drawInteractiveObjects() {
  interactiveObjects.forEach((obj) => {
    const x = obj.x * TILE_SIZE;
    const y = obj.y * TILE_SIZE;
    ctx.strokeStyle = 'yellow';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 4, y + 4, TILE_SIZE - 8, TILE_SIZE - 8);
  });
}

function log(message) {
  const entry = document.createElement('div');
  entry.textContent = message;
  combatLog.appendChild(entry);
  combatLog.scrollTop = combatLog.scrollHeight;
}

class Anomaly {
  constructor(name, x, y, dc, damage, anomalyType, effects = {}, db = null) {
    this.db = db;
    this.name = name;
    this.x = x;
    this.y = y;
    this.dc = dc;
    this.damage = damage;
    this.anomalyType = anomalyType;
    this.effects = effects;
    this.revealed = false;
  }

  get displayName() {
    return `${this.name} (${this.anomalyType})`;
  }
}

let anomalies = [];

function chooseRandomAnomalyDefinition() {
  const keys = Object.keys(ANOMALY_DB || {});
  if (keys.length === 0) return null;
  return ANOMALY_DB[keys[Math.floor(Math.random() * keys.length)]];
}

function createAnomalyFromDb(dbEntry, x, y) {
  if (!dbEntry) return null;
  return new Anomaly(dbEntry.name, x, y, dbEntry.dc, dbEntry.damage, dbEntry.anomalyType, dbEntry.effects, dbEntry);
}

function spawnRandomAnomalies(count = 6) {
  anomalies.length = 0;
  let attempts = 0;
  while (anomalies.length < count && attempts < 200) {
    const x = Math.floor(Math.random() * GRID_WIDTH);
    const y = Math.floor(Math.random() * GRID_HEIGHT);
    if ((x === player.x && y === player.y) || anomalies.some((an) => an.x === x && an.y === y)) {
      attempts += 1;
      continue;
    }
    const db = chooseRandomAnomalyDefinition();
    const anomaly = createAnomalyFromDb(db, x, y);
    if (anomaly) {
      anomalies.push(anomaly);
    }
  }
  log(`Generated ${anomalies.length} hidden anomalies on the grid.`);
}

function getAnomalyAt(x, y) {
  return anomalies.find((anomaly) => anomaly.x === x && anomaly.y === y);
}

function revealAnomaly(anomaly) {
  if (!anomaly.revealed) {
    anomaly.revealed = true;
    log(`${anomaly.displayName} anomaly has been revealed.`);
  }
}

function getDetectorBonus(unit) {
  return (unit.activeDetector && unit.activeDetector.modifier) || 0;
}

function hasArmorMod(modId) {
  return (player.armorMods && (player.armorMods.slotA === modId || player.armorMods.slotB === modId));
}

function removeRandomMedicalConsumable() {
  const medicalItems = player.inventory.items.filter((it) => it.type === 'consumable' && ['basicMedkit', 'militaryMedkit', 'scientificMedkit', 'bandage', 'antiradPill', 'mre', 'energyDrink'].includes(it.id));
  if (medicalItems.length === 0) return false;
  const choice = medicalItems[Math.floor(Math.random() * medicalItems.length)];
  player.removeItem(choice.id, 1);
  log(`Burner crit destroys one ${choice.name} from your inventory.`);
  return true;
}

function throwPlayerAway(unit, anomaly) {
  const dx = Math.sign(unit.x - anomaly.x) || 1;
  const dy = Math.sign(unit.y - anomaly.y) || 1;
  unit.x = Math.min(Math.max(0, unit.x + dx * 2), GRID_WIDTH - 1);
  unit.y = Math.min(Math.max(0, unit.y + dy * 2), GRID_HEIGHT - 1);
  log(`${unit === player ? 'Player' : unit.name} is thrown to (${unit.x}, ${unit.y}).`);
}

function processTurnStart(unit) {
  if (unit === player) {
    unit.mpSpentThisTurn = 0;
    unit.doubleTapUsedThisTurn = false;
    if (hasPerk(unit, 'TacticalReposition')) {
      unit.mp += 1;
      log('Tactical Reposition grants 1 free MP to reach cover.');
    }
  }
  if (unit.pendingApDrain && unit.pendingApDrain > 0) {
    const drain = Math.min(unit.ap, unit.pendingApDrain);
    unit.ap = Math.max(0, unit.ap - drain);
    log(`${unit === player ? 'Player' : unit.name} loses ${drain} AP from anomaly drain.`);
    unit.pendingApDrain = 0;
  }

  if (unit === player) {
    if (unit.statusEffects.bleeding) {
      const bleed = unit.artifactBleedImmune ? 0 : Math.max(0, 5 - (unit.artifactBleedReduction || 0));
      if (bleed > 0) {
        unit.takeDamage(bleed);
        log(`Bleeding deals ${bleed} HP damage.`);
      } else {
        log('A thermal artifact neutralises the bleeding damage.');
      }
    }
    if (unit.statusEffects.toxicBleed) {
      if (hasArmorMod('ClosedBreathing')) {
        unit.statusEffects.toxicBleed = false;
        log('Closed-Breathing filters the toxin. Toxic Bleed ends.');
      } else {
        unit.takeDamage(5);
        log('Toxic Bleed deals 5 HP damage.');
      }
    }
    if (unit.radiation > 0) {
      const radDamage = Math.max(1, Math.floor(unit.radiation / 20));
      unit.takeDamage(radDamage);
      log(`Radiation (${unit.radiation}) deals ${radDamage} HP damage.`);
    }
    if (hasPerk(unit, 'AdrenalineSurge') && !unit.adrenalineUsedThisCombat && unit.hp < 30) {
      unit.ap += 1;
      unit.adrenalineUsedThisCombat = true;
      log('Adrenaline Surge grants 1 AP.');
    }
    if (unit.tempHPDuration > 0) {
      unit.tempHPDuration -= 1;
      if (unit.tempHPDuration <= 0) {
        unit.tempHPDuration = 0;
        unit.tempHP = 0;
        log('Temporary HP has expired.');
      }
    }

    if (unit.artifactRegen && unit.artifactRegen > 0) {
      unit.healPermanent(unit.artifactRegen);
      log(`Artifact passive regenerates ${unit.artifactRegen} HP.`);
    }

    // Hunger/thirst/tiredness check handling
    if (unit.isDepleted && unit.isDepleted()) {
      const depletedStats = [];
      if (unit.hunger <= 0) depletedStats.push('hunger');
      if (unit.thirst <= 0) depletedStats.push('thirst');
      if (unit.tiredness <= 0) depletedStats.push('tiredness');
      log(`[SURVIVAL WARNING] You are critically low on ${depletedStats.join(' and ')}! Weapons cost +1 AP and carry penalties double.`);
    }
  }
}

function performAnomalyCheck(unit, anomaly) {
  const detectorBonus = getDetectorBonus(unit);
  const artifactAvoidanceBonus = unit.artifactAvoidanceBonus || 0;
  const requiresCheck = anomaly.dc !== null && anomaly.dc !== undefined;

  if (requiresCheck && unit.artifactAutoPassAnomalies) {
    log(`${unit === player ? 'Player' : unit.name}'s artifact automatically dodges the anomaly hazard.`);
    return;
  }

  const perkBonus = hasPerk(unit, 'AnomalyWhisperer') ? 2 : 0;
  const roll = rollD20();
  const total = roll.chosen + unit.agilityMod + detectorBonus + artifactAvoidanceBonus + perkBonus;
  const success = requiresCheck ? total >= anomaly.dc : false;
  const resultText = requiresCheck
    ? (roll.advantage
      ? `Rolled ${roll.roll1} and ${roll.roll2} (Advantage) + ${unit.agilityMod} + ${detectorBonus} + ${artifactAvoidanceBonus} = ${total} vs DC ${anomaly.dc}`
      : roll.disadvantage
      ? `Rolled ${roll.roll1} and ${roll.roll2} (Disadvantage) + ${unit.agilityMod} + ${detectorBonus} + ${artifactAvoidanceBonus} = ${total} vs DC ${anomaly.dc}`
      : `Rolled ${roll.chosen} + ${unit.agilityMod} + ${detectorBonus} + ${artifactAvoidanceBonus} = ${total} vs DC ${anomaly.dc}`)
    : `Radiation hazard bypasses the avoidance roll.`;
  log(resultText);

  if (requiresCheck && success) {
    log('Dodged anomaly hazard!');
    return;
  }

  revealAnomaly(anomaly);

  const damageKind = (anomaly.db && anomaly.db.damageKind) || 'Anom';
  const drCategory = (anomaly.db && anomaly.db.drCategory) || null;
  const effectiveDamage = damageKind === 'Phys'
    ? calculateDamage(anomaly.damage, 'Standard', getEffectivePhysDR(unit), 0)
    : calculateDamage(anomaly.damage, 'Standard', 0, getEffectiveAnomDR(unit, drCategory), { kind: 'Anom' });
  if (anomaly.anomalyType === 'Radiation') {
    if (unit === player && hasArmorMod('ClosedBreathing')) {
      log('Closed-Breathing protects against the radiation pocket. No damage taken.');
      return;
    }
    unit.hp = Math.max(0, unit.hp - effectiveDamage);
    log(`${unit === player ? 'Player' : unit.name} takes ${effectiveDamage} radiation damage from the pocket.`);
    if (unit === player) {
      unit.addRadiation(10);
    }
    return;
  }

  unit.hp = Math.max(0, unit.hp - effectiveDamage);
  log(`${unit === player ? 'Player' : unit.name} failed and took ${effectiveDamage} anomaly damage.`);

  if (anomaly.anomalyType === 'Burner' && roll.chosen === 1) {
    removeRandomMedicalConsumable();
  }

  if (anomaly.anomalyType === 'Electro') {
    unit.pendingApDrain = (unit.pendingApDrain || 0) + 2;
    log(`${unit === player ? 'Player' : unit.name} will lose 2 AP on next turn due to Electro failure.`);
  }

  if (anomaly.anomalyType === 'Fruit Punch') {
    if (unit === player && hasArmorMod('ClosedBreathing')) {
      log('Closed-Breathing seals out the toxic mist. No Toxic Bleed.');
      return;
    }
    if (!unit.statusEffects) unit.statusEffects = {};
    unit.statusEffects.toxicBleed = true;
    log('Toxic Bleed has been inflicted and will deal 5 HP per turn until treated.');
  }

  if (anomaly.anomalyType === 'Whirligig') {
    const proneImmune = (unit.db && unit.db.immuneToProne) || (unit.equippedArmor && unit.equippedArmor.immuneToProne);
    if (proneImmune) {
      log(`${unit.name} is too heavy to be knocked prone.`);
      throwPlayerAway(unit, anomaly);
      return;
    }
    if (!unit.statusEffects) unit.statusEffects = {};
    unit.statusEffects.prone = true;
    throwPlayerAway(unit, anomaly);
    log(`${unit === player ? 'Player' : unit.name} is now prone and must spend 1 AP to stand up before moving.`);
  }

  if (anomaly.effects.apDrain && anomaly.anomalyType !== 'Electro') {
    unit.pendingApDrain = (unit.pendingApDrain || 0) + anomaly.effects.apDrain;
    log(`${unit === player ? 'Player' : unit.name} will lose ${anomaly.effects.apDrain} AP on next turn.`);
  }
}

function triggerAnomalyIfPresent(unit) {
  const anomaly = getAnomalyAt(unit.x, unit.y);
  if (!anomaly) {
    return;
  }

  log(`${unit === player ? 'Player' : unit.name} steps onto a hidden anomaly.`);
  performAnomalyCheck(unit, anomaly);
}

function getStraightLinePath(start, end) {
  const path = [];
  let x0 = start.x;
  let y0 = start.y;
  const x1 = end.x;
  const y1 = end.y;
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;

  while (true) {
    path.push({x: x0, y: y0});
    if (x0 === x1 && y0 === y1) break;
    const e2 = err * 2;
    if (e2 > -dy) {
      err -= dy;
      x0 += sx;
    }
    if (e2 < dx) {
      err += dx;
      y0 += sy;
    }
  }
  return path;
}

function distance(a, b) {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
}

function isAdjacent(a, b) {
  return distance(a, b) <= 1;
}

function distance(a, b) {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
}

function isAdjacent(a, b) {
  return distance(a, b) <= 1;
}

// COLE AQUI:
function findPath(start, end, unit) {
  const openSet = [start];
  const cameFrom = new Map();
  const gScore = new Map();
  const fScore = new Map();

  const key = (pos) => `${pos.x},${pos.y}`;
  
  gScore.set(key(start), 0);
  fScore.set(key(start), distance(start, end));

  while (openSet.length > 0) {
    let currentIndex = 0;
    let lowestF = fScore.get(key(openSet[0])) ?? Infinity;
    
    for (let i = 1; i < openSet.length; i++) {
      const score = fScore.get(key(openSet[i])) ?? Infinity;
      if (score < lowestF) {
        lowestF = score;
        currentIndex = i;
      }
    }

    const current = openSet.splice(currentIndex, 1)[0];

    if (current.x === end.x && current.y === end.y) {
      const path = [current];
      let currKey = key(current);
      while (cameFrom.has(currKey)) {
        const prev = cameFrom.get(currKey);
        path.unshift(prev);
        currKey = key(prev);
      }
      return path;
    }

    const neighbors = [
      { x: current.x + 1, y: current.y },
      { x: current.x - 1, y: current.y },
      { x: current.x, y: current.y + 1 },
      { x: current.x, y: current.y - 1 }
    ];

    for (const neighbor of neighbors) {
      if (!canEnterTile(neighbor.x, neighbor.y)) continue;
      
      const moveCost = getMoveCost(unit, neighbor.x, neighbor.y);
      const tentativeG = (gScore.get(key(current)) ?? Infinity) + moveCost;
      const neighborKey = key(neighbor);

      if (tentativeG < (gScore.get(neighborKey) ?? Infinity)) {
        cameFrom.set(neighborKey, current);
        gScore.set(neighborKey, tentativeG);
        fScore.set(neighborKey, tentativeG + distance(neighbor, end));

        if (!openSet.some(n => n.x === neighbor.x && n.y === neighbor.y)) {
          openSet.push(neighbor);
        }
      }
    }
  }
  return [];
}

class Weapon {
  constructor(name, baseDamage, magCapacity, currentAmmoType, reserveAmmo) {
    this.name = name;
    this.baseDamage = baseDamage;
    this.magCapacity = magCapacity;
    this.currentMagazine = magCapacity;
    this.currentAmmoType = currentAmmoType;
    this.reserveAmmo = Object.assign({Standard: 0, HollowPoint: 0, ArmorPiercing: 0, Dart: 0}, reserveAmmo);
    this.fireMode = 'Single';
    this.isJammed = false;
    this.attachments = [null, null];
  }

  get isLoaded() {
    if (getWeaponCategory(this) === 'melee') return true;
    return this.currentMagazine > 0;
  }

  get installedAttachments() {
    return this.attachments.filter(Boolean).map((id) => ATTACHMENT_DB[id]).filter(Boolean);
  }

  hasAttachment(id) {
    return this.attachments.includes(id);
  }

  get isSilenced() {
    return !!(this.db && this.db.innateSuppressor) || this.hasAttachment('Suppressor');
  }

  installAttachment(slotIndex, attachmentId) {
    if (slotIndex !== 0 && slotIndex !== 1) return false;
    if (attachmentId && !ATTACHMENT_DB[attachmentId]) return false;
    if (attachmentId && this.attachments.includes(attachmentId)) {
      log(`${ATTACHMENT_DB[attachmentId].name} is already installed on ${this.name}.`);
      return false;
    }
    this.attachments[slotIndex] = attachmentId || null;
    return true;
  }

  // Sum of range-conditional attachment bonuses, plus any forced disadvantage.
  getAttachmentAttackEffects(distanceTiles) {
    const rangeCm = tilesToCm(distanceTiles);
    let toHit = 0;
    let disadvantage = false;
    this.installedAttachments.forEach((att) => {
      if (att.disadvantageUnderCm && rangeCm < att.disadvantageUnderCm) disadvantage = true;
      if (typeof att.toHit !== 'number') return;
      if (att.minRangeCm && rangeCm <= att.minRangeCm) return;
      if (att.maxRangeCm && rangeCm > att.maxRangeCm) return;
      toHit += att.toHit;
    });
    return { toHit, disadvantage };
  }

  // Fraction of the target's Phys-DR this weapon ignores.
  getPhysDRBypass(distanceTiles = 0) {
    let bypass = (this.db && this.db.ignorePhysDRPercent) || 0;
    const owner = this.owner;
    if (owner) {
      const category = getWeaponCategory(this);
      if (hasPerk(owner, 'HighVelocityImpact') && category === 'sniper' && tilesToCm(distanceTiles) > 30) {
        bypass += 0.20;
      }
      if (owner.artifactPhysDRBypass) bypass += owner.artifactPhysDRBypass;
    }
    return Math.min(1, bypass);
  }

  get status() {
    if (this.isJammed) {
      return 'Jammed';
    }
    return this.currentMagazine > 0 ? 'Loaded' : 'Empty';
  }

  calculateDamage(target) {
    return calculateDamage(this.baseDamage, this.currentAmmoType, getEffectivePhysDR(target, this.owner), 0, {
      physDRBypass: this.getPhysDRBypass(0),
    });
  }

  fire(target, fireMode = this.fireMode, modifier = 0) {
    if (this.isJammed) {
      log(`${this.name} is jammed and cannot fire.`);
      return {hit: false, jammed: true};
    }

    const attacker = this.owner || player;
    const distanceTiles = distance(attacker, target);
    fireMode = fireMode || 'Single';
    const modeName = fireMode === 'Burst' ? 'Burst' : 'Single';
    const category = getWeaponCategory(this);
    const shredder = modeName === 'Burst' && hasPerk(attacker, 'Shredder') && category === 'heavy';
    // Melee weapons swing instead of feeding from a magazine.
    const roundsToUse = category === 'melee' ? 0 : (modeName === 'Burst' ? getBurstAmmoCost(this, attacker) : 1);

    if (this.currentMagazine < roundsToUse) {
      log(`${this.name} does not have enough rounds for ${modeName} fire (${roundsToUse} required).`);
      return {hit: false, noAmmo: true};
    }

    if (roundsToUse > 0) {
      this.currentMagazine -= roundsToUse;
      log(`${this.name} fires in ${modeName} mode, consuming ${roundsToUse} round${roundsToUse > 1 ? 's' : ''}.`);
    } else {
      log(`${attacker === player ? 'Player' : attacker.name} strikes with the ${this.name}.`);
    }

    if (!checkLineOfSight(this.owner ? this.owner.x : player.x, this.owner ? this.owner.y : player.y, target.x, target.y)) {
      log('Target obscured - No Line of Sight');
      return {hit: false, noLOS: true};
    }

    if (modeName === 'Burst' && !isBurstCapable(this)) {
      log(`${this.name} is not an automatic weapon and cannot fire bursts.`);
      return {hit: false};
    }

    const silentTakedown = category === 'melee' && hasPerk(attacker, 'SilentTakedown') && isUnawareOf(target);
    const attachmentEffects = this.getAttachmentAttackEffects(distanceTiles);
    let attackModifier = modifier + attachmentEffects.toHit;
    if (hasPerk(attacker, 'MarksmansFocus') && category === 'sniper') {
      attackModifier += 2;
    }
    if (attachmentEffects.toHit) {
      log(`Attachments grant ${attachmentEffects.toHit >= 0 ? '+' : ''}${attachmentEffects.toHit} to the attack roll.`);
    }

    const bulletHose = modeName === 'Burst'
      && hasPerk(attacker, 'BulletHose')
      && category === 'smg'
      && tilesToCm(distanceTiles) <= 10;
    const burstHasDisadvantage = modeName === 'Burst'
      && !bulletHose
      && !(this.db && this.db.hyperburst)
      && !(hasPerk(attacker, 'RecoilControl') && category === 'assault')
      && !shredder;
    let advantageState = 'standard';
    if (shredder) advantageState = 'advantage';
    if (burstHasDisadvantage || attachmentEffects.disadvantage) advantageState = 'disadvantage';
    if (attachmentEffects.disadvantage) {
      log('Magnified optic at point-blank range imposes Disadvantage.');
    }
    const result = silentTakedown
      ? { hit: true, roll: { chosen: 0, rolls: [0], total: 0 } }
      : rollAttack(advantageState, attackModifier, target.ac);
    if (silentTakedown) {
      log(`Silent Takedown: ${target.name} never sees the strike coming. Automatic hit.`);
    }

    if (this.owner && hasPerk(this.owner, 'ControlledTaps') && result.roll.chosen >= 15) {
      this.owner.ap = Math.min(4, this.owner.ap + 1);
      log('Controlled Taps triggers: regained 1 AP.');
    }

    if (result.roll.chosen === 1) {
      if (modeName === 'Burst' && this.db && this.db.immuneToBurstJams) {
        log(`${this.name} is immune to burst-fire jams and keeps running.`);
      } else {
        this.isJammed = true;
        log(`${this.name} jams on a natural 1.`);
        return {hit: false, jammed: true};
      }
    }

    if (!result.hit) {
      log(`${this.name} misses ${target.name}.`);
      return {hit: false};
    }

    if (category === 'melee' && target === player && tryDesperateParry(attacker, target)) {
      return {hit: false, parried: true};
    }

    let baseDamage = modeName === 'Burst'
      ? this.baseDamage * getBurstDamageMultiplier(this, attacker)
      : this.baseDamage;
    if (silentTakedown) baseDamage *= 1.5;
    const closeRange = tilesToCm(distanceTiles) <= 10;
    if (category === 'shotgun' && hasPerk(attacker, 'Breacher') && closeRange) {
      baseDamage += 4;
      log('Breacher bonus applied: +4 shotgun damage at close range.');
    }

    const targetArmor = target.equippedArmor || null;
    if (result.roll.chosen === 20) {
      if (targetArmor && targetArmor.immuneToCrits) {
        log(`${target.name}'s armor absorbs the critical hit.`);
      } else {
        baseDamage *= 2;
        log('Critical hit! Damage doubled.');
      }
    }
    if (this.currentAmmoType === 'ArmorPiercing' && targetArmor && targetArmor.halvesAPDamage) {
      baseDamage *= 0.5;
      log(`${target.name}'s armor halves armor-piercing damage.`);
    }

    const ignoresCover = this.hasAttachment('ThermalScope');
    const coverBonus = ignoresCover ? 0 : getCoverBonus(attacker, target, this);
    const physDR = getEffectivePhysDR(target, attacker) + coverBonus;
    const physDRBypass = silentTakedown
      ? Math.max(0.5, this.getPhysDRBypass(distanceTiles))
      : this.getPhysDRBypass(distanceTiles);
    const damage = calculateDamage(baseDamage, this.currentAmmoType, physDR, 0, {
      physDRBypass,
    });
    target.hp = Math.max(0, target.hp - damage);

    if (coverBonus > 0) {
      log('Cover applied: +20% Phys-DR');
    }

    if (category === 'melee' && target.statusEffects) {
      target.statusEffects.bleeding = true;
      log(`${target.name} starts bleeding from the melee wound.`);
    }

    if (category === 'shotgun' && hasPerk(attacker, 'StaggeringBlast') && closeRange) {
      target.mp = Math.max(0, (target.mp || 0) - 2);
      log('Staggering Blast drains 2 MP from the target.');
    }

    log(`${this.name} hits ${target.name} for ${damage} damage using ${this.currentAmmoType} ammo.`);
    log(`Damage calc: base ${baseDamage.toFixed(1)}, physDR ${physDR.toFixed(2)} (bypass ${(physDRBypass * 100).toFixed(0)}%) => ${damage}.`);
    log(`${target.name} HP is now ${target.hp}.`);

    if (category === 'shotgun' && hasPerk(attacker, 'BuckshotSpread')) {
      const splash = enemies.find((e) => e !== target && e.isAlive() && isAdjacent(e, target));
      if (splash) {
        const splashDamage = calculateDamage(baseDamage * 0.5, this.currentAmmoType, getEffectivePhysDR(splash, attacker), 0, {
          physDRBypass,
        });
        splash.hp = Math.max(0, splash.hp - splashDamage);
        log(`Buckshot Spread also hits ${splash.name} for ${splashDamage} damage.`);
      }
    }

    if (!target.isAlive()) {
      log(`${target.name} has been defeated.`);
    }

    return {hit: true, damage};
  }

  // Under-barrel grenade launcher: explosive AoE that ignores personal armor plating.
  fireGrenade(target) {
    const attacker = this.owner || player;
    const attachment = ATTACHMENT_DB.UBGL;
    if (!this.hasAttachment('UBGL')) {
      log(`${this.name} has no UBGL installed.`);
      return { hit: false };
    }
    if (!attacker.removeItem || !attacker.hasItem('ubglGrenade')) {
      log('No 40mm grenades left.');
      return { hit: false, noAmmo: true };
    }

    attacker.removeItem('ubglGrenade', 1);
    const radiusTiles = Math.max(1, Math.round(cmToTiles(attachment.aoeRadiusCm)));
    const struck = enemies.filter((e) => e.isAlive() && distance(e, target) <= radiusTiles);
    log(`${this.name} launches a 40mm grenade at (${target.x}, ${target.y}).`);
    struck.forEach((victim) => {
      const damage = calculateDamage(attachment.damage, 'Standard', getEffectivePhysDR(victim, attacker), 0, { physDRBypass: 0.5 });
      victim.hp = Math.max(0, victim.hp - damage);
      log(`Grenade blast hits ${victim.name} for ${damage} damage. HP is now ${victim.hp}.`);
      if (!victim.isAlive()) log(`${victim.name} has been defeated.`);
    });
    return { hit: struck.length > 0, damage: attachment.damage, targets: struck };
  }

  // Mag-fed weapons refill the magazine; revolvers and break-actions load 2 rounds.
  get isMagFed() {
    if (!this.db) return true;
    if (this.db.magFed === false) return false;
    if (this.db.cylinderCapacity) return false;
    const action = (this.db.actionType || '').toLowerCase();
    return !(action.includes('revolver') || action.includes('break') || action.includes('tube') || action.includes('pump') || action.includes('bolt'));
  }

  get reloadApCost() {
    return (this.db && this.db.reloadApCost) || 1;
  }

  reload() {
    if (this.currentMagazine >= this.magCapacity) {
      log(`${this.name} magazine is already full.`);
      return false;
    }
    // Prefer global player inventory reserve if present
    const globalReserve = (typeof player !== 'undefined' && player.inventory && player.inventory.ammoReserve && (player.inventory.ammoReserve[this.currentAmmoType] || 0)) || 0;
    const localReserve = this.reserveAmmo[this.currentAmmoType] || 0;
    const totalReserve = globalReserve + localReserve;
    if (totalReserve <= 0) {
      log(`No ${this.currentAmmoType} ammo in reserve to reload.`);
      return false;
    }

    const needed = this.isMagFed
      ? this.magCapacity - this.currentMagazine
      : Math.min(2, this.magCapacity - this.currentMagazine);
    const toLoad = Math.min(needed, totalReserve);
    // consume global first
    let consumedFromGlobal = 0;
    if (globalReserve > 0) {
      consumedFromGlobal = Math.min(globalReserve, toLoad);
      player.inventory.ammoReserve[this.currentAmmoType] -= consumedFromGlobal;
    }
    const remainingToLoad = toLoad - consumedFromGlobal;
    if (remainingToLoad > 0) {
      this.reserveAmmo[this.currentAmmoType] = (this.reserveAmmo[this.currentAmmoType] || 0) - remainingToLoad;
    }
    this.currentMagazine += toLoad;
    log(`${this.name} reloaded ${toLoad} rounds (${consumedFromGlobal} from stash). Magazine is now ${this.currentMagazine}/${this.magCapacity}.`);
    return true;
  }

  clearJam() {
    if (!this.isJammed) {
      log(`${this.name} is not jammed.`);
      return false;
    }

    this.isJammed = false;
    log(`${this.name} jam is cleared.`);
    return true;
  }
}

// EXP thresholds for stalker rank progression.
const RANK_PROGRESSION = [
  { rank: 'Rookie', exp: 0 },
  { rank: 'Experienced', exp: 100 },
  { rank: 'Professional', exp: 300 },
  { rank: 'Veteran', exp: 600 },
  { rank: 'Expert', exp: 1000 },
  { rank: 'Master', exp: 1500 },
  { rank: 'Legend', exp: 2500 },
];

class Player {
  constructor() {
    this.x = 2;
    this.y = 2;
    this.maxHp = 100;
    this.permHP = 100;
    this.tempHP = 0;
    this.tempHPDuration = 0;
    this.statusEffects = { bleeding: false, toxicBleed: false, irradiated: false, prone: false };
    this.ap = 4;
    this.mp = 4;
    this.stats = {
      S: 10,
      P: 10,
      A: 10,
      I: 10,
    };
    // equipment state
      this._equippedWeapon = null; // Weapon instance (internal)
      this._equippedArmor = null; // armor DB entry (internal)
    this.physDR = 0; // from armor
    this.anomDR = 0; // from armor
    this.maxMP = 4; // may be modified by armor
    this.activeDetector = null;
    this.artifactSlots = [null, null, null, null, null];
    // Economy and inventory
    this.ru = 1000; // starting RU
    this.inventory = {
      items: [], // {id,name,weightKg,qty,type}
      ammoReserve: {}, // {ammoType: rounds}
      backpack: null, // equipped backpack id
      carryCapacityBase: 40.0,
    };
    this.carryCapacityBonus = 0;
    this.armorMods = { slotA: null, slotB: null };
    this.currentCarryWeight = 0;
    this.rank = 'Rookie';
    this.exp = 0;
    this.activePerks = [];
    this.combatReloadFree = false;
    this.radiation = 0; // 0-100 accumulated rads
    this.mpSpentThisTurn = 0;
    this.doubleTapUsedThisTurn = false;
    this.adrenalineUsedThisCombat = false;
    this.artifactPhysDRBypass = 0;
    this.artifactKillRefundAp = false;
    this.artifactBleedReduction = 0;
    this.artifactBleedImmune = false;
    this.blackStarCharges = 0;
    this.overwatchReady = false;
    this.hunger = 10; // 0-10 scale, depletes with movement/travel
    this.thirst = 10;
    this.tiredness = 10;
  }

  calculateCarryWeight() {
    let weight = 0;
    // items
    this.inventory.items.forEach((it) => {
      weight += (it.weightKg || 0) * (it.qty || 1);
    });
    // equipped gear
    if (this._equippedWeapon && this._equippedWeapon.db && this._equippedWeapon.db.weightKg) weight += this._equippedWeapon.db.weightKg;
    if (this._equippedWeapon && this._equippedWeapon.installedAttachments) {
      this._equippedWeapon.installedAttachments.forEach((att) => {
        weight += att.weightKg || 0;
      });
    }
    if (this._equippedArmor && this._equippedArmor.weightKg) weight += this._equippedArmor.weightKg;
    if (this.artifactSlots && this.artifactSlots.length) {
      this.artifactSlots.forEach((artifactId) => {
        if (!artifactId) return;
        const art = ARTIFACT_DB[artifactId];
        if (!art) return;
        weight += (art.weightKg || 0);
      });
    }
    this.currentCarryWeight = weight;
    return weight;
  }

  isDepleted() {
    return this.hunger <= 0 || this.thirst <= 0 || this.tiredness <= 0;
  }

  get perkSlots() {
    return PERK_SLOTS_BY_RANK[this.rank] || 0;
  }

  applyCarryEffects() {
    const baseCap = hasPerk(this, 'PackMule') ? 50 : this.inventory.carryCapacityBase;
    const totalCap = baseCap + (this.carryCapacityBonus || 0) + (this.artifactCarryBonus || 0);
    this.calculateCarryWeight();
    const baseMaxMP = ((this._equippedArmor && this._equippedArmor.mp) || 4) + (this.artifactMpBonus || 0);
    const heavyWeapon = this._equippedWeapon && this._equippedWeapon.db && this._equippedWeapon.db.maxMpWhileHeld;
    const ignoresHeavyPenalty = hasPerk(this, 'WalkingTank') || hasArmorMod('AdvancedHydraulics');
    const weaponClamp = (heavyWeapon && !ignoresHeavyPenalty) ? this._equippedWeapon.db.maxMpWhileHeld : baseMaxMP;
    const isStarving = this.isDepleted();
    if (this.currentCarryWeight > totalCap) {
      // overweight: halve base max MP once (doubled penalty while starving)
      const overweightDivisor = isStarving ? 4 : 2;
      this.maxMP = Math.max(2, Math.floor(Math.min(baseMaxMP, weaponClamp) / overweightDivisor));
    } else {
      this.maxMP = Math.min(baseMaxMP, weaponClamp);
    }
    if (this.mp > this.maxMP) this.mp = this.maxMP;
  }

  applyArtifactStatBonuses() {
    // Reset base mod deductions from artifacts
    let totalAnomPenalty = 0;
    let carryBonus = 0;
    let regenBonus = 0;
    let mpBonusAdd = 0;
    let apBonusAdd = 0;
    let anomalyAvoidanceAdd = 0;
    let physDRBonusAdd = 0;
    let anomDRBonusAdd = 0;
    let physDRBypassAdd = 0;
    let bleedReductionAdd = 0;
    this.artifactAutoPassAnomalies = false;
    this.artifactKillRefundAp = false;
    this.artifactBleedImmune = false;
    this.artifactMaxHpPenalty = 0;
    this.hasBlackStar = false;

    const hasArtifactHandlerPerk = hasPerk(this, 'ArtifactHandler');

    if (this.artifactSlots) {
      this.artifactSlots.forEach((artifactId) => {
        if (!artifactId) return;
        const art = ARTIFACT_DB[artifactId];
        if (!art) return;

        let penalty = art.anomPenalty || 0;
        if (hasArtifactHandlerPerk) penalty /= 2; // Perks reduction
        totalAnomPenalty += penalty;

        if (art.carryWeightBonus) carryBonus += art.carryWeightBonus;
        if (art.hpRegen) regenBonus += art.hpRegen;
        if (art.mpBonus) mpBonusAdd += art.mpBonus;
        if (art.apBonus) apBonusAdd += art.apBonus;
        if (art.anomalyAvoidanceBonus) anomalyAvoidanceAdd += art.anomalyAvoidanceBonus;
        if (art.passAllAnomalies) this.artifactAutoPassAnomalies = true;
        if (art.physDRBonus) physDRBonusAdd += art.physDRBonus;
        if (art.anomDRBonus) anomDRBonusAdd += art.anomDRBonus;
        if (art.bypassPhysDR) physDRBypassAdd += art.bypassPhysDR;
        if (art.bleedReduction) bleedReductionAdd += art.bleedReduction;
        if (art.killRefundAp) this.artifactKillRefundAp = true;
        if (art.immuneBleed) {
          this.artifactBleedImmune = true;
          this.statusEffects.bleeding = false;
        }
        if (art.maxHpPenalty) this.artifactMaxHpPenalty += art.maxHpPenalty;
        if (artifactId === 'theBlackStar') this.hasBlackStar = true;
      });
    }

    this.maxHp = Math.max(50, 100 - this.artifactMaxHpPenalty);
    if (this.permHP > this.maxHp) this.permHP = this.maxHp;

    this.artifactAnomPenalty = totalAnomPenalty;
    this.artifactCarryBonus = carryBonus;
    this.artifactRegen = regenBonus;
    this.artifactMpBonus = mpBonusAdd;
    this.artifactApBonus = apBonusAdd;
    this.artifactAvoidanceBonus = anomalyAvoidanceAdd;
    this.artifactPhysDRBonus = physDRBonusAdd;
    this.artifactAnomDRBonus = anomDRBonusAdd;
    this.artifactPhysDRBypass = physDRBypassAdd;
    this.artifactBleedReduction = bleedReductionAdd;
    if (!this.hasBlackStar) this.blackStarCharges = 0;

    if (this.equippedArmor && typeof applyArmorModsForPlayer === 'function') {
      applyArmorModsForPlayer();
    }
  }

  addItem(item) {
    // item: {id,name,weightKg,qty,type,price}
    const existing = this.inventory.items.find(i => i.id === item.id);
    if (existing) existing.qty = (existing.qty || 0) + (item.qty || 1);
    else this.inventory.items.push(Object.assign({}, item));
    this.applyCarryEffects();
  }

  removeItem(itemId, qty=1) {
    const idx = this.inventory.items.findIndex(i => i.id === itemId);
    if (idx < 0) return false;
    const it = this.inventory.items[idx];
    if ((it.qty || 1) <= qty) this.inventory.items.splice(idx,1);
    else it.qty -= qty;
    this.applyCarryEffects();
    return true;
  }

  get hp() {
    return Math.min(this.maxHp, (this.permHP || 0) + (this.tempHP || 0));
  }

  set hp(value) {
    const total = Math.max(0, Math.min(this.maxHp, value));
    const current = this.hp;
    if (total === current) {
      return;
    }
    if (total < current) {
      this.takeDamage(current - total);
      return;
    }
    // Healing adds to permanent HP first
    const heal = total - current;
    this.permHP = Math.min(this.maxHp, (this.permHP || 0) + heal);
  }

  takeDamage(amount) {
    amount = Math.max(0, amount);
    if (this.tempHP >= amount) {
      this.tempHP -= amount;
      return;
    }
    amount -= this.tempHP;
    this.tempHP = 0;
    this.permHP = Math.max(0, (this.permHP || 0) - amount);
  }

  get strengthMod() {
    return getStatModifier(this, 'S');
  }

  get agilityMod() {
    return getStatModifier(this, 'A');
  }

  get intelligenceMod() {
    return getStatModifier(this, 'I');
  }

  get perceptionMod() {
    return getStatModifier(this, 'P');
  }

  healPermanent(amount) {
    if (amount <= 0) return;
    this.permHP = Math.min(this.maxHp, (this.permHP || 0) + amount);
  }

  // Temporary HP does not stack: a new source only replaces a weaker one,
  // and always refreshes the duration.
  applyTemporaryHP(amount) {
    if (amount <= 0) return;
    const maxTemp = Math.max(0, this.maxHp - (this.permHP || 0));
    this.tempHP = Math.min(maxTemp, Math.max(this.tempHP, amount));
    this.tempHPDuration = hasPerk(this, 'IronWill') ? 8 : 4;
  }

  isAlive() {
    return this.hp > 0;
  }

  hasItem(itemId) {
    return this.inventory.items.some((item) => item.id === itemId && item.qty > 0);
  }

  purgeRadiation(percent) {
    if (!percent) return 0;
    const removed = percent >= 100 ? this.radiation : Math.ceil(this.radiation * (percent / 100));
    this.radiation = Math.max(0, this.radiation - removed);
    this.statusEffects.irradiated = this.radiation > 0;
    return removed;
  }

  addRadiation(amount) {
    this.radiation = Math.min(100, this.radiation + amount);
    this.statusEffects.irradiated = this.radiation > 0;
  }

  get statusText() {
    const statuses = [];
    if (this.statusEffects.bleeding) statuses.push('Bleeding');
    if (this.statusEffects.toxicBleed) statuses.push('Toxic Bleed');
    if (this.statusEffects.irradiated) statuses.push('Irradiated');
    if (this.statusEffects.prone) statuses.push('Prone');
    if (this.activePerks && this.activePerks.length) statuses.push(`Perks: ${this.activePerks.join(', ')}`);
    return statuses.length ? statuses.join(', ') : 'Healthy';
  }

  move(dx, dy) {
    if (gameState.currentTurn !== 'player') {
      log('Wait until your turn to move.');
      return;
    }

    if (this.statusEffects.prone) {
      if (this.ap < 1) {
        log('Cannot stand from prone: not enough AP.');
        return;
      }
      this.ap -= 1;
      this.statusEffects.prone = false;
      log('Player spends 1 AP to stand up from prone.');
    }

    const newX = this.x + dx;
    const newY = this.y + dy;

    if (newX < 0 || newX >= GRID_WIDTH || newY < 0 || newY >= GRID_HEIGHT) {
      log('Cannot move: blocked by border.');
      return;
    }

    if (!attemptMove(this, newX, newY)) {
      return;
    }

    this.mpSpentThisTurn += 1;
    this.hunger = Math.max(0, this.hunger - HUNGER_PER_TILE);
    this.thirst = Math.max(0, this.thirst - THIRST_PER_TILE);
    this.tiredness = Math.max(0, this.tiredness - TIREDNESS_PER_TILE);

    tickAmbientSpawns(); // Triggers background population check on movement

    log(`Player moved to (${this.x}, ${this.y}), MP remaining: ${this.mp}.`);
    updateUI();
    render();
  }

  attack(target, fireMode) {
    const weapon = this.equippedWeapon;

    if (gameState.currentTurn !== 'player') {
      log('Cannot attack outside your turn.');
      return;
    }

    if (!weapon) {
      log('No weapon equipped.');
      return;
    }

    fireMode = fireMode || getSelectedFireMode();
    const isStarving = this.isDepleted();
    const category = getWeaponCategory(weapon);
    const distanceTiles = distance(this, target);

    if (fireMode === 'UBGL') {
      this.fireUnderbarrelGrenade(target);
      return;
    }

    if (fireMode === 'Burst' && !isBurstCapable(weapon)) {
      log(`${weapon.name} is not an automatic weapon and cannot fire bursts.`);
      return;
    }

    let apCost;
    if (fireMode === 'Burst') {
      apCost = getBurstApCost(weapon);
    } else {
      apCost = getSingleShotApCost(weapon, this);
    }
    apCost += isStarving ? 1 : 0;
    if (this.hasBlackStar && this.blackStarCharges <= 0) {
      apCost += 1;
    }
    const roundsToUse = category === 'melee'
      ? 0
      : (fireMode === 'Burst' ? getBurstAmmoCost(weapon, this) : 1);

    if (weapon.isJammed) {
      log('Weapon is jammed. Clear jam before attacking.');
      return;
    }

    if (this.ap < apCost) {
      log(`Not enough AP to ${fireMode} fire. ${apCost} AP required.`);
      return;
    }

    if (weapon.currentMagazine < roundsToUse) {
      log(`Not enough ammo in magazine for ${fireMode} fire. Need ${roundsToUse} round${roundsToUse > 1 ? 's' : ''}.`);
      return;
    }

    const rangeTiles = (weapon && weapon.rangeTiles) || 1;
    if (distance(this, target) > rangeTiles) {
      log('Target is out of range for attack.');
      return;
    }

    this.ap -= apCost;
    const targetWasAlive = target.isAlive();
    const result = weapon.fire(target, fireMode, this.agilityMod);

    if (!weapon.isSilenced) {
      tickAmbientSpawns();
    }

    if (result.hit && hasPerk(this, 'HitAndRun') && category === 'smg') {
      this.mp = Math.min(this.maxMP, this.mp + 1);
      log('Hit and Run grants 1 free MP.');
    }

    if (targetWasAlive && !target.isAlive()) {
      this.registerKill(target);
    }

    if (result.jammed) {
      log('Weapon jammed during the attack. Clear jam before firing again.');
    }

    updateUI();
    render();
  }

  fireUnderbarrelGrenade(target) {
    const weapon = this.equippedWeapon;
    if (!weapon || !weapon.hasAttachment('UBGL')) {
      log('No under-barrel grenade launcher installed.');
      return;
    }
    const apCost = ATTACHMENT_DB.UBGL.apCost + (this.isDepleted() ? 1 : 0);
    if (this.ap < apCost) {
      log(`Not enough AP to fire the UBGL. ${apCost} AP required.`);
      return;
    }
    const victims = enemies.filter((e) => e.isAlive());
    const result = weapon.fireGrenade(target);
    if (result.noAmmo) return;
    this.ap -= apCost;
    tickAmbientSpawns();
    victims.forEach((victim) => {
      if (!victim.isAlive()) this.registerKill(victim);
    });
    updateUI();
    render();
  }

  // Sprint: trade AP for extra movement.
  sprint() {
    if (gameState.currentTurn !== 'player') {
      log('Cannot sprint outside your turn.');
      return;
    }
    const apCost = 2 + (this.isDepleted() ? 1 : 0);
    if (this.ap < apCost) {
      log(`Not enough AP to sprint. ${apCost} AP required.`);
      return;
    }
    const gained = hasPerk(this, 'Sprinter') ? 6 : 4;
    this.ap -= apCost;
    this.mp += gained;
    log(`Player sprints for ${apCost} AP and gains ${gained} MP.`);
    updateUI();
  }

  // Overwatch: hold AP during your turn to take a reaction shot when an
  // enemy moves into line of sight during theirs.
  setOverwatch() {
    if (gameState.currentTurn !== 'player') {
      log('Cannot set overwatch outside your turn.');
      return;
    }
    if (!hasPerk(this, 'Overwatch')) {
      log('Overwatch requires the Overwatch perk.');
      return;
    }
    const weapon = this.equippedWeapon;
    if (getWeaponCategory(weapon) !== 'sniper') {
      log('Overwatch requires a sniper rifle.');
      return;
    }
    if (this.overwatchReady) {
      log('Overwatch is already being held.');
      return;
    }
    const apCost = getSingleShotApCost(weapon, this) + (this.isDepleted() ? 1 : 0);
    if (this.ap < apCost) {
      log(`Not enough AP for Overwatch. ${apCost} AP required.`);
      return;
    }
    this.ap -= apCost;
    this.overwatchReady = true;
    log(`Overwatch set: holding ${apCost} AP for a reaction shot.`);
    updateUI();
  }

  // Suppressive Fire: area denial that strips AP instead of dealing damage.
  suppressiveFire(centerTarget) {
    if (gameState.currentTurn !== 'player') {
      log('Cannot lay down suppressive fire outside your turn.');
      return;
    }
    if (!hasPerk(this, 'SuppressiveFire')) {
      log('Suppressive Fire requires the Suppressive Fire perk.');
      return;
    }
    const weapon = this.equippedWeapon;
    if (getWeaponCategory(weapon) !== 'assault') {
      log('Suppressive Fire requires an assault rifle.');
      return;
    }
    if (weapon.isJammed) {
      log('Weapon is jammed. Clear jam before suppressing.');
      return;
    }
    const center = centerTarget || getTargetInRange();
    if (!center) {
      log('No target in range to suppress.');
      return;
    }
    const apCost = 3 + (this.isDepleted() ? 1 : 0);
    if (this.ap < apCost) {
      log(`Not enough AP for Suppressive Fire. ${apCost} AP required.`);
      return;
    }
    const rounds = getBurstRounds(weapon, this) * 2;
    if (weapon.currentMagazine < rounds) {
      log(`Suppressive Fire needs ${rounds} rounds in the magazine.`);
      return;
    }

    this.ap -= apCost;
    weapon.currentMagazine -= rounds;
    const radiusTiles = Math.max(1, Math.round(cmToTiles(SUPPRESSION_RADIUS_CM)));
    log(`Suppressive fire sprays ${rounds} rounds across ${SUPPRESSION_RADIUS_CM}cm around (${center.x}, ${center.y}).`);

    enemies
      .filter((enemy) => enemy.isAlive() && distance(enemy, center) <= radiusTiles)
      .forEach((enemy) => {
        const roll = rollD20();
        const total = roll.chosen + (enemy.agilityMod || 0);
        if (total >= SUPPRESSION_DC) {
          log(`${enemy.name} keeps their nerve (Agility ${total} vs DC ${SUPPRESSION_DC}).`);
          return;
        }
        enemy.ap = Math.max(0, enemy.ap - 2);
        enemy.pendingApDrain = (enemy.pendingApDrain || 0) + 2;
        log(`${enemy.name} is pinned down (Agility ${total} vs DC ${SUPPRESSION_DC}) and loses 2 AP.`);
      });

    if (!weapon.isSilenced) tickAmbientSpawns();
    updateUI();
    render();
  }

  // Run and Gun: move and shoot as a single action.
  runAndGun(target) {
    if (gameState.currentTurn !== 'player') {
      log('Cannot run and gun outside your turn.');
      return;
    }
    if (!hasPerk(this, 'RunAndGun')) {
      log('Run and Gun requires the Run and Gun perk.');
      return;
    }
    const weapon = this.equippedWeapon;
    if (getWeaponCategory(weapon) !== 'smg') {
      log('Run and Gun requires a submachine gun.');
      return;
    }
    if (weapon.isJammed) {
      log('Weapon is jammed. Clear jam before firing.');
      return;
    }
    if (!weapon.isLoaded) {
      log('Magazine is empty.');
      return;
    }
    const apCost = 2 + (this.isDepleted() ? 1 : 0);
    if (this.ap < apCost) {
      log(`Not enough AP for Run and Gun. ${apCost} AP required.`);
      return;
    }

    this.ap -= apCost;
    this.mp += 2;
    log(`Run and Gun: ${apCost} AP for 2 MP and a shot on the move.`);

    const victim = target || getTargetInRange();
    if (!victim) {
      log('No target in range yet - use the 2 MP to close in.');
      updateUI();
      return;
    }
    const wasAlive = victim.isAlive();
    weapon.fire(victim, 'Single', this.agilityMod);
    if (!weapon.isSilenced) tickAmbientSpawns();
    if (wasAlive && !victim.isAlive()) this.registerKill(victim);
    updateUI();
    render();
  }

  // Double Tap: two pistol shots for the price of one and a half.
  doubleTap(target) {
    if (gameState.currentTurn !== 'player') {
      log('Cannot double tap outside your turn.');
      return;
    }
    if (!hasPerk(this, 'DoubleTap')) {
      log('Double Tap requires the Double Tap perk.');
      return;
    }
    const weapon = this.equippedWeapon;
    if (!isPistolCategory(getWeaponCategory(weapon))) {
      log('Double Tap requires a sidearm or hand cannon.');
      return;
    }
    if (weapon.isJammed) {
      log('Weapon is jammed. Clear jam before firing.');
      return;
    }
    if (this.doubleTapUsedThisTurn) {
      log('Double Tap can only be used once per turn.');
      return;
    }
    const apCost = getDoubleTapApCost(weapon, this) + (this.isDepleted() ? 1 : 0);
    if (this.ap < apCost) {
      log(`Not enough AP for Double Tap. ${apCost} AP required.`);
      return;
    }
    if (weapon.currentMagazine < 2) {
      log('Double Tap needs 2 rounds in the magazine.');
      return;
    }
    const victim = target || getTargetInRange();
    if (!victim) {
      log('No enemy in range to attack.');
      return;
    }

    this.ap -= apCost;
    this.doubleTapUsedThisTurn = true;
    log('Double Tap: two aimed shots in quick succession.');
    for (let shot = 0; shot < 2; shot += 1) {
      if (!victim.isAlive() || weapon.isJammed || !weapon.isLoaded) break;
      weapon.fire(victim, 'Single', this.agilityMod);
      if (!victim.isAlive()) this.registerKill(victim);
    }
    if (!weapon.isSilenced) tickAmbientSpawns();
    updateUI();
    render();
  }

  registerKill(target) {
    this.awardKillExp(target);
    if (this.artifactKillRefundAp) {
      this.ap += 1;
      log('The Black Star drinks the kill and refunds 1 AP.');
    }
    if (this.hasBlackStar) {
      this.blackStarCharges = Math.max(0, this.blackStarCharges - 1);
      if (this.blackStarCharges <= 0) {
        log('The Black Star hungers. Weapons cost +1 AP until it is fed.');
      }
    }
  }

  awardKillExp(target) {
    const exp = Math.max(1, Math.round((target.maxHp || 30) / 5));
    this.exp += exp;
    log(`Gained ${exp} EXP for defeating ${target.name}. Total EXP: ${this.exp}.`);
    this.updateRank();
  }

  updateRank() {
    const nextRank = RANK_PROGRESSION.filter((entry) => this.exp >= entry.exp).pop();
    if (nextRank && nextRank.rank !== this.rank) {
      this.rank = nextRank.rank;
      log(`Stalker rank increased to ${this.rank}.`);
    }
  }

  reloadWeapon() {
    if (gameState.currentTurn !== 'player') {
      log('Cannot reload outside your turn.');
      return;
    }

    const weapon = this.equippedWeapon;
    const freeReload = hasPerk(this, 'QuickHands') && !this.combatReloadFree;
    const apCost = freeReload ? 0 : weapon.reloadApCost;

    if (this.ap < apCost) {
      log(`Not enough AP to reload. ${apCost} AP required.`);
      return;
    }

    const reloaded = weapon.reload();
    if (reloaded) {
      this.ap -= apCost;
      if (freeReload) {
        this.combatReloadFree = true;
        log('Quick Hands: first reload of the fight is free.');
      }
    }

    updateUI();
  }

  clearWeaponJam() {
    if (gameState.currentTurn !== 'player') {
      log('Cannot clear jam outside your turn.');
      return;
    }

    const apCost = hasPerk(this, 'Gunsmith') ? 0 : 1;
    if (this.ap < apCost) {
      log('Not enough AP to clear jam.');
      return;
    }

    const weapon = this.equippedWeapon;
    const cleared = weapon.clearJam();
    if (cleared) {
      this.ap -= apCost;
      updateUI();
    }
  }
}

class Mutant {
  constructor(name, x, y, db = null) {
    this.name = name;
    this.x = x;
    this.y = y;
    this.db = db;
    this.maxHp = (db && db.hp) || 30;
    this.hp = this.maxHp;
    this.physDR = (db && db.physDR) || 0;
    this.anomDR = (db && db.anomDR) || 0;
    this.ap = (db && db.ap) || 4;
    this.mp = (db && db.mp) || 4;
    this.ac = (db && db.ac) || 10;
    this.attackDamage = (db && db.attackDamage) || 6;
    this._agilityMod = (db && db.agilityMod) || 0;
    this.throatLacerationChance = (db && db.throatLacerationChance) || 0.25;
    this._packTacticsEnabled = !!(db && db.packTactics);
    this.activeCamouflage = !!(db && db.activeCamouflage);
    this.panicThreshold = (db && db.panicThreshold) || 0.25;
    this.state = 'normal';
  }

  isAlive() {
    return this.hp > 0;
  }

  get agilityMod() {
    return this._agilityMod;
  }

  get packTactics() {
    return this._packTacticsEnabled && enemies.some((other) => other !== this && other.isAlive() && distance(this, other) <= 1);
  }

  isFleeing() {
    return this.state === 'fleeing' || (this.panicThreshold > 0 && this.hp / this.maxHp <= this.panicThreshold);
  }

  checkPanic() {
    if (this.state !== 'fleeing' && this.panicThreshold > 0 && this.hp / this.maxHp <= this.panicThreshold) {
      this.state = 'fleeing';
      log(`${this.name} panics and tries to fall back!`);
    }
  }

  moveToward(target) {
    if (this.mp <= 0) return;

    if (this.activeCamouflage && Math.random() < 0.2) {
      log(`${this.name} melts into the shadows while closing distance.`);
    }

    const path = findPath({ x: this.x, y: this.y }, { x: target.x, y: target.y }, this);
    
    if (path.length > 1) {
      const nextStep = path[1];
      const cost = getMoveCost(this, nextStep.x, nextStep.y);
      
      if (this.mp >= cost && attemptMove(this, nextStep.x, nextStep.y)) {
        return;
      }
    }

    // Fallback linear caso o A* não encontre rota válida ou o tile esteja bloqueado
    const dx = Math.sign(target.x - this.x);
    const dy = Math.sign(target.y - this.y);
    attemptMove(this, this.x + dx, this.y + dy);
  }

  moveAwayFrom(target) {
    if (this.mp <= 0) {
      return;
    }

    const dx = Math.sign(this.x - target.x) || (Math.random() < 0.5 ? -1 : 1);
    const dy = Math.sign(this.y - target.y) || (Math.random() < 0.5 ? -1 : 1);
    const newX = Math.min(Math.max(0, this.x + dx), GRID_WIDTH - 1);
    const newY = Math.min(Math.max(0, this.y + dy), GRID_HEIGHT - 1);

    if (!attemptMove(this, newX, newY)) {
      return;
    }

    log(`${this.name} retreats to (${this.x}, ${this.y}). MP remaining: ${this.mp}.`);
  }

  attack(target) {
    if (!isAdjacent(this, target)) {
      return;
    }

    const advantage = this.packTactics;
    const attackMod = this.agilityMod;
    log(`${this.name} attacks ${target === player ? 'Player' : target.name}${advantage ? ' with Pack Tactics.' : '.'}`);
    const result = rollAttack(advantage ? 'advantage' : 'standard', attackMod, target.ac);

    if (result.hit) {
      if (tryDesperateParry(this, target)) {
        updateUI();
        render();
        return;
      }
      const damage = calculateDamage(this.attackDamage, 'Standard', getEffectivePhysDR(target, this), 0);
      target.hp = Math.max(0, target.hp - damage);
      log(`${this.name} hits Player for ${damage} damage after armor. Player HP is now ${target.hp}.`);
      if (target === player && Math.random() < this.throatLacerationChance) {
        player.statusEffects.bleeding = true;
        log('Player suffers a throat laceration and begins bleeding.');
      }
      if (this.activeCamouflage && Math.random() < 0.15) {
        log(`${this.name} fades back into cover after the strike.`);
        this.moveAwayFrom(target);
      }
      updateUI();
      render();
    } else {
      log(`${this.name} misses Player.`);
    }
  }
}

// Human NPC enemy class (uses ranks/factions)
class HumanEnemy extends Mutant {
  constructor(name, x, y, faction, rankName, weaponDb, armorDb) {
    super(name, x, y);
    this.faction = faction || 'Bandits';
    this.rank = rankName || 'Rookie';
    this.rankData = (typeof RANKS !== 'undefined' && RANKS[this.rank]) || { ap: 4, mp: 4, d20Mod: 0, moraleHPPercent: 50 };
    this.ap = this.rankData.ap;
    this.mp = this.rankData.mp;
    this.d20Mod = this.rankData.d20Mod || 0;
    this.moraleHPPercent = this.rankData.moraleHPPercent || 50;
    // Gear
    this.equippedWeapon = null;
    this.equippedArmor = null;
    if (weaponDb) this.equipWeaponFromDb(weaponDb);
    if (armorDb) this.equipArmorFromDb(armorDb);
    // Every human has a flat 100 HP baseline; durability comes from the
    // Phys-DR/Anom-DR of their armor, artifacts and attachments instead.
    this.maxHp = 100;
    this.hp = this.maxHp;
    this.statusEffects = { bleeding: false, toxicBleed: false, prone: false };
    this.applyRankGear();
    this.ac = 10 + Math.max(0, this.d20Mod);
    this.state = 'normal'; // normal | fleeing
  }

  equipWeaponFromDb(db) {
    const mag = db.magCapacity || db.cylinderCapacity || db.mag || 0;
    const ammoType = db.ammoType || 'Standard';
    const w = new Weapon(db.name || 'EnemyWeapon', db.baseDamage || 1, mag, ammoType, { Standard: mag, HollowPoint: 0, ArmorPiercing: 0 });
    w.db = db;
    w.owner = this;
    w.rangeTiles = parseRangeToTiles(db.range);
    applyPreAttachedAttachments(w);
    this.equippedWeapon = w;
  }

  equipArmorFromDb(db) {
    this.equippedArmor = db;
    this.physDR = db.physDR || 0;
    this.anomDR = db.anomDR || 0;
    this.maxMP = db.mp || this.mp || 4;
  }

  // Higher-rank humans field better gear, which is where their durability
  // comes from: armor plating mods and, at the top ranks, an artifact.
  applyRankGear() {
    this.armorMods = { slotA: null, slotB: null };
    const rankIndex = RANK_PROGRESSION.findIndex((entry) => entry.rank === this.rank);
    if (rankIndex >= 3) this.armorMods.slotA = 'KevlarWeave';
    if (rankIndex >= 4) this.armorMods.slotB = 'CeramicPlates';
    if (rankIndex >= 5) {
      // Top-rank humans carry a defensive artifact.
      this.physDR = Math.min(MAX_DR, (this.physDR || 0) + 0.05);
      this.anomDR = Math.min(MAX_DR, (this.anomDR || 0) + 0.05);
    }
    if (rankIndex >= 3 && this.equippedWeapon && !this.equippedWeapon.attachments[1]) {
      this.equippedWeapon.installAttachment(1, rankIndex >= 4 ? 'Scope4x' : 'RedDot');
    }
  }

  isFleeing() {
    return this.state === 'fleeing';
  }

  checkMorale(player) {
    if (this.rankData.neverFlees) return;
    const thresholdHp = Math.ceil(this.maxHp * (this.moraleHPPercent / 100));
    if (this.hp <= thresholdHp && !this.isFleeing()) {
      this.state = 'fleeing';
      log(`${this.name} (${this.faction} ${this.rank}) breaks and attempts to flee!`);
    }
  }

  moveAwayFrom(target) {
    if (this.mp <= 0) return;
    const dx = Math.sign(this.x - target.x) || (Math.random() < 0.5 ? -1 : 1);
    const dy = Math.sign(this.y - target.y) || (Math.random() < 0.5 ? -1 : 1);
    const newX = Math.min(Math.max(0, this.x + dx), GRID_WIDTH - 1);
    const newY = Math.min(Math.max(0, this.y + dy), GRID_HEIGHT - 1);
    if (!attemptMove(this, newX, newY)) {
      return;
    }
    log(`${this.name} flees to (${this.x}, ${this.y}). MP remaining: ${this.mp}.`);
  }

  attack(target) {
    if (!this.equippedWeapon) {
      super.attack(target); // Fallback para soco/corpo-a-corpo
      return;
    }

    const dist = distance(this, target);
    if (dist > this.equippedWeapon.rangeTiles) {
      log(`${this.name} is too far to shoot.`);
      return;
    }

    if (!checkLineOfSight(this.x, this.y, target.x, target.y)) {
      log(`${this.name} has no line of sight to Player.`);
      return;
    }

    const shotCost = getSingleShotApCost(this.equippedWeapon, this);
    if (this.ap >= shotCost && this.equippedWeapon.isLoaded) {
      this.ap -= shotCost;
      log(`${this.name} fires ${this.equippedWeapon.name} at Player!`);
      this.equippedWeapon.fire(target, 'Single', this.d20Mod);
      updateUI();
      render();
    } else if (!this.equippedWeapon.isLoaded && this.ap >= 1) {
      this.ap -= 1;
      this.equippedWeapon.reload();
      log(`${this.name} reloads their weapon.`);
    }
  }
}

const player = new Player();
const enemies = [createMutantFromDb(MUTANT_DB.tier1.BlindMaw, 10, 10)];

function createMutantFromDb(dbEntry, x, y) {
  if (!dbEntry) return new Mutant('Mutant', x, y);
  return new Mutant(dbEntry.name, x, y, dbEntry);
}

// Weapons that ship with factory optics or suppressors start with them installed.
const PRE_ATTACHED_NAME_TO_ID = {
  'Suppressor': 'Suppressor',
  'Red Dot': 'RedDot',
  'Red Dot Sight': 'RedDot',
  '4x Scope': 'Scope4x',
  '8x Scope': 'Scope8x',
  'Thermal Scope': 'ThermalScope',
  'Laser': 'LaserSight',
  'Laser Sight': 'LaserSight',
  'UBGL': 'UBGL',
};

function applyPreAttachedAttachments(weapon) {
  if (!weapon || !weapon.db) return;
  if (weapon.db.innateSuppressor) weapon.installAttachment(0, 'Suppressor');
  const preAttached = weapon.db.preAttached || [];
  preAttached.forEach((label, index) => {
    const id = PRE_ATTACHED_NAME_TO_ID[label];
    if (!id) return;
    const slot = weapon.attachments[0] ? 1 : 0;
    if (weapon.attachments[slot]) return;
    weapon.installAttachment(slot, id);
  });
}

function pickRandomMutantByTier(minTier, maxTier) {
  const pool = [];
  Object.keys(MUTANT_DB).forEach((tierKey) => {
    const tier = parseInt(tierKey.replace('tier', '')) || 1;
    if (tier < minTier || tier > maxTier) return;
    Object.keys(MUTANT_DB[tierKey]).forEach((key) => {
      pool.push(MUTANT_DB[tierKey][key]);
    });
  });
  if (pool.length === 0) return null;
  return pool[Math.floor(Math.random() * pool.length)];
}

// Helpers: pick random weapon/armor DB entries by tier range
function rankToTierRange(rankName) {
  switch (rankName) {
    case 'Rookie': return [1,2];
    case 'Experienced': return [1,2];
    case 'Professional': return [2,3];
    case 'Veteran': return [3,4];
    case 'Expert': return [4,4];
    case 'Master': return [4,5];
    case 'Legend': return [5,5];
    default: return [1,2];
  }
}

function pickRandomWeaponByTier(minTier, maxTier) {
  const pool = [];
  Object.keys(WEAPON_DB).forEach((cat) => {
    Object.keys(WEAPON_DB[cat]).forEach((key) => {
      const db = WEAPON_DB[cat][key];
      const tier = db.tier || 1;
      if (tier >= minTier && tier <= maxTier) pool.push(db);
    });
  });
  if (pool.length === 0) return null;
  return pool[Math.floor(Math.random() * pool.length)];
}

function pickRandomArmorByTier(minTier, maxTier) {
  const pool = [];
  Object.keys(ARMOR_DB).forEach((tierKey) => {
    const group = ARMOR_DB[tierKey];
    Object.keys(group).forEach((key) => {
      const db = group[key];
      const tier = parseInt(tierKey.replace('tier','')) || 1;
      if (tier >= minTier && tier <= maxTier) pool.push(db);
    });
  });
if (pool.length === 0) return null;
  return pool[Math.floor(Math.random() * pool.length)];
}

// INSIRA ESTA FUNÇÃO AQUI
function pickRankFromFaction(factionName) {
  const roll = Math.random();
  if (roll < 0.50) return 'Rookie';
  if (roll < 0.75) return 'Experienced';
  if (roll < 0.90) return 'Professional';
  if (roll < 0.98) return 'Veteran';
  return 'Master';
}

let explorationTurnCounter = 0;

// Background d20 loop: periodically rolls for wandering squads entering the map perimeter
function tickAmbientSpawns() {
    explorationTurnCounter++;
    if (explorationTurnCounter % 10 !== 0) return;

    const currentZone = MACRO_MAP_DB.find(z => z.id === macroState.currentZoneId) || { baseHazardModifier: 1, tier: 1 };
    const spawnChance = 0.10 + (currentZone.baseHazardModifier * 0.05);
    if (Math.random() > spawnChance) return;

    const roll = rollD20().chosen;
    let count = 0;
    let spawnBoss = false;

    if (roll >= 10 && roll <= 16) count = 2;
    else if (roll >= 17 && roll <= 19) count = 3;
    else if (roll === 20) { count = 3; spawnBoss = true; }

    if (count === 0) return;

    const edge = Math.floor(Math.random() * 4);
    const spawnX = edge === 0 ? Math.floor(Math.random() * GRID_WIDTH) : edge === 1 ? GRID_WIDTH - 1 : edge === 2 ? Math.floor(Math.random() * GRID_WIDTH) : 0;
    const spawnY = edge === 0 ? 0 : edge === 1 ? GRID_HEIGHT - 1 : edge === 2 ? GRID_HEIGHT - 1 : Math.floor(Math.random() * GRID_HEIGHT);

    const allowedFactions = currentZone.allowedFactions || ["Mutant"];
    let faction = allowedFactions[Math.floor(Math.random() * allowedFactions.length)];
    if (faction === "Zombie") faction = "Mutant";

    log(`[AMBIENT] Movement detected at the map perimeter. (${faction} activity)`);
    generateEncounter(faction, spawnX, spawnY, count, spawnBoss, currentZone.tier);
}

// Encounter generation according to d20 roll rules
function generateEncounter(factionName, centerX = 8, centerY = 8, overrideCount = null, spawnBossOverride = false, tierOverride = null) {
  player.combatReloadFree = false;
  player.adrenalineUsedThisCombat = false;
  const roll = rollD20().chosen;
  let count = overrideCount !== null ? overrideCount : 3;

  if (overrideCount === null) {
    if (roll >= 1 && roll <= 6) count = 2;
    else if (roll >= 7 && roll <= 13) count = 3;
    else if (roll >= 14 && roll <= 18) count = 4;
    else if (roll === 19) count = 5;
    else if (roll === 20) count = 0; // will spawn boss + squad
  }

  const spawnBoss = spawnBossOverride || (overrideCount === null && roll === 20);
  const tier = tierOverride || 1;

  log(`Encounter roll: ${roll} -> spawning ${spawnBoss ? 'Boss+Squad' : count} for faction ${factionName}.`);

  if (factionName === 'Mutants' || factionName === 'Mutant') {
    if (spawnBoss) {
      // NOTE: MUTANT_DB only defines tier1-tier3; using the actual highest-tier
      // mutants available (ChimeraAlpha, Controller) as boss candidates instead
      // of the nonexistent tier4/tier5 entries.
      const bossCandidates = [
        MUTANT_DB.tier3.ChimeraAlpha,
        MUTANT_DB.tier3.Controller,
      ];
      const bossDb = bossCandidates[Math.floor(Math.random() * bossCandidates.length)];
      const boss = createMutantFromDb(bossDb, centerX, centerY);
      boss.isAggroed = false; // Ambient spawn starts unalerted
      enemies.push(boss);

      for (let i = 0; i < 3; i++) {
        const db = pickRandomMutantByTier(1, 2);
        const ex = Math.min(Math.max(0, centerX + (i + 1)), GRID_WIDTH - 1);
        const ey = Math.min(Math.max(0, centerY + (i % 2 === 0 ? 1 : -1)), GRID_HEIGHT - 1);
        if (db) {
          const m = createMutantFromDb(db, ex, ey);
          m.isAggroed = false;
          enemies.push(m);
        }
      }
      return;
    }

    for (let i = 0; i < count; i++) {
      const mTier = tierOverride ? Math.min(3, tier) : (roll <= 6 ? 1 : roll <= 13 ? 1 : 2);
      const db = pickRandomMutantByTier(mTier, Math.min(3, mTier + 1));
      const ex = Math.min(Math.max(0, centerX + (Math.floor(Math.random() * 3) - 1)), GRID_WIDTH - 1);
      const ey = Math.min(Math.max(0, centerY + (Math.floor(Math.random() * 3) - 1)), GRID_HEIGHT - 1);
      if (db) {
        const m = createMutantFromDb(db, ex, ey);
        m.isAggroed = false;
        enemies.push(m);
      }
    }
    return;
  }

  if (spawnBoss) {
    // Boss + 3 minions
    const bossRank = 'Legend';
    const bossWeapon = pickRandomWeaponByTier(...rankToTierRange(bossRank));
    const bossArmor = pickRandomArmorByTier(...rankToTierRange(bossRank));
    const boss = new HumanEnemy(`${factionName} Boss`, centerX, centerY, factionName, bossRank, bossWeapon, bossArmor);
    boss.isAggroed = false;
    enemies.push(boss);
    for (let i=0;i<3;i++) {
      const rank = pickRankFromFaction(factionName);
      const w = pickRandomWeaponByTier(...rankToTierRange(rank));
      const a = pickRandomArmorByTier(...rankToTierRange(rank));
      const e = new HumanEnemy(`${factionName} Grunt`, centerX + (i+1), centerY + (i%2===0?1:-1), factionName, rank, w, a);
      e.isAggroed = false;
      enemies.push(e);
    }
    return;
  }

  for (let i=0;i<count;i++) {
    const rank = pickRankFromFaction(factionName);
    const w = pickRandomWeaponByTier(...rankToTierRange(rank));
    const a = pickRandomArmorByTier(...rankToTierRange(rank));
    const ex = Math.min(Math.max(0, centerX + (Math.floor(Math.random()*3)-1)), GRID_WIDTH - 1);
    const ey = Math.min(Math.max(0, centerY + (Math.floor(Math.random()*3)-1)), GRID_HEIGHT - 1);
    const e = new HumanEnemy(`${factionName} Thug`, ex, ey, factionName, rank, w, a);
    e.isAggroed = false;
    enemies.push(e);
  }
}

function updateUI() {
  const weapon = player && player.equippedWeapon;
  renderArtifactSlots();
  renderPerksPanel();
  const foodEl = document.getElementById('foodValue');
  if (foodEl) foodEl.textContent = player.hunger.toFixed(1);
  const thirstEl = document.getElementById('thirstValue');
  if (thirstEl) thirstEl.textContent = player.thirst.toFixed(1);
  const fatigueEl = document.getElementById('fatigueValue');
  if (fatigueEl) fatigueEl.textContent = player.tiredness.toFixed(1);
  if (typeof hpValue !== 'undefined' && hpValue) hpValue.textContent = player.hp;
  if (typeof apValue !== 'undefined' && apValue) apValue.textContent = player.ap;
  if (typeof mpValue !== 'undefined' && mpValue) mpValue.textContent = player.mp;
  if (typeof turnValue !== 'undefined' && turnValue) turnValue.textContent = gameState.currentTurn === 'player' ? 'Player' : 'Mutant';
  const permHpEl = document.getElementById('permHPValue');
  if (permHpEl) permHpEl.textContent = player.permHP;
  const tempHpEl = document.getElementById('tempHPValue');
  if (tempHpEl) tempHpEl.textContent = player.tempHP;
  const statusEl = document.getElementById('statusValue');
  if (statusEl) statusEl.textContent = player.statusText;
  const radiationEl = document.getElementById('radiationValue');
  if (radiationEl) radiationEl.textContent = player.radiation;
  const combatStatusEl = document.getElementById('combatStatusValue');
  if (combatStatusEl) combatStatusEl.textContent = player.statusText;
  const combatPermHP = document.getElementById('combatPermHPValue');
  if (combatPermHP) combatPermHP.textContent = player.permHP;
  const combatTempHP = document.getElementById('combatTempHPValue');
  if (combatTempHP) combatTempHP.textContent = player.tempHP;

  if (weapon) {
    if (typeof weaponAmmoValue !== 'undefined' && weaponAmmoValue) weaponAmmoValue.textContent = `${weapon.currentMagazine}/${weapon.magCapacity}`;
    const localReserve = weapon.reserveAmmo[weapon.currentAmmoType] || 0;
    const stashReserve = (player.inventory && player.inventory.ammoReserve && player.inventory.ammoReserve[weapon.currentAmmoType]) || 0;
    if (typeof weaponReserveValue !== 'undefined' && weaponReserveValue) weaponReserveValue.textContent = `${localReserve + stashReserve}`;
    if (typeof weaponStatusValue !== 'undefined' && weaponStatusValue) weaponStatusValue.textContent = weapon.isJammed ? 'Jammed' : 'Loaded';
  } else {
    if (typeof weaponAmmoValue !== 'undefined' && weaponAmmoValue) weaponAmmoValue.textContent = '-/-';
    if (typeof weaponReserveValue !== 'undefined' && weaponReserveValue) weaponReserveValue.textContent = '0';
    if (typeof weaponStatusValue !== 'undefined' && weaponStatusValue) weaponStatusValue.textContent = '-';
  }

  // Carry and RU
  const carryKg = (player && typeof player.calculateCarryWeight === 'function') ? player.calculateCarryWeight() : 0;
  const cap = (player && player.inventory && (player.inventory.carryCapacityBase + (player.carryCapacityBonus||0))) || 40;
  const carryText = `${carryKg.toFixed(1)} / ${cap} kg`;
  const carryEl = document.getElementById('carryValue');
  if (carryEl) carryEl.textContent = carryText;
  const expEl = document.getElementById('expValue');
  if (expEl) expEl.textContent = player.exp;
  const rankEl = document.getElementById('rankValue');
  if (rankEl) rankEl.textContent = player.rank;
  const currentZone = MACRO_MAP_DB.find((z) => z.id === macroState.currentZoneId);
  if (currentZone) {
    const sectorEl = document.getElementById('sectorValue');
    if (sectorEl) sectorEl.textContent = `${currentZone.name} (Tier ${currentZone.tier})`;
    const sectorNameEl = document.getElementById('sectorName');
    if (sectorNameEl) sectorNameEl.textContent = currentZone.name;
  }
  const ruEl = document.getElementById('ruValue');
  if (ruEl) ruEl.textContent = (player && player.ru) || 0;

  // Defensive button toggles
  if (attackButton) {
    const attackApCost = getSelectedFireMode() === 'Burst'
      ? getBurstApCost(weapon)
      : getSingleShotApCost(weapon, player);
    attackButton.textContent = `Attack (${attackApCost} AP)`;
    attackButton.disabled = (
      gameState.currentTurn !== 'player' ||
      (player && player.ap < attackApCost) ||
      !(weapon && weapon.isLoaded) ||
      (weapon && weapon.isJammed)
    );
  }
  if (throwBoltButton) {
    throwBoltButton.disabled = (
      gameState.currentTurn !== 'player' ||
      (player && player.ap < 1) ||
      gameState.boltMode
    );
  }
  if (reloadButton) {
    reloadButton.disabled = (
      gameState.currentTurn !== 'player' ||
      (player && player.ap < 1) ||
      !(weapon) ||
      (weapon.currentMagazine >= weapon.magCapacity && weapon.currentMagazine !== undefined) ||
      ((weapon.reserveAmmo && (weapon.reserveAmmo[weapon.currentAmmoType] || 0)) <= 0 && !(player && player.inventory && player.inventory.ammoReserve && player.inventory.ammoReserve[weapon.currentAmmoType]))
    );
  }
  if (clearJamButton) {
    clearJamButton.disabled = (
      gameState.currentTurn !== 'player' ||
      (player && player.ap < 1) ||
      !(weapon && weapon.isJammed)
    );
  }
  if (sprintButton) {
    sprintButton.disabled = gameState.currentTurn !== 'player' || (player && player.ap < 2);
  }

  // Perk-granted actions only appear once the perk is slotted.
  const weaponCategory = getWeaponCategory(weapon);
  const perkActionButtons = [
    {
      button: overwatchButton,
      perk: 'Overwatch',
      matches: weaponCategory === 'sniper',
      apCost: getSingleShotApCost(weapon, player),
    },
    { button: suppressiveFireButton, perk: 'SuppressiveFire', matches: weaponCategory === 'assault', apCost: 3 },
    { button: runAndGunButton, perk: 'RunAndGun', matches: weaponCategory === 'smg', apCost: 2 },
    {
      button: doubleTapButton,
      perk: 'DoubleTap',
      matches: isPistolCategory(weaponCategory),
      apCost: getDoubleTapApCost(weapon, player),
    },
  ];
  perkActionButtons.forEach(({ button, perk, matches, apCost }) => {
    if (!button) return;
    const available = hasPerk(player, perk);
    button.style.display = available ? '' : 'none';
    if (!available) return;
    button.textContent = `${PERK_DB[perk].name} (${apCost} AP)`;
    button.disabled = (
      gameState.currentTurn !== 'player' ||
      player.ap < apCost ||
      !matches ||
      (weapon && weapon.isJammed) ||
      (perk !== 'Overwatch' && !(weapon && weapon.isLoaded)) ||
      (perk === 'Overwatch' && player.overwatchReady)
    );
  });
}

// PDA / Tab UI initialization
function initPdaTabs() {
  const tabs = Array.from(document.querySelectorAll('.pda-tab'));
  tabs.forEach((btn) => btn.addEventListener('click', () => showPdaTab(btn.dataset.tab)));
  // default tab
  showPdaTab('character');
  populateEquipmentPanel();
  populateStashPanel();
  populateConsumablesList();
}

function showPdaTab(name) {
  const panels = { character: 'tab-character', equipment: 'tab-equipment', stash: 'tab-stash', combat: 'tab-combat', map: 'tab-map' };
  Object.values(panels).forEach(id => { const el = document.getElementById(id); if (el) el.style.display = 'none'; });
  const target = document.getElementById(panels[name]); if (target) target.style.display = 'block';

  // update active tab visual
  document.querySelectorAll('.pda-tab').forEach(t => t.classList.remove('active'));
  const tabBtn = Array.from(document.querySelectorAll('.pda-tab')).find(t => t.dataset.tab === name);
  if (tabBtn) tabBtn.classList.add('active');
}

function populateEquipmentPanel() {
  const primary = document.getElementById('primaryWeaponSelect');
  const secondary = document.getElementById('secondaryWeaponSelect');
  const ammoP = document.getElementById('ammoTypePrimary');
  const ammoS = document.getElementById('ammoTypeSecondary');
  const fireP = document.getElementById('fireModePrimary');
  const fireS = document.getElementById('fireModeSecondary');
  const bodySuit = document.getElementById('bodySuitSelect');
  const armorModA = document.getElementById('armorModASelect');
  const armorModB = document.getElementById('armorModBSelect');
  const backpack = document.getElementById('backpackSelect');

  if (primary) primary.innerHTML = '';
  if (secondary) secondary.innerHTML = '';
  if (bodySuit) bodySuit.innerHTML = '';
  if (armorModA) armorModA.innerHTML = '';
  if (armorModB) armorModB.innerHTML = '';
  if (backpack) backpack.innerHTML = '';

  Object.keys(WEAPON_DB || {}).forEach((cat) => {
    Object.keys(WEAPON_DB[cat]).forEach((k) => {
      const w = WEAPON_DB[cat][k];
      const opt = document.createElement('option'); opt.value = `${cat}|${k}`; opt.textContent = w.name || k;
      if (primary) primary.appendChild(opt.cloneNode(true));
      if (secondary) secondary.appendChild(opt.cloneNode(true));
    });
  });

  Object.keys(ARMOR_DB || {}).forEach((tierKey) => {
    Object.keys(ARMOR_DB[tierKey]).forEach((k) => {
      const armor = ARMOR_DB[tierKey][k];
      const opt = document.createElement('option'); opt.value = `${tierKey}|${k}`; opt.textContent = armor.name || k;
      if (bodySuit) bodySuit.appendChild(opt.cloneNode(true));
    });
  });

  const armorMods = Object.keys(ARMOR_MOD_DB || {});
  if (armorModA) {
    const none = document.createElement('option'); none.value='none'; none.textContent='None'; armorModA.appendChild(none);
    armorMods.forEach((k) => {
      const mod = ARMOR_MOD_DB[k];
      const opt = document.createElement('option'); opt.value = k; opt.textContent = mod.name;
      armorModA.appendChild(opt);
    });
  }
  if (armorModB) {
    const none = document.createElement('option'); none.value='none'; none.textContent='None'; armorModB.appendChild(none);
    armorMods.forEach((k) => {
      const mod = ARMOR_MOD_DB[k];
      const opt = document.createElement('option'); opt.value = k; opt.textContent = mod.name;
      armorModB.appendChild(opt);
    });
  }

  const backpacks = [
    { id: 'none', name:'None', bonus:0 },
    { id: 'backpack_small', name:'Small Canvas Sack (+10kg)', bonus:10 },
    { id: 'backpack_tourist', name:'Tourist Frame (+50kg)', bonus:50 }
  ];
  if (backpack) {
    backpacks.forEach((bp)=>{
      const opt = document.createElement('option'); opt.value = bp.id; opt.textContent = bp.name; backpack.appendChild(opt);
    });
  }

  ['Standard','HollowPoint','ArmorPiercing','Dart'].forEach((t) => {
    const o1 = document.createElement('option'); o1.value = t; o1.textContent = t; if (ammoP) ammoP.appendChild(o1);
    const o2 = document.createElement('option'); o2.value = t; o2.textContent = t; if (ammoS) ammoS.appendChild(o2);
  });
  populateFireModeOptions();
  populateAttachmentSlots();

  if (bodySuit) bodySuit.addEventListener('change', (e)=> { equipItem('armor', e.target.value); updateArmorModSlotVisibility(); });
  if (primary) primary.addEventListener('change', (e)=> equipItem('weapon', e.target.value));
  if (ammoP) ammoP.addEventListener('change', (e)=> {
    if (player.equippedWeapon) {
      player.equippedWeapon.currentAmmoType = e.target.value;
      updateUI();
    }
  });
  if (fireP) fireP.addEventListener('change', (e)=> {
    if (player.equippedWeapon) {
      player.equippedWeapon.fireMode = e.target.value;
      updateUI();
    }
  });
  if (backpack) backpack.addEventListener('change', (e)=> { handleBackpackChange(e.target.value); });
  if (armorModA) armorModA.addEventListener('change', (e)=> { handleArmorModChange('slotA', e.target.value); });
  if (armorModB) armorModB.addEventListener('change', (e)=> { handleArmorModChange('slotB', e.target.value); });

  updateArmorModSlotVisibility();
}

// Fire modes depend on the weapon: only automatic weapons can burst, and the
// UBGL mode only appears when a grenade launcher is attached.
function populateFireModeOptions() {
  const weapon = player && player.equippedWeapon;
  const modes = ['Single'];
  if (weapon && isBurstCapable(weapon) && weapon.magCapacity >= 3) modes.push('Burst');
  if (weapon && weapon.hasAttachment('UBGL')) modes.push('UBGL');

  [['fireModePrimary', true], ['fireModeSecondary', false]].forEach(([id, isPrimary]) => {
    const select = document.getElementById(id);
    if (!select) return;
    const previous = select.value;
    select.innerHTML = '';
    modes.forEach((mode) => {
      const option = document.createElement('option');
      option.value = mode;
      option.textContent = mode;
      select.appendChild(option);
    });
    if (modes.includes(previous)) select.value = previous;
    else if (isPrimary && weapon) weapon.fireMode = select.value;
  });
}

// Two attachment slots per weapon, chosen from ATTACHMENT_DB.
function populateAttachmentSlots() {
  const container = document.getElementById('weaponAttachments');
  if (!container) return;
  container.innerHTML = '';
  const weapon = player && player.equippedWeapon;
  const title = document.createElement('div');
  title.textContent = weapon ? `Attachments (2 slots) - ${weapon.name}` : 'Attachments: no weapon equipped';
  container.appendChild(title);
  if (!weapon) return;

  [0, 1].forEach((slotIndex) => {
    const row = document.createElement('div');
    row.style.display = 'flex';
    row.style.alignItems = 'center';
    row.style.gap = '6px';
    row.style.marginTop = '4px';
    const label = document.createElement('label');
    label.textContent = `Slot ${slotIndex + 1}`;
    const select = document.createElement('select');
    const none = document.createElement('option');
    none.value = 'none';
    none.textContent = 'None';
    select.appendChild(none);
    Object.keys(ATTACHMENT_DB).forEach((id) => {
      const owned = player.hasItem(id) || weapon.hasAttachment(id);
      if (!owned) return;
      const option = document.createElement('option');
      option.value = id;
      option.textContent = ATTACHMENT_DB[id].name;
      select.appendChild(option);
    });
    select.value = weapon.attachments[slotIndex] || 'none';
    select.addEventListener('change', (event) => handleAttachmentChange(slotIndex, event.target.value));
    row.appendChild(label);
    row.appendChild(select);
    const description = document.createElement('span');
    description.style.fontSize = '0.9rem';
    const installed = weapon.attachments[slotIndex] && ATTACHMENT_DB[weapon.attachments[slotIndex]];
    description.textContent = installed ? installed.description : '';
    row.appendChild(description);
    container.appendChild(row);
  });
}

function handleAttachmentChange(slotIndex, attachmentId) {
  const weapon = player && player.equippedWeapon;
  if (!weapon) return;
  const id = attachmentId === 'none' ? null : attachmentId;
  const inCombat = gameMode === 'TACTICAL' && gameState.currentTurn === 'player';
  const apCost = hasPerk(player, 'FieldTechnician') ? 0 : 1;
  if (inCombat && player.ap < apCost) {
    log('Not enough AP to swap attachments.');
    populateAttachmentSlots();
    return;
  }
  if (id && !player.hasItem(id)) {
    log(`You do not own a ${ATTACHMENT_DB[id].name}. Buy one from the trader first.`);
    populateAttachmentSlots();
    return;
  }
  const removed = weapon.attachments[slotIndex];
  if (!weapon.installAttachment(slotIndex, id)) {
    populateAttachmentSlots();
    return;
  }
  if (removed) {
    const def = ATTACHMENT_DB[removed];
    player.addItem({ id: removed, name: def.name, weightKg: def.weightKg || 0, qty: 1, type: 'attachment', price: def.price });
  }
  if (id) player.removeItem(id, 1);
  if (inCombat && apCost > 0) player.ap -= apCost;
  log(id ? `Installed ${ATTACHMENT_DB[id].name} on ${weapon.name}.` : `Removed the attachment from slot ${slotIndex + 1}.`);
  populateAttachmentSlots();
  populateFireModeOptions();
  player.applyCarryEffects();
  updateUI();
}

// Perk slots unlock with stalker rank; each slot picks one perk from PERK_DB.
function renderPerksPanel() {
  const container = document.getElementById('perksList');
  if (!container) return;
  container.innerHTML = '';
  const slots = player.perkSlots;
  const header = document.createElement('div');
  header.textContent = `Perk slots: ${player.activePerks.length}/${slots} (rank ${player.rank})`;
  container.appendChild(header);

  if (slots === 0) {
    const note = document.createElement('div');
    note.textContent = 'Reach Experienced rank to unlock your first perk slot.';
    container.appendChild(note);
    return;
  }

  for (let slotIndex = 0; slotIndex < slots; slotIndex += 1) {
    const row = document.createElement('div');
    row.style.display = 'flex';
    row.style.flexDirection = 'column';
    const select = document.createElement('select');
    const none = document.createElement('option');
    none.value = 'none';
    none.textContent = `Slot ${slotIndex + 1}: empty`;
    select.appendChild(none);
    Object.keys(PERK_DB).forEach((id) => {
      const perk = PERK_DB[id];
      const takenElsewhere = player.activePerks.includes(id) && player.activePerks[slotIndex] !== id;
      if (takenElsewhere) return;
      const option = document.createElement('option');
      option.value = id;
      option.textContent = `${perk.category}: ${perk.name}${perk.simulated === false ? ' (not simulated)' : ''}`;
      select.appendChild(option);
    });
    select.value = player.activePerks[slotIndex] || 'none';
    select.addEventListener('change', (event) => handlePerkChange(slotIndex, event.target.value));
    const description = document.createElement('span');
    description.style.fontSize = '0.9rem';
    const chosen = PERK_DB[player.activePerks[slotIndex]];
    description.textContent = chosen ? chosen.description : '';
    row.appendChild(select);
    row.appendChild(description);
    container.appendChild(row);
  }
}

function handlePerkChange(slotIndex, perkId) {
  const id = perkId === 'none' ? null : perkId;
  const next = player.activePerks.slice();
  while (next.length < player.perkSlots) next.push(null);
  next[slotIndex] = id;
  player.activePerks = next.filter(Boolean);
  if (id) log(`Perk selected: ${PERK_DB[id].name}.`);
  player.applyArtifactStatBonuses();
  player.applyCarryEffects();
  renderPerksPanel();
  updateUI();
}

function populateStashPanel() {
  // ammo manager
  const ammoMgr = document.getElementById('ammoManager');
  if (!ammoMgr) return;
  ammoMgr.innerHTML = '';
  const types = ['Standard','HollowPoint','ArmorPiercing','Dart'];
  types.forEach((t)=>{
    const row = document.createElement('div'); row.style.display='flex'; row.style.alignItems='center'; row.style.gap='8px'; row.style.marginBottom='6px';
    const label = document.createElement('div'); label.textContent = t + ':'; label.style.width='90px';
    const val = document.createElement('div'); val.id = `ammo_${t}`; val.textContent = (player.inventory.ammoReserve[t]||0);
    const btnm10 = document.createElement('button'); btnm10.textContent='-10'; btnm10.addEventListener('click',()=> modifyAmmo(t,-10));
    const btnm1 = document.createElement('button'); btnm1.textContent='-1'; btnm1.addEventListener('click',()=> modifyAmmo(t,-1));
    const btnp1 = document.createElement('button'); btnp1.textContent='+1'; btnp1.addEventListener('click',()=> modifyAmmo(t,1));
    const btnp10 = document.createElement('button'); btnp10.textContent='+10'; btnp10.addEventListener('click',()=> modifyAmmo(t,10));
    row.appendChild(label); row.appendChild(btnm10); row.appendChild(btnm1); row.appendChild(val); row.appendChild(btnp1); row.appendChild(btnp10);
    ammoMgr.appendChild(row);
  });
}

function modifyAmmo(type, delta) {
  player.inventory.ammoReserve[type] = Math.max(0, (player.inventory.ammoReserve[type]||0) + delta);
  const el = document.getElementById(`ammo_${type}`); if (el) el.textContent = player.inventory.ammoReserve[type];
  updateUI();
}

function populateConsumablesList() {
  const cdiv = document.getElementById('consumablesList');
  if (!cdiv) return;
  cdiv.innerHTML = '';
  const consumableItems = player.inventory.items.filter((it) => it.type === 'consumable');
  if (consumableItems.length === 0) {
    const note = document.createElement('div');
    note.textContent = 'No medical consumables in stash.';
    cdiv.appendChild(note);
    return;
  }

  consumableItems.forEach((inventoryItem) => {
    const def = CONSUMABLES_DB[inventoryItem.id] || { name: inventoryItem.name, description: '' };
    const d = document.createElement('div');
    d.style.marginBottom = '8px';
    d.style.display = 'flex';
    d.style.justifyContent = 'space-between';
    d.style.alignItems = 'center';
    const info = document.createElement('div');
    info.innerHTML = `<strong>${def.name}</strong> x${inventoryItem.qty} <span style="color:#aee59a;font-size:0.92rem;">${def.description || inventoryItem.name}</span>`;
    const btn = document.createElement('button');
    btn.textContent = 'Use';
    btn.disabled = inventoryItem.qty <= 0;
    btn.addEventListener('click', () => {
      useConsumable(inventoryItem.id);
    });
    d.appendChild(info);
    d.appendChild(btn);
    cdiv.appendChild(d);
  });
}

function useConsumable(itemId) {
  const definition = CONSUMABLES_DB[itemId];
  if (!definition) {
    log('Consumable not recognized.');
    return;
  }
  const inventoryIndex = player.inventory.items.findIndex((it) => it.id === itemId && it.type === 'consumable');
  if (inventoryIndex < 0) {
    log(`No ${definition.name} available to use.`);
    return;
  }
  const item = player.inventory.items[inventoryIndex];
  const isMedical = !!(definition.healingTemp || definition.healingPermanent || definition.cureBleeding || definition.radiationPurgePercent);
  let apCost = definition.apCost || 2;
  if (isMedical && (hasPerk(player, 'CombatMedic') || hasArmorMod('AutoInjector'))) {
    apCost = 1;
  }
  const spendsAp = gameMode === 'TACTICAL' && gameState.currentTurn === 'player';
  if (spendsAp && player.ap < apCost) {
    log(`Not enough AP to use ${definition.name}.`);
    return;
  }
  if (spendsAp) {
    player.ap = Math.max(0, player.ap - apCost);
    log(`${definition.name} used for ${apCost} AP.`);
  }
  const medicBonus = isMedical && hasPerk(player, 'CombatMedic') ? 20 : 0;
  if (definition.healingPermanent) {
    const amount = definition.healingPermanent + medicBonus;
    player.healPermanent(amount);
    log(`Restored ${amount} permanent HP.`);
  }
  if (definition.healingTemp) {
    const amount = definition.healingTemp + medicBonus;
    const before = player.tempHP;
    player.applyTemporaryHP(amount);
    if (player.tempHP <= before && before > 0) {
      log(`Existing ${before} temporary HP is stronger. Only the duration was refreshed.`);
    } else {
      log(`Gained ${player.tempHP} temporary HP for ${player.tempHPDuration} turns.`);
    }
  }
  if (definition.mpRestore) {
    player.mp = Math.min(player.maxMP, player.mp + definition.mpRestore);
    log(`Restored ${definition.mpRestore} MP.`);
  }
  if (definition.cureBleeding) {
    if (player.statusEffects.bleeding || player.statusEffects.toxicBleed) {
      player.statusEffects.bleeding = false;
      player.statusEffects.toxicBleed = false;
      log('Bleeding has been stopped.');
    } else {
      log('No bleeding to treat.');
    }
  }
  if (definition.radiationPurgePercent) {
    const removed = player.purgeRadiation(definition.radiationPurgePercent);
    if (removed > 0) log(`Purged ${removed} rads. Radiation is now ${player.radiation}.`);
    else log('No radiation to treat.');
  }
  if (definition.removesHunger) {
    const restore = hasPerk(player, 'IronStomach') ? 10 : 5;
    player.hunger = Math.min(10, player.hunger + restore);
    player.thirst = Math.min(10, player.thirst + restore / 2);
    log(`Food restores ${restore} hunger.`);
  }
  if (player.hasBlackStar && (definition.healingPermanent || definition.healingTemp)) {
    player.blackStarCharges += 1;
    log('The Black Star feeds on the fresh blood and settles.');
  }
  item.qty -= 1;
  if (item.qty <= 0) {
    player.inventory.items.splice(inventoryIndex, 1);
  }
  updateUI();
  populateConsumablesList();
  updatePlayerInventoryUI();
}

function handleBackpackChange(backpackId) {
  const backpackBonuses = {
    none: 0,
    backpack_small: 10,
    backpack_tourist: 50,
  };
  player.inventory.backpack = backpackId;
  player.carryCapacityBonus = backpackBonuses[backpackId] || 0;
  applyArmorModsForPlayer();
  updateUI();
}

function handleArmorModChange(slot, modId) {
  if (!player.armorMods) player.armorMods = { slotA: null, slotB: null };
  player.armorMods[slot] = modId === 'none' ? null : modId;
  applyArmorModsForPlayer();
  updateUI();
}

function renderArtifactSlots() {
  const slotManagerDiv = document.getElementById('artifactSlotManager');
  const beltSlotCountSpan = document.getElementById('beltSlotCount');
  if (!slotManagerDiv || !beltSlotCountSpan) return;

  const maxBeltSlots = (player.equippedArmor && typeof player.equippedArmor.beltSlots === 'number')
    ? player.equippedArmor.beltSlots + (player.beltSlotBonus || 0)
    : 1;
  beltSlotCountSpan.textContent = maxBeltSlots;

  slotManagerDiv.innerHTML = '';

  if (maxBeltSlots <= 0) {
    const note = document.createElement('div');
    note.style.fontSize = '0.9rem';
    note.style.color = '#bfe9a2';
    note.textContent = 'Current armor has no belt slots.';
    slotManagerDiv.appendChild(note);
    return;
  }

  const availableArtifacts = player.inventory.items.filter((it) => it.type === 'artifact' && it.qty > 0);

  for (let i = 0; i < maxBeltSlots; i++) {
    const row = document.createElement('div');
    row.style.display = 'flex';
    row.style.justifyContent = 'space-between';
    row.style.alignItems = 'center';
    row.style.gap = '6px';
    row.style.padding = '4px';
    row.style.background = '#0e1f13';
    row.style.borderRadius = '4px';

    const equippedId = player.artifactSlots[i];
    const label = document.createElement('div');
    label.style.fontSize = '0.92rem';

    if (equippedId && ARTIFACT_DB[equippedId]) {
      label.innerHTML = `Slot ${i + 1}: <strong>${ARTIFACT_DB[equippedId].name}</strong>`;
      const unequipBtn = document.createElement('button');
      unequipBtn.textContent = 'Unequip';
      unequipBtn.addEventListener('click', () => unequipArtifact(i));
      row.appendChild(label);
      row.appendChild(unequipBtn);
    } else {
      label.textContent = `Slot ${i + 1}: Empty`;
      row.appendChild(label);

      if (availableArtifacts.length > 0) {
        const select = document.createElement('select');
        const blankOpt = document.createElement('option');
        blankOpt.value = '';
        blankOpt.textContent = '-- Select Artifact --';
        select.appendChild(blankOpt);
        availableArtifacts.forEach((it) => {
          const def = ARTIFACT_DB[it.id];
          const opt = document.createElement('option');
          opt.value = it.id;
          opt.textContent = `${def ? def.name : it.name} x${it.qty}`;
          select.appendChild(opt);
        });
        const equipBtn = document.createElement('button');
        equipBtn.textContent = 'Equip';
        equipBtn.addEventListener('click', () => {
          if (!select.value) {
            log('Select an artifact to equip first.');
            return;
          }
          const inventoryIndex = player.inventory.items.findIndex((invIt) => invIt.id === select.value && invIt.type === 'artifact');
          if (inventoryIndex < 0) {
            log('Select an artifact to equip first.');
            return;
          }
          equipArtifact(inventoryIndex, i);
        });
        row.appendChild(select);
        row.appendChild(equipBtn);
      }
    }

    slotManagerDiv.appendChild(row);
  }
}

function unequipArtifact(beltSlotIndex) {
  const artifactId = player.artifactSlots[beltSlotIndex];
  if (!artifactId) {
    log('That belt slot is already empty.');
    return;
  }
  const def = ARTIFACT_DB[artifactId];
  player.artifactSlots[beltSlotIndex] = null;
  player.addItem({ id: artifactId, name: def ? def.name : artifactId, weightKg: def ? (def.weightKg || 0.5) : 0.5, type: 'artifact', qty: 1 });
  log(`Unequipped ${def ? def.name : artifactId} from belt slot ${beltSlotIndex + 1}.`);
  player.applyArtifactStatBonuses();
  player.applyCarryEffects();
  updateUI();
}

function equipArtifact(inventoryIndex, beltSlotIndex) {
  const item = player.inventory.items[inventoryIndex];
  if (!item || item.type !== 'artifact') {
    log('Selected item is not an artifact.');
    return;
  }

  const maxBeltSlots = (player.equippedArmor && typeof player.equippedArmor.beltSlots === 'number')
    ? player.equippedArmor.beltSlots + (player.beltSlotBonus || 0)
    : 1;
  if (beltSlotIndex >= maxBeltSlots) {
    log('Your current armor does not have enough belt slots unlocked.');
    return;
  }

  // Swap or equip
  const currentArtifactInSlot = player.artifactSlots[beltSlotIndex];
  player.artifactSlots[beltSlotIndex] = item.id;

  player.removeItem(item.id, 1);
  if (currentArtifactInSlot) {
    const swappedDef = ARTIFACT_DB[currentArtifactInSlot];
    player.addItem({ id: currentArtifactInSlot, name: swappedDef ? swappedDef.name : currentArtifactInSlot, weightKg: swappedDef ? (swappedDef.weightKg || 0.5) : 0.5, type: 'artifact', qty: 1 });
  }

  log(`Equipped ${item.name} to belt slot ${beltSlotIndex + 1}.`);
  player.applyArtifactStatBonuses();
  player.applyCarryEffects();
  updateUI();
}

// Recomputes the player's unconditional DR from armor and artifacts.
// Conditional mods (mutant-only plating, anomaly-type shielding) are resolved
// at damage time by getEffectivePhysDR / getEffectiveAnomDR.
function applyArmorModsForPlayer() {
  if (!player.equippedArmor) return;
  player.physDR = (player.equippedArmor.physDR || 0) + (player.artifactPhysDRBonus || 0);
  player.anomDR = (player.equippedArmor.anomDR || 0) + (player.artifactAnomDRBonus || 0) + (player.artifactAnomPenalty || 0);
  player.anomDR = Math.max(0, player.anomDR);
  let mpModifier = 0;
  let beltBonus = 0;
  let modCarryBonus = 0;
  let cancelsHeavyMpPenalty = false;
  if (player.armorMods) {
    Object.values(player.armorMods).forEach((modId) => {
      if (!modId) return;
      const mod = ARMOR_MOD_DB[modId];
      if (!mod) return;
      if (typeof mod.mpModifier === 'number') mpModifier += mod.mpModifier;
      if (typeof mod.beltSlotBonus === 'number') beltBonus += mod.beltSlotBonus;
      if (typeof mod.carryCapacityBonus === 'number') modCarryBonus += mod.carryCapacityBonus;
      if (modId === 'AdvancedHydraulics') cancelsHeavyMpPenalty = true;
    });
  }
  if (cancelsHeavyMpPenalty && mpModifier < 0) mpModifier = 0;
  player.maxMP = Math.max(2, ((player.equippedArmor.mp || 4) + mpModifier));
  player.beltSlotBonus = beltBonus;
  const backpackBonuses = {
    none: 0,
    backpack_small: 10,
    backpack_tourist: 50,
  };
  player.carryCapacityBonus = (backpackBonuses[player.inventory.backpack] || 0) + modCarryBonus;
  player.applyCarryEffects();
}

function updateArmorModSlotVisibility() {
  const armorModA = document.getElementById('armorModASelect');
  const armorModB = document.getElementById('armorModBSelect');
  const bodySuit = document.getElementById('bodySuitSelect');
  let selectedArmor = null;
  if (bodySuit && bodySuit.value) {
    const [tierKey, key] = bodySuit.value.split('|');
    selectedArmor = ARMOR_DB[tierKey] && ARMOR_DB[tierKey][key];
  } else if (player.equippedArmor) {
    selectedArmor = player.equippedArmor;
  }
  const modSlots = (selectedArmor && selectedArmor.modSlots) || 0;
  if (armorModA) {
    armorModA.disabled = modSlots < 1;
  }
  if (armorModB) {
    armorModB.disabled = modSlots < 2;
    if (modSlots < 2) armorModB.value = 'none';
  }
}

function parseRangeToTiles(rangeStr) {
  if (!rangeStr) return 1;
  if (typeof rangeStr === 'number') return Math.max(1, Math.ceil(rangeStr / 2.5));
  const s = String(rangeStr).toLowerCase();
  if (s.includes('adjacent')) return 1;
  const m = s.match(/([0-9]+\.?[0-9]*)\s*cm/);
  if (m) {
    const cm = parseFloat(m[1]);
    return Math.max(1, Math.ceil(cm / 2.5));
  }
  return 1;
}

function initEquipment() {
  // populate weapon select
  if (typeof WEAPON_DB === 'undefined' || typeof ARMOR_DB === 'undefined') {
    log('Equipment DB not available.');
    return;
  }

  // populate weapons
  weaponSelect.innerHTML = '';
  Object.keys(WEAPON_DB).forEach((category) => {
    const group = WEAPON_DB[category];
    Object.keys(group).forEach((key) => {
      const opt = document.createElement('option');
      opt.value = `${category}|${key}`;
      opt.textContent = group[key].name || key;
      weaponSelect.appendChild(opt);
    });
  });

  // populate armors
  armorSelect.innerHTML = '';
  Object.keys(ARMOR_DB).forEach((tier) => {
    const group = ARMOR_DB[tier];
    Object.keys(group).forEach((key) => {
      const opt = document.createElement('option');
      opt.value = `${tier}|${key}`;
      opt.textContent = group[key].name || key;
      armorSelect.appendChild(opt);
    });
  });

  // set defaults if available: equip PMm and LeatherJacket if present
  const defaultWeaponIndex = Array.from(weaponSelect.options).findIndex(o => o.textContent === 'PMm');
  if (defaultWeaponIndex >= 0) weaponSelect.selectedIndex = defaultWeaponIndex;
  const defaultArmorIndex = Array.from(armorSelect.options).findIndex(o => o.textContent === 'Leather Jacket');
  if (defaultArmorIndex >= 0) armorSelect.selectedIndex = defaultArmorIndex;

  equipItem('weapon', weaponSelect.value);
  equipItem('armor', armorSelect.value);

  weaponSelect.addEventListener('change', (e) => equipItem('weapon', e.target.value));
  armorSelect.addEventListener('change', (e) => equipItem('armor', e.target.value));
}

// Holstering one weapon for another mid-fight costs an action, unless the
// stalker has trained the draw.
function chargeWeaponSwap() {
  const inCombat = typeof gameMode !== 'undefined'
    && gameMode !== 'OVERWORLD'
    && enemies.some((enemy) => enemy.isAlive() && enemy.isAggroed);
  if (!player.equippedWeapon || !inCombat) return true;
  if (gameState.currentTurn !== 'player') {
    log('Cannot swap weapons outside your turn.');
    return false;
  }
  const apCost = hasPerk(player, 'QuickDraw') ? 0 : 1;
  if (player.ap < apCost) {
    log(`Not enough AP to swap weapons. ${apCost} AP required.`);
    return false;
  }
  player.ap -= apCost;
  log(apCost === 0 ? 'Quick-Draw: weapon swapped for free.' : 'Swapping weapons costs 1 AP.');
  return true;
}

function syncWeaponSelectToEquipped() {
  if (!weaponSelect) return;
  const equippedKey = player.equippedWeapon && player.equippedWeapon.selectKey;
  if (equippedKey) weaponSelect.value = equippedKey;
}

function equipItem(type, value) {
  if (!value) return;
  const [group, key] = value.split('|');
  if (type === 'weapon') {
    const db = WEAPON_DB[group] && WEAPON_DB[group][key];
    if (!db) return;
    if (!chargeWeaponSwap()) {
      syncWeaponSelectToEquipped();
      updateUI();
      return;
    }
    const mag = db.magCapacity || db.cylinderCapacity || db.mag || 0;
    const ammoType = db.ammoType || 'Standard';
    const weapon = new Weapon(db.name || key, db.baseDamage || 1, mag, 'Standard', {
      Standard: mag,
      HollowPoint: 0,
      ArmorPiercing: 0,
    });
    weapon.owner = player;
    // attach DB metadata so weapon behaviors (ignorePhysDRPercent, maxMpWhileHeld, etc.) are honored
    weapon.db = db;
    weapon.rangeTiles = parseRangeToTiles(db.range);
    weapon.selectKey = value;
    applyPreAttachedAttachments(weapon);
    player.equippedWeapon = weapon;
    log(`Equipped weapon: ${weapon.name} (range ${weapon.rangeTiles} tiles).`);
    // apply any MP constraints that this weapon imposes
    applyMpConstraintsAfterEquip();
    if (player && typeof player.applyCarryEffects === 'function') player.applyCarryEffects();
    populateAttachmentSlots();
    populateFireModeOptions();
  }

  if (type === 'armor') {
    const db = ARMOR_DB[group] && ARMOR_DB[group][key];
    if (!db) return;
    player.equippedArmor = db;
    player.physDR = (db.physDR || 0) + (player.artifactPhysDRBonus || 0);
    player.anomDR = Math.max(0, (db.anomDR || 0) + (player.artifactAnomDRBonus || 0) + (player.artifactAnomPenalty || 0));
    // base max MP comes from armor
    player.maxMP = db.mp || 4;

    // If an equipped weapon imposes a max-MP clamp, apply it now
    if (player.equippedWeapon && player.equippedWeapon.db && player.equippedWeapon.db.maxMpWhileHeld) {
      player.maxMP = Math.min(player.maxMP, player.equippedWeapon.db.maxMpWhileHeld);
    }

    if (player.mp > player.maxMP) {
      player.mp = player.maxMP;
    }
    log(`Equipped armor: ${db.name}. Phys-DR ${player.physDR}, Anom-DR ${player.anomDR}, Max MP ${player.maxMP}.`);
    if (player && typeof player.applyCarryEffects === 'function') player.applyCarryEffects();
  }

  updateUI();
  render();
}

// Ensure max MP clamps reflect both armor and any weapon constraints
function applyMpConstraintsAfterEquip() {
  const armorMp = (player.equippedArmor && player.equippedArmor.mp) || 4;
  let maxMP = armorMp;
  if (player.equippedWeapon && player.equippedWeapon.db && player.equippedWeapon.db.maxMpWhileHeld) {
    maxMP = Math.min(maxMP, player.equippedWeapon.db.maxMpWhileHeld);
  }
  player.maxMP = maxMP;
  if (player.mp > player.maxMP) player.mp = player.maxMP;
}

function drawGrid() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#333';
  ctx.lineWidth = 1;

  for (let x = 0; x < GRID_WIDTH; x += 1) {
    for (let y = 0; y < GRID_HEIGHT; y += 1) {
      const tile = getTerrainTile(x, y);
      if (tile.type === 'Solid') {
        ctx.fillStyle = '#444';
        ctx.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
      } else if (tile.type === 'ScatterCover') {
        ctx.fillStyle = '#7a5f3b';
        ctx.fillRect(x * TILE_SIZE + 2, y * TILE_SIZE + 2, TILE_SIZE - 4, TILE_SIZE - 4);
      }
    }
  }

  for (let x = 0; x <= canvas.width; x += TILE_SIZE) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }

  for (let y = 0; y <= canvas.height; y += TILE_SIZE) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }
}

function drawPlayer() {
  ctx.fillStyle = 'green';
  ctx.fillRect(player.x * TILE_SIZE, player.y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
}

function drawEnemies() {
  enemies.forEach((enemy) => {
    if (!enemy.isAlive()) {
      return;
    }
    ctx.fillStyle = 'red';
    ctx.fillRect(enemy.x * TILE_SIZE, enemy.y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
  });
}

function drawAnomalies() {
  anomalies.forEach((anomaly) => {
    if (!anomaly.revealed) {
      return;
    }
    const x = anomaly.x * TILE_SIZE;
    const y = anomaly.y * TILE_SIZE;
    ctx.strokeStyle = anomaly.anomalyType === 'Electro' ? 'cyan' : 'orange';
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4);
  });
}

function render() {
  drawGrid();
  drawInteractiveObjects();
  drawPlayer();
  drawEnemies();
  drawAnomalies();
}

function getTargetInRange() {
  const weapon = player.equippedWeapon;
  const range = (weapon && weapon.rangeTiles) || 1;
  return enemies.find((enemy) => enemy.isAlive() && distance(player, enemy) <= range);
}

function playerEndTurn() {
  if (gameState.currentTurn !== 'player') {
    return;
  }

  gameState.currentTurn = 'mutant';
  log('Player ends turn. Mutant turn begins.');
  updateUI();

  enemies.forEach((enemy) => {
    if (!enemy.isAlive()) {
      return;
    }

    // 1. Vision & Aggro Check (Living Map Integration)
    if (!enemy.isAggroed) {
      const distToPlayer = distance(enemy, player);
      const hasLoS = checkLineOfSight(enemy.x, enemy.y, player.x, player.y);
      const visionRange = enemy.visionRange || 8;

      if (distToPlayer <= visionRange && hasLoS) {
        enemy.isAggroed = true;
        log(`[ALERT] ${enemy.name} has spotted the Player!`);
      }
    }

    // 2. Ambient Behavior (Wandering if unalerted)
    if (!enemy.isAggroed) {
      if (!enemy.patrolTarget || distance(enemy, enemy.patrolTarget) === 0) {
        enemy.patrolTarget = {
          x: Math.min(Math.max(0, enemy.x + (Math.floor(Math.random() * 11) - 5)), GRID_WIDTH - 1),
          y: Math.min(Math.max(0, enemy.y + (Math.floor(Math.random() * 11) - 5)), GRID_HEIGHT - 1)
        };
      }

      let wanderSpends = Math.min(2, enemy.mp);
      while (wanderSpends > 0 && distance(enemy, enemy.patrolTarget) > 0) {
        if (!enemy.moveToward(enemy.patrolTarget)) break;
        wanderSpends--;
      }
      return; // Skip combat execution for unalerted entities
    }

    // 3. Combat Execution (Aggroed)
    if (enemy instanceof HumanEnemy) {
      enemy.mp = enemy.rankData.mp;
      enemy.ap = enemy.rankData.ap;
      processTurnStart(enemy);
      
      enemy.checkMorale(player);
      if (enemy.isFleeing()) {
        while (enemy.mp > 0 && enemy.isAlive()) {
          if (!enemy.moveAwayFrom(player)) break;
        }
        return;
      }

      const weaponRange = (enemy.equippedWeapon && enemy.equippedWeapon.rangeTiles) || 1;
      let hasLoS = checkLineOfSight(enemy.x, enemy.y, player.x, player.y);
      let inRange = distance(enemy, player) <= weaponRange;

      while (enemy.mp > 0 && (!hasLoS || !inRange)) {
        if (!enemy.moveToward(player)) break;
        hasLoS = checkLineOfSight(enemy.x, enemy.y, player.x, player.y);
        inRange = distance(enemy, player) <= weaponRange;
      }

      if (enemy.isAlive() && hasLoS && inRange) {
        const shotCost = enemy.equippedWeapon ? getSingleShotApCost(enemy.equippedWeapon, enemy) : 2;
        while (enemy.ap >= shotCost) {
          const apBefore = enemy.ap;
          enemy.attack(player);
          if (enemy.ap === apBefore) break;
        }
      }
    } else {
      enemy.mp = (enemy.db && enemy.db.mp) || 4;
      processTurnStart(enemy);
      
      if (typeof enemy.checkPanic === 'function') {
        enemy.checkPanic();
      }
      if (enemy.isFleeing()) {
        while (enemy.mp > 0 && enemy.isAlive()) {
          if (!enemy.moveAwayFrom(player)) break;
        }
        return;
      }

      let specialUsed = false;
      if (typeof enemy.executeSpecial === 'function') {
        specialUsed = enemy.executeSpecial(player);
      }

      let movementTarget = player;
      const dist = distance(enemy, player);

      if (enemy.behavior === 'ranged' && dist <= 5 && checkLineOfSight(enemy.x, enemy.y, player.x, player.y)) {
        movementTarget = null;
      } else if (enemy.behavior === 'ambush' && dist > 2 && enemy.activeCamouflage) {
        const offsetX = Math.sign(enemy.x - player.x) || 1;
        const offsetY = Math.sign(enemy.y - player.y) || 1;
        const flankTarget = {
          x: Math.min(Math.max(0, player.x - offsetY * 2), GRID_WIDTH - 1),
          y: Math.min(Math.max(0, player.y + offsetX * 2), GRID_HEIGHT - 1),
        };

        if (canEnterTile(flankTarget.x, flankTarget.y)) {
          movementTarget = flankTarget;
          log(`${enemy.name} utilizes active camouflage to reposition tactically.`);
        }
      } else if (enemy.behavior === 'berserk' && dist > 1) {
        log(`${enemy.name} charges aggressively toward Player.`);
      }

      if (movementTarget) {
        while (enemy.mp > 0 && !isAdjacent(enemy, movementTarget) && enemy.isAlive()) {
          if (!enemy.moveToward(movementTarget)) break;
        }
      }
      
      if (enemy.isAlive() && isAdjacent(enemy, player) && !specialUsed) {
        enemy.attack(player);
      }
    }
  });

  if (player.hp <= 0) {
    log('Player has fallen. Combat ends.');
    gameState.currentTurn = 'combat_over';
    updateUI();
    return;
  }

  if (player.overwatchReady) {
    player.overwatchReady = false;
    log('Overwatch was never triggered and lapses.');
  }
  player.ap = 4 + (player.artifactApBonus || 0);
  player.applyCarryEffects();
  player.mp = player.maxMP;
  processTurnStart(player);
  gameState.currentTurn = 'player';
  log('Player turn begins. AP and MP refreshed.');
  updateUI();
  render();
}

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (gameState.currentTurn !== 'player') {
    log('Wait for your turn.');
    return;
  }

  if (key === 'w') {
    player.move(0, -1);
  } else if (key === 's') {
    player.move(0, 1);
  } else if (key === 'a') {
    player.move(-1, 0);
  } else if (key === 'd') {
    player.move(1, 0);
  } else {
    return;
  }

  render();
});

attackButton.addEventListener('click', () => {
  if (gameState.currentTurn !== 'player') {
    log('It is not your turn.');
    return;
  }

  const enemy = getTargetInRange();
  if (!enemy) {
    log('No enemy in range to attack.');
    return;
  }

  const fireMode = getSelectedFireMode();
  player.attack(enemy, fireMode);
  updateUI();
});

throwBoltButton.addEventListener('click', () => {
  if (gameState.currentTurn !== 'player') {
    log('It is not your turn.');
    return;
  }

  if (player.ap < 1) {
    log('Not enough AP to throw a bolt.');
    return;
  }

  gameState.boltMode = true;
  log('Bolt throw mode activated. Click a tile within range.');
  updateUI();
});

reloadButton.addEventListener('click', () => {
  player.reloadWeapon();
  updateUI();
});

clearJamButton.addEventListener('click', () => {
  player.clearWeaponJam();
  updateUI();
});

if (sprintButton) {
  sprintButton.addEventListener('click', () => {
    player.sprint();
  });
}

if (overwatchButton) {
  overwatchButton.addEventListener('click', () => player.setOverwatch());
}

if (suppressiveFireButton) {
  suppressiveFireButton.addEventListener('click', () => player.suppressiveFire());
}

if (runAndGunButton) {
  runAndGunButton.addEventListener('click', () => player.runAndGun());
}

if (doubleTapButton) {
  doubleTapButton.addEventListener('click', () => player.doubleTap());
}

canvas.addEventListener('click', (event) => {
  const rect = canvas.getBoundingClientRect();
  const clickX = event.clientX - rect.left;
  const clickY = event.clientY - rect.top;

   // Macro map click handling takes precedence
  if (gameMode === 'OVERWORLD' && gameState.currentTurn === 'player') {
    return; // Handled by PDA Map tab buttons now
  }

  if (!gameState.boltMode || gameState.currentTurn !== 'player') {
    return;
  }

  const x = Math.floor(clickX / TILE_SIZE);
  const y = Math.floor(clickY / TILE_SIZE);
  const target = {x, y};

  if (distance(player, target) > BOLT_MAX_RANGE) {
    log('Bolt target is out of range.');
    return;
  }

  player.ap -= 1;
  gameState.boltMode = false;
  log(`Bolt thrown to tile (${x}, ${y}).`);

  const revealed = anomalies.filter((anomaly) => distance(anomaly, target) <= 1);
  if (revealed.length > 0) {
    revealed.forEach(revealAnomaly);
  } else {
    log('No anomaly detected within bolt splash radius.');
  }

  updateUI();
  render();
});

endTurnButton.addEventListener('click', () => {
  playerEndTurn();
});

if (interactButton) {
  interactButton.addEventListener('click', () => {
    attemptInteract(player);
  });
}

// The shop is generated from the databases so prices and weights stay in sync.
const SHOP_ITEMS = [
  ...Object.keys(CONSUMABLES_DB).map((id) => ({
    id,
    name: CONSUMABLES_DB[id].name,
    price: CONSUMABLES_DB[id].price || 100,
    weightKg: CONSUMABLES_DB[id].weightKg || 0.5,
    type: 'consumable',
  })),
  { id: 'ammo_standard', name: 'Ammo Box (Standard) x30', price: 150, weightKg: 1.0, type: 'ammo', ammoType: 'Standard', rounds: 30 },
  { id: 'ammo_hollowpoint', name: 'Ammo Box (Hollow Point) x30', price: 300, weightKg: 1.0, type: 'ammo', ammoType: 'HollowPoint', rounds: 30 },
  { id: 'ammo_armorpiercing', name: 'Ammo Box (Armor Piercing) x30', price: 450, weightKg: 1.0, type: 'ammo', ammoType: 'ArmorPiercing', rounds: 30 },
  { id: 'ammo_dart', name: 'Ammo Box (Dart) x30', price: 600, weightKg: 1.0, type: 'ammo', ammoType: 'Dart', rounds: 30 },
  { id: 'ubglGrenade', name: '40mm Grenade', price: 400, weightKg: 0.4, type: 'consumable' },
  ...Object.keys(ATTACHMENT_DB).map((id) => ({
    id,
    name: ATTACHMENT_DB[id].name,
    price: ATTACHMENT_DB[id].price || 2000,
    weightKg: ATTACHMENT_DB[id].weightKg || 0.5,
    type: 'attachment',
  })),
  { id: 'backpack_small', name: 'Small Canvas Sack (+10kg)', price: 80, weightKg: 0.5, type: 'backpack', capacityBonus: 10 },
  { id: 'backpack_tourist', name: 'Tourist Frame (+50kg)', price: 400, weightKg: 5.0, type: 'backpack', capacityBonus: 50 },
  { id: 'mutant_part', name: 'Mutant Part', price: 300, weightKg: 2.0, type: 'mutantPart' }
];

generateTerrainMap();
initEquipment();
initTrader();
initPdaTabs();
log('Engine initialized. Use WASD to move and Attack or End Turn.');

// --- Trader / Stash implementation ---

function initTrader() {
  updateRuDisplay();
  populateShopList();
  // If an Open Trader button exists (legacy), wire it, otherwise just populate shop UI
  if (openTraderBtn) {
    openTraderBtn.addEventListener('click', () => {
      if (gameMode !== 'OVERWORLD') { log('Trader can be accessed only in Overworld.'); return; }
      if (traderUI) traderUI.style.display = traderUI.style.display === 'none' ? 'block' : 'none';
      render();
      updatePlayerInventoryUI();
    });
  }
  updatePlayerInventoryUI();
}

function updateRuDisplay() {
  if (ruValueSpan) {
    ruValueSpan.textContent = player.ru;
  }
}

function populateShopList() {
  if (!shopListDiv) return;
  shopListDiv.innerHTML = '';
  SHOP_ITEMS.forEach((it) => {
    const d = document.createElement('div');
    d.style.marginBottom = '6px';
    d.innerHTML = `${it.name} - ${it.price} RU <button data-id="${it.id}">Buy</button>`;
    const btn = d.querySelector('button');
    btn.addEventListener('click', () => buyItem(it.id));
    shopListDiv.appendChild(d);
  });
}

function buyItem(itemId) {
  const it = SHOP_ITEMS.find(s => s.id === itemId);
  if (!it) return;
  const price = hasPerk(player, 'Haggler') ? Math.ceil(it.price * 0.8) : it.price;
  if (player.ru < price) { log('Not enough RU to buy ' + it.name); return; }
  player.ru -= price;
  if (it.type === 'ammo') {
    player.inventory.ammoReserve[it.ammoType] = (player.inventory.ammoReserve[it.ammoType] || 0) + it.rounds;
    log(`Bought ${it.name}, added ${it.rounds} ${it.ammoType} rounds to stash.`);
  } else if (it.type === 'backpack') {
    player.inventory.backpack = it.id;
    player.carryCapacityBonus = it.capacityBonus || 0;
    log(`Equipped backpack: ${it.name}. Capacity +${player.carryCapacityBonus}kg.`);
  } else {
    player.addItem({ id: it.id, name: it.name, weightKg: it.weightKg || 0, qty: 1, type: it.type, price: it.price });
    log(`Bought ${it.name} and added to inventory.`);
  }
  updateRuDisplay(); updatePlayerInventoryUI(); populateConsumablesList(); player.applyCarryEffects(); updateSectorUI();
}

function updatePlayerInventoryUI() {
  if (!playerInventoryDiv) return;
  playerInventoryDiv.innerHTML = '';
  player.inventory.items.forEach((it, idx) => {
    const d = document.createElement('div');
    d.textContent = `${it.name} x${it.qty} (wt ${it.weightKg || 0}kg)`;
    const sellBtn = document.createElement('button');
    sellBtn.textContent = 'Sell';
    sellBtn.style.marginLeft = '8px';
    sellBtn.addEventListener('click', () => {
      // determine sell price
      let sellPrice = Math.floor((it.price || 100) * 0.5);
      if (it.type === 'patch') sellPrice = 50;
      if (it.type === 'mutantPart') sellPrice = it.price || 300;
      if (it.type === 'artifact') sellPrice = Math.floor((it.price || 1000) * 0.75);
      if (hasPerk(player, 'Haggler')) sellPrice = Math.ceil(sellPrice * 1.2);
      player.ru += sellPrice;
      player.removeItem(it.id, 1);
      log(`Sold ${it.name} for ${sellPrice} RU.`);
      updateRuDisplay(); updatePlayerInventoryUI(); player.applyCarryEffects();
    });
    d.appendChild(sellBtn);
    playerInventoryDiv.appendChild(d);
  });
  // show ammo stash
  const ammoDiv = document.createElement('div');
  ammoDiv.style.marginTop = '8px';
  ammoDiv.textContent = 'Ammo Stash: ' + JSON.stringify(player.inventory.ammoReserve);
  playerInventoryDiv.appendChild(ammoDiv);
}

function travelToSector(targetZoneId) {
    const currentZone = MACRO_MAP_DB.find(z => z.id === macroState.currentZoneId);
    const targetZone = MACRO_MAP_DB.find(z => z.id === targetZoneId);

    if (!targetZone) {
        log(`Zone ${targetZoneId} does not exist.`);
        return false;
    }

    const isConnected = currentZone.connectedZones && currentZone.connectedZones.includes(targetZoneId);
    const isDiscoveredHidden = currentZone.hiddenConnections && 
        currentZone.hiddenConnections.includes(targetZoneId) && 
        macroState.discoveredHiddenNodes.includes(targetZoneId);

    if (!isConnected && !isDiscoveredHidden) {
        log(`Cannot travel from ${currentZone.name} to ${targetZone.name}: Not connected or undiscovered.`);
        return false;
    }

    // Resource consumption / travel cost: crossing to another sector costs
    // roughly the same as crossing an entire map on foot.
    player.hunger = Math.max(0, player.hunger - HUNGER_PER_TRAVEL);
    player.thirst = Math.max(0, player.thirst - THIRST_PER_TRAVEL);
    player.tiredness = Math.max(0, player.tiredness - TIREDNESS_PER_TRAVEL);

    let tollPaid = false;
    if (typeof player !== 'undefined' && player.inventory && player.inventory.items) {
        const mreItem = player.inventory.items.find(item => item.id === 'mre' && item.qty > 0);
        if (mreItem) {
            player.removeItem('mre', 1);
            player.hunger = Math.min(10, player.hunger + 2);
            player.thirst = Math.min(10, player.thirst + 2);
            tollPaid = true;
            log("Travel toll paid: 1 MRE consumed, restoring some hunger and thirst.");
        }
    }

    if (!tollPaid) {
        log("No MRE available for travel toll.");
    }

    macroState.currentZoneId = targetZoneId;
    log(`Traveled to ${targetZone.name} (Tier ${targetZone.tier}).`);

    triggerZoneEncounter(targetZone);
    updateSectorUI();
    renderMapUI();
    return true;
}

function triggerZoneEncounter(zone) {
    const hazardChance = (zone.baseHazardModifier * 0.15) + (zone.tier * 0.05);
    const roll = Math.random();

    if (roll < hazardChance || zone.baseHazardModifier >= 4) {
        log(`[ENCOUNTER] Hostile contact in ${zone.name}! Initializing Tactical Skirmish.`);
        initializeTacticalEncounterForZone(zone.id);
    } else {
        log(`[SAFE TRANSITION] Reached ${zone.name} without immediate contact.`);
        gameMode = 'OVERWORLD';
        render();
    }
}

function initializeTacticalEncounterForZone(zoneId) {
  const zone = MACRO_MAP_DB.find(z => z.id === zoneId);
  if (!zone) return;

  enemies.length = 0;
  anomalies.length = 0;
  createEmptyTerrainMap();

  const hazardCount = Math.max(2, zone.baseHazardModifier * 2);
  spawnSectorAnomalies(hazardCount, zone.tier);
  spawnArtifactsInSector(zone);

  const allowedFactions = zone.allowedFactions || ["Bandit"];
  const chosenFaction = allowedFactions[Math.floor(Math.random() * allowedFactions.length)];

  log(`[TACTICAL SETUP] Combat engaged in ${zone.name} (Tier ${zone.tier} | Hazard: ${zone.baseHazardModifier}). Enemy: ${chosenFaction}`);

  if (chosenFaction === "Mutant" || chosenFaction === "Zombie") {
    spawnMutantEncounterForTier(zone.tier);
  } else {
    spawnHumanEncounterForTier(chosenFaction, zone.tier);
  }

  gameMode = 'TACTICAL';
  player.x = Math.floor(GRID_WIDTH / 2);
  player.y = Math.floor(GRID_HEIGHT / 2);
  updateUI();
  render();
}

function spawnSectorAnomalies(count, tier) {
  let attempts = 0;
  while (anomalies.length < count && attempts < 100) {
    const x = Math.floor(Math.random() * GRID_WIDTH);
    const y = Math.floor(Math.random() * GRID_HEIGHT);
    if ((x === player.x && y === player.y) || anomalies.some(a => a.x === x && a.y === y)) {
      attempts++;
      continue;
    }
    const db = chooseRandomAnomalyDefinition();
    const anomaly = createAnomalyFromDb(db, x, y);
    if (anomaly) {
      anomaly.dc = (anomaly.dc || 12) + Math.floor(tier / 2);
      anomaly.damage += tier * 5;
      anomalies.push(anomaly);
    }
  }
}

function spawnArtifactsInSector(currentZone) {
  if (!anomalies || anomalies.length === 0) return;
  if (!currentZone) return;

  // Guard against re-roll farming: once a zone's artifact spawns have been
  // rolled, re-entering the same zone (e.g. leaving and walking back in)
  // won't re-roll them again.
  macroState.artifactRolledZones = macroState.artifactRolledZones || [];
  if (macroState.artifactRolledZones.includes(currentZone.id)) return;
  macroState.artifactRolledZones.push(currentZone.id);

  anomalies.forEach((anomaly) => {
    // 50% chance per anomaly field to spawn a localized artifact formation
    if (Math.random() > 0.5) return;

    const roll = rollD20().chosen;
    let artifactTier = Math.min(5, Math.max(1, Math.floor(currentZone.tier + (roll === 20 ? 1 : 0))));
    const isLegendaryRoll = roll === 20 && currentZone.tier >= 4;
    if (isLegendaryRoll) {
      artifactTier = 6;
    }

    // Map anomaly types to artifact types per rulebook specifications
    let targetArtifactType = "Gravitational";
    if (anomaly.anomalyType === "Burner") targetArtifactType = "Thermal";
    else if (anomaly.anomalyType === "Electro") targetArtifactType = "Electrical";
    else if (anomaly.anomalyType === "Fruit Punch") targetArtifactType = "Chemical";
    else if (anomaly.anomalyType === "Radiation") targetArtifactType = "Chemical";
    // Whirligig (vortex) intentionally falls through to Gravitational

    const pool = [];
    Object.keys(ARTIFACT_DB).forEach((key) => {
      const art = ARTIFACT_DB[key];
      // Legendary-tier rolls search by the Legendary type itself, since
      // tier-6 artifacts aren't categorized under the four elemental types.
      const typeMatches = isLegendaryRoll ? art.type === "Legendary" : art.type === targetArtifactType;
      if (typeMatches && art.tier === artifactTier) {
        pool.push({ id: key, ...art });
      }
    });

    if (pool.length === 0) return;

    const foundArtifact = pool[Math.floor(Math.random() * pool.length)];

    // Attach artifact to the anomaly object position on the map
    anomaly.spawnedArtifact = foundArtifact;
    log(`[ANOMALY SCAN] A stable ${foundArtifact.type} artifact signature (${foundArtifact.name}) detected inside the ${anomaly.anomalyType} field at (${anomaly.x}, ${anomaly.y}).`);
  });
}

function spawnMutantEncounterForTier(tier) {
  const count = 2 + Math.floor(Math.random() * tier);
  for (let i = 0; i < count; i++) {
    const minT = Math.max(1, tier - 1);
    const maxT = Math.min(3, tier);
    const mutantDb = pickRandomMutantByTier(minT, maxT);
    const ex = Math.min(Math.max(0, player.x + (i % 2 === 0 ? 2 : -2)), GRID_WIDTH - 1);
    const ey = Math.min(Math.max(0, player.y + (i > 1 ? 2 : -2)), GRID_HEIGHT - 1);
    if (mutantDb) enemies.push(createMutantFromDb(mutantDb, ex, ey));
  }
}

function spawnHumanEncounterForTier(factionName, tier) {
  const ranksByTier = ["Rookie", "Experienced", "Professional", "Veteran", "Master"];
  const rankName = ranksByTier[Math.min(tier - 1, ranksByTier.length - 1)];
  const count = 2 + Math.floor(Math.random() * 2);

  for (let i = 0; i < count; i++) {
    const w = pickRandomWeaponByTier(...rankToTierRange(rankName));
    const a = pickRandomArmorByTier(...rankToTierRange(rankName));
    const ex = Math.min(Math.max(0, player.x + (i % 2 === 0 ? 3 : -3)), GRID_WIDTH - 1);
    const ey = Math.min(Math.max(0, player.y + (i > 1 ? 3 : -3)), GRID_HEIGHT - 1);
    const enemy = new HumanEnemy(`${factionName} Operative`, ex, ey, factionName, rankName, w, a);
    enemies.push(enemy);
  }
}

function searchArea() {
    const currentZone = MACRO_MAP_DB.find(z => z.id === macroState.currentZoneId);
    if (!currentZone || !currentZone.hiddenConnections) {
        log('There is nothing hidden to find here.');
        return;
    }

    const undiscovered = currentZone.hiddenConnections.filter(
        id => !macroState.discoveredHiddenNodes.includes(id)
    );

    if (undiscovered.length === 0) {
        log('You have already found everything hidden in this area.');
        return;
    }

    undiscovered.forEach(hiddenId => {
        const hiddenZone = MACRO_MAP_DB.find(z => z.id === hiddenId);
        if (!hiddenZone || !hiddenZone.accessCondition) return;

        const { requiresCheck, DC } = hiddenZone.accessCondition;
        const check = rollSkillCheck(player, requiresCheck, DC);
        if (check.success) {
            macroState.discoveredHiddenNodes.push(hiddenId);
            log(`You discover a hidden path to ${hiddenZone.name}!`);
        }
    });

    renderMapUI();
}

function renderMapUI() {
    const currentZone = MACRO_MAP_DB.find(z => z.id === macroState.currentZoneId);
    if (!currentZone) return;

    document.getElementById('ui-current-zone-name').innerText = currentZone.name;
    document.getElementById('ui-current-zone-tier').innerText = currentZone.tier;
    document.getElementById('ui-current-zone-hazard').innerText = currentZone.baseHazardModifier;

    const searchBtn = document.getElementById('btn-search-area');
    const hasUndiscoveredHidden = currentZone.hiddenConnections && 
        currentZone.hiddenConnections.some(id => !macroState.discoveredHiddenNodes.includes(id));
    if (searchBtn) {
        searchBtn.style.display = hasUndiscoveredHidden ? 'inline-block' : 'none';
    }

    const listEl = document.getElementById('ui-connected-zones-list');
    if (!listEl) return;
    listEl.innerHTML = '';

    const availableConnections = currentZone.connectedZones || [];

    availableConnections.forEach(targetId => {
        const targetZone = MACRO_MAP_DB.find(z => z.id === targetId);
        if (!targetZone) return;

        const li = document.createElement('li');
        li.style.margin = '5px 0';
        
        const isHidden = targetZone.accessCondition !== undefined;
        const displayName = isHidden && !macroState.discoveredHiddenNodes.includes(targetId) ? 
            `[HIDDEN] ??? (DC ${targetZone.accessCondition.DC})` : 
            `${targetZone.name} (Tier ${targetZone.tier})`;

        li.innerHTML = `
            <span>${displayName}</span>
            <button onclick="travelToSector('${targetId}'); renderMapUI();" style="margin-left: 10px;">Travel</button>
        `;
        listEl.appendChild(li);
    });
}
// Initialize Map UI on load
renderMapUI();