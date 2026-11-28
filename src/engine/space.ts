export interface SpaceMission {
  id: string;
  title: string;
  costDollars: number;
  instantDiamonds: number;
  diamondReward: number;
  description: string;
}

export interface SpaceState {
  completedMissionIds: string[];
  victoryAchieved: boolean;
}

export const SPACE_MISSIONS: SpaceMission[] = [
  {
    id: 'space_satellite',
    title: 'Satélite Orbital',
    costDollars: 600,
    instantDiamonds: 20,
    diamondReward: 10,
    description: 'Despliega tu primer satélite nacional de comunicaciones.',
  },
  {
    id: 'space_crewed',
    title: 'Misión Tripulada',
    costDollars: 1100,
    instantDiamonds: 35,
    diamondReward: 20,
    description: 'Envía astronautas a órbita baja terrestre.',
  },
  {
    id: 'space_moon_base',
    title: 'Base Lunar Permanente',
    costDollars: 2200,
    instantDiamonds: 55,
    diamondReward: 35,
    description: 'Establece una estación científica y minera en la Luna.',
  },
  {
    id: 'space_mars_probe',
    title: 'Sonda a Marte',
    costDollars: 3500,
    instantDiamonds: 75,
    diamondReward: 50,
    description: 'Cartografía el planeta rojo para la colonización.',
  },
  {
    id: 'space_mars_colony',
    title: 'Colonia Marciana (Victoria)',
    costDollars: 5500,
    instantDiamonds: 100,
    diamondReward: 100,
    description: '¡Culmina la Carrera Espacial y alcanza la Victoria Espacial!',
  },
];

export const INITIAL_SPACE: SpaceState = {
  completedMissionIds: [],
  victoryAchieved: false,
};
