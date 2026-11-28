import type { Province } from '../types/game';

export interface SocietyState {
  welfare: number; // 0..100
  education: number; // 0..100
  health: number; // 0..100
  unemployment: number; // 0..40 (%)
  urbanization: number; // 0..100 (%)
}

export const INITIAL_SOCIETY: SocietyState = {
  welfare: 72,
  education: 76,
  health: 78,
  unemployment: 8.4,
  urbanization: 74,
};

/**
 * Simulación mensual de población y sociedad (Fase 8):
 * actualiza natalidad/mortalidad en provincias propias y ajusta desempleo/bienestar.
 */
export function simulateMonthlySociety(
  society: SocietyState,
  provinces: Record<string, Province>,
  playerCountryId: string,
  taxRate: number,
  inflation: number
): { nextSociety: SocietyState; nextProvinces: Record<string, Province> } {
  const nextProvinces: Record<string, Province> = { ...provinces };

  // Crecimiento demográfico mensual influido por salud y bienestar
  const growthRate = 0.0008 + (society.health - 50) * 0.000015;

  for (const prov of Object.values(provinces)) {
    if (prov.countryId !== playerCountryId) continue;
    const popDelta = Math.max(1, Math.round(prov.population * growthRate));
    nextProvinces[prov.id] = {
      ...prov,
      population: prov.population + popDelta,
    };
  }

  const taxDrag = taxRate > 35 ? 0.35 : -0.15;
  const inflationDrag = inflation > 6 ? 0.4 : -0.1;

  const nextUnemployment = Math.max(
    2,
    Math.min(35, Number((society.unemployment + taxDrag * 0.5 + inflationDrag * 0.3).toFixed(1)))
  );
  const nextWelfare = Math.max(
    10,
    Math.min(100, Number((society.welfare - inflationDrag - taxDrag).toFixed(1)))
  );

  return {
    nextSociety: {
      ...society,
      unemployment: nextUnemployment,
      welfare: nextWelfare,
    },
    nextProvinces,
  };
}
