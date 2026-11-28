import type { GameState } from '../types/game';
import { computeMilitaryPower } from './military';

export interface MissionDef {
  id: string;
  title: string;
  description: string;
  rewardDollars: number;
  rewardDiamonds: number;
  isCompleted: (state: GameState) => boolean;
}

export interface MissionsState {
  claimedIds: string[];
}

export const MISSIONS_CATALOG: MissionDef[] = [
  {
    id: 'm_first_tech',
    title: 'Primer Paso Científico',
    description: 'Completa al menos 1 tecnología en Ciencia.',
    rewardDollars: 400,
    rewardDiamonds: 15,
    isCompleted: (s) => s.research.completedIds.length >= 1,
  },
  {
    id: 'm_legislator',
    title: 'Legislador Reformista',
    description: 'Promulga 2 leyes nacionales en el Parlamento.',
    rewardDollars: 350,
    rewardDiamonds: 15,
    isCompleted: (s) => s.laws.enactedIds.length >= 2,
  },
  {
    id: 'm_military_power',
    title: 'Potencia Militar',
    description: 'Alcanza 280 o más de Poder Militar total.',
    rewardDollars: 500,
    rewardDiamonds: 20,
    isCompleted: (s) => computeMilitaryPower(s.military, s.research.completedIds) >= 280,
  },
  {
    id: 'm_un_leader',
    title: 'Líder en la ONU',
    description: 'Aprueba al menos 1 resolución internacional.',
    rewardDollars: 300,
    rewardDiamonds: 15,
    isCompleted: (s) => s.un.passedResolutions.length >= 1,
  },
  {
    id: 'm_conquest',
    title: 'Expansión Territorial',
    description: 'Inicia una campaña militar e invade una provincia.',
    rewardDollars: 600,
    rewardDiamonds: 25,
    isCompleted: (s) => s.atWarWith.length >= 1,
  },
  {
    id: 'm_space_start',
    title: 'Rumbo a las Estrellas',
    description: 'Completa tu primera misión en la Carrera Espacial.',
    rewardDollars: 800,
    rewardDiamonds: 30,
    isCompleted: (s) => s.space.completedMissionIds.length >= 1,
  },
];

export const INITIAL_MISSIONS: MissionsState = {
  claimedIds: [],
};
