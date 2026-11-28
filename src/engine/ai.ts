import type { DiplomacyState } from './diplomacy';
import { GameRandom } from './random';

export interface WorldNewsItem {
  id: string;
  dateLabel: string;
  headline: string;
}

/**
 * IA Rival mensual determinista (Fase 14):
 * actualiza relaciones diplomáticas de potencias vecinas y genera titulares del mundo.
 */
export function simulateMonthlyRivalAI(
  diplomacy: DiplomacyState,
  atWarWith: string[],
  unReputation: number,
  dateLabel: string,
  rng: GameRandom
): { nextDiplomacy: DiplomacyState; newsItem: WorldNewsItem | null } {
  const aiRng = rng.fork('rival_ai');
  const nextRelations = { ...diplomacy.relations };
  let newsItem: WorldNewsItem | null = null;

  for (const [cid, rel] of Object.entries(nextRelations)) {
    const isAtWar = atWarWith.includes(cid);
    const drift = isAtWar ? -8 : unReputation >= 70 ? 2 : aiRng.nextInt(-2, 2);
    const nextScore = Math.max(-100, Math.min(100, rel.score + drift));
    nextRelations[cid] = { ...rel, score: nextScore };

    if (!newsItem && isAtWar) {
      newsItem = {
        id: `news_${dateLabel}_${cid}`,
        dateLabel,
        headline: `Tensiones bélicas activas con ${cid}. El Consejo de Seguridad monitorea el frente.`,
      };
    } else if (!newsItem && rel.alliance) {
      newsItem = {
        id: `news_${dateLabel}_${cid}`,
        dateLabel,
        headline: `Ejercicios conjuntos y cooperación comercial fortalecen tu alianza con ${cid}.`,
      };
    }
  }

  if (!newsItem && aiRng.next() < 0.5) {
    const headlines = [
      'Mercados globales reportan estabilidad en materias primas estratégicas.',
      'Cumbre económica regional destaca el crecimiento de infraestructuras.',
      'Observadores internacionales evalúan la estabilidad fiscal de las potencias.',
    ];
    const pick = headlines[aiRng.nextInt(0, headlines.length - 1)] ?? headlines[0];
    newsItem = {
      id: `news_${dateLabel}_global`,
      dateLabel,
      headline: pick,
    };
  }

  return {
    nextDiplomacy: { relations: nextRelations },
    newsItem,
  };
}
