export interface SpyOperation {
  id: 'intel_recon' | 'intel_sabotage' | 'intel_counter';
  title: string;
  costDollars: number;
  costPP: number;
  description: string;
}

export interface IntelligenceState {
  counterIntelActive: boolean;
  operationsCount: number;
  lastIntelReport: string | null;
}

export const SPY_OPERATIONS: SpyOperation[] = [
  {
    id: 'intel_recon',
    title: 'Reconocimiento Estratégico',
    costDollars: 100,
    costPP: 10,
    description: 'Revela el balance y defensas de potencias vecinas (+5 💎).',
  },
  {
    id: 'intel_sabotage',
    title: 'Sabotaje Logístico',
    costDollars: 250,
    costPP: 15,
    description: 'Reduce la guarnición defensiva de la provincia enemiga seleccionada.',
  },
  {
    id: 'intel_counter',
    title: 'Red de Contraespionaje',
    costDollars: 200,
    costPP: 10,
    description: 'Protege tus provincias y reduce corrupción nacional (-4%).',
  },
];

export const INITIAL_INTELLIGENCE: IntelligenceState = {
  counterIntelActive: false,
  operationsCount: 0,
  lastIntelReport: null,
};
