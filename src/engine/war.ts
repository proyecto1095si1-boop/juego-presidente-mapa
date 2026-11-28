import type { Province } from '../types/game';
import { GameRandom } from './random';

export interface WarBattleResult {
  victory: boolean;
  attackerPower: number;
  defenderPower: number;
  casualties: number;
  summary: string;
}

/**
 * Resuelve un asalto táctico a una provincia (Fase 13) de forma determinista.
 */
export function resolveProvinceAssault(
  targetProvince: Province,
  playerMilitaryPower: number,
  rngState: number
): { result: WarBattleResult; nextRngState: number } {
  const rng = new GameRandom(rngState).fork(`war_${targetProvince.id}`);
  const terrainFactor = 1 + targetProvince.infrastructure * 0.06;
  const defenderPower = Math.round(
    (targetProvince.manpower * 4.5 + 35) * terrainFactor * (0.9 + rng.next() * 0.25)
  );
  const attackerRoll = Math.round(playerMilitaryPower * (0.92 + rng.next() * 0.18));

  const victory = attackerRoll >= defenderPower;
  const casualties = Math.max(1, Math.round(defenderPower * (victory ? 0.04 : 0.09)));

  return {
    result: {
      victory,
      attackerPower: attackerRoll,
      defenderPower,
      casualties,
      summary: victory
        ? `¡Victoria en ${targetProvince.name}! (${attackerRoll} vs ${defenderPower}). Provincia anexada.`
        : `Asalto repelido en ${targetProvince.name} (${attackerRoll} vs ${defenderPower}). Entrena más ejército.`,
    },
    nextRngState: rng.getState(),
  };
}
