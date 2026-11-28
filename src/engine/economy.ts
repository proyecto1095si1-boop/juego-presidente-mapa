import type { Province } from '../types/game';
import { GameRandom } from './random';

export type CreditRating = 'AAA' | 'AA' | 'A' | 'BBB' | 'BB' | 'B' | 'CCC';

export interface EconomyState {
  taxRate: number; // 10..55 (%)
  interestRate: number; // 2..18 (%)
  inflation: number; // % anualizado
  corruption: number; // 0..100
  debt: number; // Deuda soberana total
  reserves: number; // Reservas del Banco Central
  creditRating: CreditRating;
  imfProgramActive: boolean;
  lastDailyRevenue: number;
  lastDailyExpenses: number;
  revenueBreakdown: {
    incomeTax: number;
    vat: number;
    corporate: number;
    trade: number;
    resources: number;
    stateEnterprises: number;
  };
  expenseBreakdown: {
    education: number;
    health: number;
    defense: number;
    infrastructure: number;
    security: number;
    welfare: number;
    debtService: number;
  };
}

export interface EconomicEventOption {
  id: string;
  label: string;
  treasuryDelta: number;
  approvalDelta: number;
  inflationDelta: number;
  corruptionDelta: number;
}

export interface EconomicEvent {
  id: string;
  title: string;
  description: string;
  options: EconomicEventOption[];
}

export const INITIAL_ECONOMY: EconomyState = {
  taxRate: 28,
  interestRate: 5,
  inflation: 3.2,
  corruption: 22,
  debt: 450,
  reserves: 600,
  creditRating: 'A',
  imfProgramActive: false,
  lastDailyRevenue: 0,
  lastDailyExpenses: 0,
  revenueBreakdown: {
    incomeTax: 0,
    vat: 0,
    corporate: 0,
    trade: 0,
    resources: 0,
    stateEnterprises: 0,
  },
  expenseBreakdown: {
    education: 0,
    health: 0,
    defense: 0,
    infrastructure: 0,
    security: 0,
    welfare: 0,
    debtService: 0,
  },
};

export const ECONOMIC_EVENTS: EconomicEvent[] = [
  {
    id: 'export_boom',
    title: 'Boom Exportador',
    description: 'La demanda externa de tus productos creció con fuerza este trimestre.',
    options: [
      {
        id: 'save_reserves',
        label: 'Ahorrar en Tesoro (+260 💰)',
        treasuryDelta: 260,
        approvalDelta: 2,
        inflationDelta: 0.2,
        corruptionDelta: 0,
      },
      {
        id: 'cut_prices',
        label: 'Subsidiar consumo interno (+6% Aprob.)',
        treasuryDelta: 90,
        approvalDelta: 6,
        inflationDelta: -0.4,
        corruptionDelta: 0,
      },
    ],
  },
  {
    id: 'energy_shock',
    title: 'Crisis Energética Global',
    description: 'El precio internacional de la energía subió 30% y presiona los precios locales.',
    options: [
      {
        id: 'subsidize',
        label: 'Subsidiar tarifas (-180 💰, +3% Aprob.)',
        treasuryDelta: -180,
        approvalDelta: 3,
        inflationDelta: 0.1,
        corruptionDelta: 0,
      },
      {
        id: 'pass_through',
        label: 'Trasladar al mercado (-5% Aprob., +1.2% Infl.)',
        treasuryDelta: 0,
        approvalDelta: -5,
        inflationDelta: 1.2,
        corruptionDelta: 0,
      },
    ],
  },
  {
    id: 'port_strike',
    title: 'Huelga Portuaria Nacional',
    description: 'Los sindicatos portuarios exigen mejoras salariales y paralizan las aduanas.',
    options: [
      {
        id: 'negotiate',
        label: 'Acordar aumento (-140 💰, +4% Aprob.)',
        treasuryDelta: -140,
        approvalDelta: 4,
        inflationDelta: 0.3,
        corruptionDelta: -1,
      },
      {
        id: 'hardline',
        label: 'Mantener postura firme (-6% Aprob.)',
        treasuryDelta: -30,
        approvalDelta: -6,
        inflationDelta: 0,
        corruptionDelta: 1,
      },
    ],
  },
  {
    id: 'foreign_investment',
    title: 'Cumbre de Inversión Extranjera',
    description: 'Consorcios tecnológicos buscan instalar centros industriales en tu país.',
    options: [
      {
        id: 'tax_incentive',
        label: 'Ofrecer incentivos (+180 💰, -1% Corrup.)',
        treasuryDelta: 180,
        approvalDelta: 3,
        inflationDelta: -0.1,
        corruptionDelta: -1,
      },
      {
        id: 'strict_rules',
        label: 'Exigir regalías altas (+290 💰, -2% Aprob.)',
        treasuryDelta: 290,
        approvalDelta: -2,
        inflationDelta: 0.2,
        corruptionDelta: 0,
      },
    ],
  },
  {
    id: 'audit_scandal',
    title: 'Auditoría de Obras Públicas',
    description: 'Se detectaron sobrecostos en contratos estatales de infraestructura.',
    options: [
      {
        id: 'prosecute',
        label: 'Auditoría total (-80 💰, -5% Corrup., +5% Aprob.)',
        treasuryDelta: -80,
        approvalDelta: 5,
        inflationDelta: 0,
        corruptionDelta: -5,
      },
      {
        id: 'cover_up',
        label: 'Archivar informe (+60 💰, +4% Corrup., -7% Aprob.)',
        treasuryDelta: 60,
        approvalDelta: -7,
        inflationDelta: 0.2,
        corruptionDelta: 4,
      },
    ],
  },
];

const RATING_ORDER: CreditRating[] = ['CCC', 'B', 'BB', 'BBB', 'A', 'AA', 'AAA'];

function computeCreditRating(debtToAnnualRev: number, current: CreditRating): CreditRating {
  let targetIdx = 4; // A
  if (debtToAnnualRev < 0.25) targetIdx = 6; // AAA
  else if (debtToAnnualRev < 0.5) targetIdx = 5; // AA
  else if (debtToAnnualRev < 0.85) targetIdx = 4; // A
  else if (debtToAnnualRev < 1.2) targetIdx = 3; // BBB
  else if (debtToAnnualRev < 1.6) targetIdx = 2; // BB
  else if (debtToAnnualRev < 2.1) targetIdx = 1; // B
  else targetIdx = 0; // CCC

  const currentIdx = RATING_ORDER.indexOf(current);
  // Histéresis: cambia como máximo 1 escalón por evaluación
  if (targetIdx > currentIdx) return RATING_ORDER[Math.min(RATING_ORDER.length - 1, currentIdx + 1)];
  if (targetIdx < currentIdx) return RATING_ORDER[Math.max(0, currentIdx - 1)];
  return current;
}

/**
 * Calcula el balance económico diario (6 fuentes de ingreso + 7 categorías de gasto)
 * usando curva de recaudación con óptimo en ~32%, evasión y corrupción.
 */
export function simulateDailyEconomy(
  econ: EconomyState,
  ownedProvinces: Province[],
  isMonthEnd: boolean,
  rng: GameRandom
): { nextEconomy: EconomyState; netCashFlow: number; triggeredEvent: EconomicEvent | null } {
  const gdpBase = ownedProvinces.reduce(
    (sum, p) => sum + (p.population * 0.008 + p.economy * 1.4 + p.infrastructure * 6) * (p.stability / 100),
    0
  );

  // Curva de Laffer: eficiencia máxima cerca de 32%, cae si impuestos > 38% por evasión
  const evasionPenalty = econ.taxRate > 35 ? (econ.taxRate - 35) * 0.018 : 0;
  const corruptionLoss = econ.corruption * 0.004;
  const effectiveRate = Math.max(0.05, (econ.taxRate / 100) * (1 - evasionPenalty) * (1 - corruptionLoss));

  const grossRevenue = Math.max(10, Math.round(gdpBase * effectiveRate * 0.65));

  // Desglose exacto en 6 fuentes (suma = grossRevenue)
  const incomeTax = Math.round(grossRevenue * 0.28);
  const vat = Math.round(grossRevenue * 0.24);
  const corporate = Math.round(grossRevenue * 0.20);
  const trade = Math.round(grossRevenue * 0.12);
  const resources = Math.round(grossRevenue * 0.10);
  const stateEnterprises = grossRevenue - (incomeTax + vat + corporate + trade + resources);

  // 7 categorías de gasto diario
  const provCount = Math.max(1, ownedProvinces.length);
  const education = Math.round(provCount * 5.2);
  const health = Math.round(provCount * 5.0);
  const defense = Math.round(
    ownedProvinces.reduce((sum, p) => sum + p.manpower * 0.28, 0) + provCount * 2
  );
  const infrastructure = Math.round(
    ownedProvinces.reduce((sum, p) => sum + p.infrastructure * 0.9, 0)
  );
  const security = Math.round(provCount * 3.5);
  const welfare = Math.round(provCount * (econ.imfProgramActive ? 2.5 : 4.2));
  const debtService = Math.round((econ.debt * (econ.interestRate / 100)) / 30);

  const totalExpenses =
    education + health + defense + infrastructure + security + welfare + debtService;

  // Dinámica suave de inflación según tasa del Banco Central (equilibrio en 5%)
  const inflationDrift = (5 - econ.interestRate) * 0.04;
  const nextInflation = Math.max(
    0.2,
    Math.min(25, Number((econ.inflation + inflationDrift).toFixed(2)))
  );

  let nextRating = econ.creditRating;
  let triggeredEvent: EconomicEvent | null = null;

  if (isMonthEnd) {
    const annualRev = Math.max(1, grossRevenue * 360);
    nextRating = computeCreditRating(econ.debt / annualRev, econ.creditRating);

    // 35% de probabilidad mensual de un evento económico determinista
    const evRng = rng.fork('econ_events');
    if (evRng.next() < 0.35) {
      const idx = evRng.nextInt(0, ECONOMIC_EVENTS.length - 1);
      triggeredEvent = ECONOMIC_EVENTS[idx] ?? null;
    }
  }

  return {
    nextEconomy: {
      ...econ,
      inflation: nextInflation,
      creditRating: nextRating,
      lastDailyRevenue: grossRevenue,
      lastDailyExpenses: totalExpenses,
      revenueBreakdown: {
        incomeTax,
        vat,
        corporate,
        trade,
        resources,
        stateEnterprises,
      },
      expenseBreakdown: {
        education,
        health,
        defense,
        infrastructure,
        security,
        welfare,
        debtService,
      },
    },
    netCashFlow: grossRevenue - totalExpenses,
    triggeredEvent,
  };
}
