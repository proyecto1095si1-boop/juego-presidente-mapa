export interface UnResolution {
  id: string;
  title: string;
  costPP: number;
  reputationDelta: number;
  diamondReward: number;
  description: string;
}

export interface UnState {
  reputation: number; // 0..100
  passedResolutions: string[];
}

export const UN_RESOLUTIONS: UnResolution[] = [
  {
    id: 'un_peace_summit',
    title: 'Cumbre Mundial de Paz',
    costPP: 25,
    reputationDelta: 12,
    diamondReward: 15,
    description: '+12 Reputación ONU y +15 💎 de prestigio.',
  },
  {
    id: 'un_humanitarian',
    title: 'Fondo Humanitario Global',
    costPP: 20,
    reputationDelta: 8,
    diamondReward: 10,
    description: '+8 Reputación ONU y +10 💎.',
  },
  {
    id: 'un_climate_pact',
    title: 'Pacto de Energía Limpia',
    costPP: 30,
    reputationDelta: 15,
    diamondReward: 20,
    description: '+15 Reputación ONU y +20 💎.',
  },
];

export const INITIAL_UN: UnState = {
  reputation: 65,
  passedResolutions: [],
};
