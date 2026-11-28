export interface NationalLaw {
  id: string;
  title: string;
  costPP: number;
  description: string;
  revenueBonusPct: number; // % extra en ingresos
  approvalBonus: number; // Bono inmediato de aprobación
  corruptionDelta: number; // Cambio inmediato en corrupción
  welfareDelta: number; // Cambio inmediato en bienestar
  militaryBonusPct: number; // % extra en poder militar
}

export interface LawsState {
  enactedIds: string[];
}

export const NATIONAL_LAWS: NationalLaw[] = [
  {
    id: 'law_free_zone',
    title: 'Ley de Zonas Francas',
    costPP: 20,
    description: '+10% ingresos fiscales diarios por atracción comercial.',
    revenueBonusPct: 10,
    approvalBonus: 2,
    corruptionDelta: 0,
    welfareDelta: 1,
    militaryBonusPct: 0,
  },
  {
    id: 'law_anticorruption',
    title: 'Fiscalía Anticorrupción',
    costPP: 25,
    description: '-10% corrupción nacional y +5% aprobación ciudadana.',
    revenueBonusPct: 4,
    approvalBonus: 5,
    corruptionDelta: -10,
    welfareDelta: 2,
    militaryBonusPct: 0,
  },
  {
    id: 'law_education_act',
    title: 'Ley de Educación Pública',
    costPP: 22,
    description: '+8% bienestar social y +4% aprobación.',
    revenueBonusPct: 3,
    approvalBonus: 4,
    corruptionDelta: -2,
    welfareDelta: 8,
    militaryBonusPct: 0,
  },
  {
    id: 'law_defense_act',
    title: 'Doctrina de Defensa Nacional',
    costPP: 25,
    description: '+15% poder militar total en asaltos y defensa.',
    revenueBonusPct: 0,
    approvalBonus: -2,
    corruptionDelta: 0,
    welfareDelta: 0,
    militaryBonusPct: 15,
  },
  {
    id: 'law_green_energy',
    title: 'Transición Energética',
    costPP: 28,
    description: '+6% bienestar, +5% aprobación y +5% ingresos.',
    revenueBonusPct: 5,
    approvalBonus: 5,
    corruptionDelta: -2,
    welfareDelta: 6,
    militaryBonusPct: 0,
  },
  {
    id: 'law_internal_security',
    title: 'Ley de Seguridad Interna',
    costPP: 20,
    description: '-5% corrupción y +8% poder militar.',
    revenueBonusPct: 0,
    approvalBonus: 1,
    corruptionDelta: -5,
    welfareDelta: 2,
    militaryBonusPct: 8,
  },
];

export const INITIAL_LAWS: LawsState = {
  enactedIds: [],
};

export function computeLawRevenueMultiplier(enactedIds: string[]): number {
  let pct = 0;
  for (const id of enactedIds) {
    const law = NATIONAL_LAWS.find((l) => l.id === id);
    if (law) pct += law.revenueBonusPct;
  }
  return 1 + pct / 100;
}

export function computeLawMilitaryMultiplier(enactedIds: string[]): number {
  let pct = 0;
  for (const id of enactedIds) {
    const law = NATIONAL_LAWS.find((l) => l.id === id);
    if (law) pct += law.militaryBonusPct;
  }
  return 1 + pct / 100;
}
