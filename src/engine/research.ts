export type ResearchBranch = 'economy' | 'military' | 'diplomacy' | 'space';

export interface TechNode {
  id: string;
  name: string;
  branch: ResearchBranch;
  cost: number;
  daysRequired: number;
  bonusLabel: string;
}

export interface ResearchState {
  completedIds: string[];
  activeTechId: string | null;
  progressDays: number;
}

export const TECH_CATALOG: TechNode[] = [
  {
    id: 'econ_industry_1',
    name: 'Automatización Industrial',
    branch: 'economy',
    cost: 220,
    daysRequired: 12,
    bonusLabel: '+12% ingresos diarios',
  },
  {
    id: 'econ_tax_digital',
    name: 'Hacienda Digital',
    branch: 'economy',
    cost: 300,
    daysRequired: 18,
    bonusLabel: '-6% corrupción nacional',
  },
  {
    id: 'mil_tactics_1',
    name: 'Doctrina Combinada',
    branch: 'military',
    cost: 260,
    daysRequired: 15,
    bonusLabel: '+18% poder militar',
  },
  {
    id: 'mil_drones',
    name: 'Escuadrón de Drones',
    branch: 'military',
    cost: 380,
    daysRequired: 22,
    bonusLabel: '+25% poder aéreo',
  },
  {
    id: 'dip_summit',
    name: 'Diplomacia Multilateral',
    branch: 'diplomacy',
    cost: 200,
    daysRequired: 10,
    bonusLabel: '+2 Puntos Políticos/día',
  },
  {
    id: 'space_sat',
    name: 'Satélite de Comunicaciones',
    branch: 'space',
    cost: 480,
    daysRequired: 25,
    bonusLabel: '+8% aprobación y prestigio',
  },
];

export const INITIAL_RESEARCH: ResearchState = {
  completedIds: [],
  activeTechId: null,
  progressDays: 0,
};

/** Avanza 1 día la investigación activa (Fase 9) */
export function advanceResearchDay(research: ResearchState): {
  nextResearch: ResearchState;
  completedTech: TechNode | null;
} {
  if (!research.activeTechId) {
    return { nextResearch: research, completedTech: null };
  }
  const tech = TECH_CATALOG.find((t) => t.id === research.activeTechId);
  if (!tech) {
    return {
      nextResearch: { ...research, activeTechId: null, progressDays: 0 },
      completedTech: null,
    };
  }

  const nextDays = research.progressDays + 1;
  if (nextDays >= tech.daysRequired) {
    return {
      nextResearch: {
        completedIds: [...research.completedIds, tech.id],
        activeTechId: null,
        progressDays: 0,
      },
      completedTech: tech,
    };
  }

  return {
    nextResearch: {
      ...research,
      progressDays: nextDays,
    },
    completedTech: null,
  };
}
