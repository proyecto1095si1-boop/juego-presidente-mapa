import type { Country, Province } from '../types/game';
import { simulateMonthlyRivalAI, type WorldNewsItem } from './ai';
import { advanceCalendarDay, formatCalendarDate, type CalendarDate } from './clock';
import type { DiplomacyState } from './diplomacy';
import {
  simulateDailyEconomy,
  type EconomicEvent,
  type EconomyState,
} from './economy';
import { computeLawRevenueMultiplier, type LawsState } from './laws';
import { computeMilitaryUpkeep, type MilitaryState } from './military';
import { GameRandom } from './random';
import { advanceResearchDay, type ResearchState, type TechNode } from './research';
import { simulateMonthlySociety, type SocietyState } from './society';

export interface SimulationSnapshot {
  schemaVersion: number;
  seed: number;
  rngState: number;
  dayCount: number;
  date: CalendarDate;
  hdBalance: number;
  diamonds: number;
  approval: number;
  playerCountryId: string;
  countries: Record<string, Country>;
  provinces: Record<string, Province>;
  economy: EconomyState;
  society: SocietyState;
  research: ResearchState;
  military: MilitaryState;
  diplomacy: DiplomacyState;
  laws: LawsState;
  atWarWith: string[];
  unReputation: number;
}

export interface AdvanceDayOutcome {
  next: SimulationSnapshot;
  shouldAutoPause: boolean;
  alertTitle: string | null;
  alertBody: string | null;
  triggeredEvent: EconomicEvent | null;
  completedTech: TechNode | null;
  newsItem: WorldNewsItem | null;
}

/**
 * Función pura y determinista del motor completo (Fases 5.5–16):
 * conecta Investigación, Leyes, Pactos Comerciales, Mantenimiento Militar, Diamantes en 5x,
 * Sociedad, IA Rival, Eventos Económicos y Elecciones Semestrales.
 */
export function advanceDay(
  snapshot: SimulationSnapshot,
  speed: 0 | 1 | 2 | 5
): AdvanceDayOutcome {
  const rng = new GameRandom(snapshot.rngState);
  const { date, isMonthEnd, isElectionDay } = advanceCalendarDay(snapshot.date);
  const dateLabel = formatCalendarDate(date);

  const nextCountries: Record<string, Country> = { ...snapshot.countries };
  let nextProvinces: Record<string, Province> = snapshot.provinces;
  const player = nextCountries[snapshot.playerCountryId];

  // Velocidad 5x consume 0.25 💎/día; velocidades normales no consumen diamantes
  let nextDiamonds = snapshot.diamonds;
  if (speed === 5) {
    nextDiamonds = Math.max(0, Number((nextDiamonds - 0.25).toFixed(2)));
  }

  let nextApproval = snapshot.approval;
  let nextEconomy = snapshot.economy;
  let nextSociety = snapshot.society;
  let nextDiplomacy = snapshot.diplomacy;
  let shouldAutoPause = false;
  let alertTitle: string | null = null;
  let alertBody: string | null = null;
  let triggeredEvent: EconomicEvent | null = null;
  let newsItem: WorldNewsItem | null = null;

  // Avance diario de investigación en tiempo real (Fase 9)
  const { nextResearch, completedTech } = advanceResearchDay(snapshot.research);
  if (completedTech) {
    if (completedTech.id === 'econ_tax_digital') {
      nextEconomy = {
        ...nextEconomy,
        corruption: Math.max(0, nextEconomy.corruption - 6),
      };
    } else if (completedTech.id === 'space_sat') {
      nextApproval = Math.min(100, Number((nextApproval + 8).toFixed(1)));
      nextDiamonds += 10;
    }
  }

  if (player) {
    const ownedProvinces = Object.values(snapshot.provinces).filter(
      (p) => p.countryId === player.id
    );

    const econResult = simulateDailyEconomy(nextEconomy, ownedProvinces, isMonthEnd, rng);
    nextEconomy = econResult.nextEconomy;
    triggeredEvent = econResult.triggeredEvent;

    // Bonos reales conectados: Investigación + Leyes + Pactos Comerciales - Mantenimiento Militar
    const techRevMult = nextResearch.completedIds.includes('econ_industry_1') ? 1.12 : 1.0;
    const lawRevMult = computeLawRevenueMultiplier(snapshot.laws.enactedIds);
    const activeTradePacts = Object.values(snapshot.diplomacy.relations).filter(
      (r) => r.tradePact
    ).length;
    const tradeBonus = activeTradePacts * 15;
    const militaryUpkeep = computeMilitaryUpkeep(snapshot.military);

    const adjustedRevenue = Math.round(nextEconomy.lastDailyRevenue * techRevMult * lawRevMult) + tradeBonus;
    const adjustedExpenses = nextEconomy.lastDailyExpenses + militaryUpkeep;
    const netCashFlow = adjustedRevenue - adjustedExpenses;

    nextEconomy = {
      ...nextEconomy,
      lastDailyRevenue: adjustedRevenue,
      lastDailyExpenses: adjustedExpenses,
    };

    const ppGain = nextResearch.completedIds.includes('dip_summit') ? 3 : 1;
    const netTreasury = player.treasury + netCashFlow;

    nextCountries[player.id] = {
      ...player,
      treasury: netTreasury,
      politicalPower: Math.min(999, player.politicalPower + ppGain),
    };

    const avgStability =
      ownedProvinces.length > 0
        ? ownedProvinces.reduce((s, p) => s + p.stability, 0) / ownedProvinces.length
        : 50;

    const taxPenalty = nextEconomy.taxRate > 38 ? -0.25 : 0;
    const targetApproval = avgStability * 0.6 + nextSociety.welfare * 0.4;
    const drift = (targetApproval > nextApproval ? 0.3 : -0.3) + taxPenalty;
    nextApproval = Math.max(0, Math.min(100, Number((nextApproval + drift).toFixed(1))));

    // Cierre mensual: Sociedad (Fase 8) + IA Rival (Fase 14)
    if (isMonthEnd) {
      const socResult = simulateMonthlySociety(
        snapshot.society,
        snapshot.provinces,
        player.id,
        nextEconomy.taxRate,
        nextEconomy.inflation
      );
      nextSociety = socResult.nextSociety;
      nextProvinces = socResult.nextProvinces;

      const aiResult = simulateMonthlyRivalAI(
        snapshot.diplomacy,
        snapshot.atWarWith,
        snapshot.unReputation,
        dateLabel,
        rng
      );
      nextDiplomacy = aiResult.nextDiplomacy;
      newsItem = aiResult.newsItem;
    }

    if (triggeredEvent) {
      shouldAutoPause = true;
    }

    if (netTreasury < 0 && player.treasury >= 0) {
      shouldAutoPause = true;
      alertTitle = 'Crisis Fiscal';
      alertBody =
        'El tesoro nacional cayó por debajo de $0. Abre Economía para ajustar impuestos o emitir bonos.';
    }

    if (isElectionDay) {
      const swing = rng.fork('elections').nextInt(-4, 4);
      const voteShare = Math.max(5, Math.min(98, Math.round(nextApproval + swing)));
      const won = voteShare >= 50;
      if (won) nextDiamonds += 25;
      shouldAutoPause = true;
      alertTitle = won ? 'Elecciones Ganadas (+25 💎)' : 'Alerta Electoral';
      alertBody = won
        ? `Tu gobierno obtuvo ${voteShare}% de apoyo ciudadano y renueva mandato (+25 💎 de prestigio).`
        : `Solo obtuviste ${voteShare}% de aprobación. Mejora estabilidad y bienestar antes del próximo ciclo.`;
    }
  }

  return {
    next: {
      ...snapshot,
      rngState: rng.getState(),
      dayCount: snapshot.dayCount + 1,
      date,
      diamonds: nextDiamonds,
      approval: nextApproval,
      countries: nextCountries,
      provinces: nextProvinces,
      economy: nextEconomy,
      society: nextSociety,
      research: nextResearch,
      diplomacy: nextDiplomacy,
    },
    shouldAutoPause,
    alertTitle,
    alertBody,
    triggeredEvent,
    completedTech,
    newsItem,
  };
}
