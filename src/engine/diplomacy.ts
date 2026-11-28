export interface DiplomaticRelation {
  countryId: string;
  score: number; // -100 .. +100
  tradePact: boolean;
  nonAggression: boolean;
  alliance: boolean;
}

export interface DiplomacyState {
  relations: Record<string, DiplomaticRelation>;
}

export const INITIAL_DIPLOMACY: DiplomacyState = {
  relations: {
    FRA: {
      countryId: 'FRA',
      score: 35,
      tradePact: false,
      nonAggression: true,
      alliance: false,
    },
  },
};

export function getRelationLabel(score: number): string {
  if (score >= 70) return 'Aliado';
  if (score >= 30) return 'Amistoso';
  if (score >= -20) return 'Neutral';
  if (score >= -60) return 'Tenso';
  return 'Hostil';
}
