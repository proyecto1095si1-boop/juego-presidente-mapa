export type UnitTypeId = 'infantry' | 'armor' | 'artillery' | 'airforce' | 'mercenaries';

export interface MilitaryUnitDef {
  id: UnitTypeId;
  name: string;
  cost: number;
  power: number;
  dailyUpkeep: number;
}

export interface MilitaryState {
  units: Record<UnitTypeId, number>;
}

export const MILITARY_CATALOG: MilitaryUnitDef[] = [
  { id: 'infantry', name: 'Infantería', cost: 120, power: 15, dailyUpkeep: 2 },
  { id: 'armor', name: 'Blindados', cost: 260, power: 40, dailyUpkeep: 5 },
  { id: 'artillery', name: 'Artillería', cost: 220, power: 32, dailyUpkeep: 4 },
  { id: 'airforce', name: 'Fuerza Aérea', cost: 420, power: 75, dailyUpkeep: 9 },
  { id: 'mercenaries', name: 'Mercenarios', cost: 180, power: 28, dailyUpkeep: 6 },
];

export const INITIAL_MILITARY: MilitaryState = {
  units: {
    infantry: 6,
    armor: 2,
    artillery: 2,
    airforce: 1,
    mercenaries: 0,
  },
};

export function computeMilitaryPower(
  military: MilitaryState,
  completedTechIds: string[]
): number {
  let base = 0;
  for (const def of MILITARY_CATALOG) {
    const qty = military.units[def.id] ?? 0;
    const airBonus = def.id === 'airforce' && completedTechIds.includes('mil_drones') ? 1.25 : 1;
    base += qty * def.power * airBonus;
  }
  const doctrineMult = completedTechIds.includes('mil_tactics_1') ? 1.18 : 1;
  return Math.round(base * doctrineMult);
}

export function computeMilitaryUpkeep(military: MilitaryState): number {
  return MILITARY_CATALOG.reduce(
    (sum, def) => sum + (military.units[def.id] ?? 0) * def.dailyUpkeep,
    0
  );
}
