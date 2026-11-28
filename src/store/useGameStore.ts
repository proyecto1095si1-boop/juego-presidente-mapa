import { create } from 'zustand';
import { buildInitialWorldGameData } from '../data/worldMapAdapter';
import { advanceDay } from '../engine/advanceDay';
import { INITIAL_DIPLOMACY } from '../engine/diplomacy';
import { INITIAL_ECONOMY } from '../engine/economy';
import { INITIAL_INTELLIGENCE, SPY_OPERATIONS, type SpyOperation } from '../engine/intelligence';
import { computeLawMilitaryMultiplier, INITIAL_LAWS, NATIONAL_LAWS } from '../engine/laws';
import { computeMilitaryPower, INITIAL_MILITARY, MILITARY_CATALOG } from '../engine/military';
import { INITIAL_MISSIONS, MISSIONS_CATALOG } from '../engine/missions';
import { hashState } from '../engine/random';
import { INITIAL_RESEARCH, TECH_CATALOG } from '../engine/research';
import { INITIAL_SOCIETY } from '../engine/society';
import { INITIAL_UN, UN_RESOLUTIONS } from '../engine/un';
import { INITIAL_SPACE, SPACE_MISSIONS } from '../engine/space';
import { resolveProvinceAssault } from '../engine/war';
import { loadGameSnapshot, saveGameSnapshot } from '../utils/saveSystem';
import type { CabinetTab, GameSpeed, GameState, MapMode } from '../types/game';
import type { UnitTypeId } from '../engine/military';

const { countries: INITIAL_COUNTRIES, provinces: INITIAL_PROVINCES } =
  buildInitialWorldGameData('ESP');

const FACTORY_COST = 200;
const ORDER_COST = 120;
const RECRUIT_COST = 150;
const INITIAL_SEED = 20250101;
const INITIAL_DATE = { year: 2025, month: 1, day: 1 };

export const useGameStore = create<GameState>((set, get) => ({
  schemaVersion: 1,
  seed: INITIAL_SEED,
  rngState: INITIAL_SEED,
  stateHash: hashState({ day: 1, date: INITIAL_DATE, seed: INITIAL_SEED }),

  viewLevel: 'global',
  focusedCountryId: null,
  selectedProvinceId: null,
  mapMode: 'political',

  day: 1,
  date: INITIAL_DATE,
  speed: 1,
  hdBalance: 40,
  diamonds: 120,
  approval: 74,
  activeAlert: null,

  economy: INITIAL_ECONOMY,
  society: INITIAL_SOCIETY,
  activeEvent: null,
  isTreasuryOpen: false,

  research: INITIAL_RESEARCH,
  military: INITIAL_MILITARY,
  diplomacy: INITIAL_DIPLOMACY,
  un: INITIAL_UN,
  space: INITIAL_SPACE,
  laws: INITIAL_LAWS,
  intelligence: INITIAL_INTELLIGENCE,
  missions: INITIAL_MISSIONS,
  newsFeed: [
    {
      id: 'news_init',
      dateLabel: '01/01/2025',
      headline: 'Inicia tu mandato presidencial. Gestiona economía, ciencia, diplomacia y defensa.',
    },
  ],
  atWarWith: [],
  cabinetTab: null,
  isCountryPickerOpen: false,

  countries: INITIAL_COUNTRIES,
  provinces: INITIAL_PROVINCES,
  playerCountryId: 'ESP',

  lastFeedback: null,

  focusCountry: (countryId: string) =>
    set({
      viewLevel: 'national',
      focusedCountryId: countryId,
      selectedProvinceId: null,
    }),

  selectProvince: (provinceId: string | null) =>
    set((state) => {
      if (!provinceId) return { selectedProvinceId: null };
      const prov = state.provinces[provinceId];
      return {
        selectedProvinceId: provinceId,
        focusedCountryId: prov ? prov.countryId : state.focusedCountryId,
        viewLevel: 'national',
      };
    }),

  resetToGlobal: () =>
    set({
      viewLevel: 'global',
      focusedCountryId: null,
      selectedProvinceId: null,
    }),

  setMapMode: (mode: MapMode) => set({ mapMode: mode }),

  setSpeed: (speed: GameSpeed) =>
    set((state) => {
      if (speed === 5 && state.diamonds <= 0) {
        return {
          lastFeedback: {
            id: Date.now(),
            message: 'Sin 💎 suficientes para velocidad 5x.',
            type: 'error',
          },
        };
      }
      return { speed };
    }),

  tickDay: () =>
    set((state) => {
      const effectiveSpeed: GameSpeed =
        state.speed === 5 && state.diamonds <= 0 ? 2 : state.speed;

      const outcome = advanceDay(
        {
          schemaVersion: state.schemaVersion,
          seed: state.seed,
          rngState: state.rngState,
          dayCount: state.day,
          date: state.date,
          hdBalance: state.hdBalance,
          diamonds: state.diamonds,
          approval: state.approval,
          playerCountryId: state.playerCountryId,
          countries: state.countries,
          provinces: state.provinces,
          economy: state.economy,
          society: state.society,
          research: state.research,
          military: state.military,
          diplomacy: state.diplomacy,
          laws: state.laws,
          atWarWith: state.atWarWith,
          unReputation: state.un.reputation,
        },
        effectiveSpeed
      );

      const nextHash = hashState({
        dayCount: outcome.next.dayCount,
        rngState: outcome.next.rngState,
        treasury: outcome.next.countries[state.playerCountryId]?.treasury ?? 0,
      });

      const nextNews = outcome.newsItem
        ? [outcome.newsItem, ...state.newsFeed].slice(0, 12)
        : state.newsFeed;

      return {
        rngState: outcome.next.rngState,
        day: outcome.next.dayCount,
        date: outcome.next.date,
        diamonds: outcome.next.diamonds,
        approval: outcome.next.approval,
        countries: outcome.next.countries,
        provinces: outcome.next.provinces,
        economy: outcome.next.economy,
        society: outcome.next.society,
        research: outcome.next.research,
        diplomacy: outcome.next.diplomacy,
        newsFeed: nextNews,
        speed: outcome.shouldAutoPause ? 0 : effectiveSpeed,
        activeEvent: outcome.triggeredEvent ?? state.activeEvent,
        activeAlert: outcome.completedTech
          ? {
              title: '🔬 Investigación Completada',
              body: `${outcome.completedTech.name}: ${outcome.completedTech.bonusLabel}.`,
            }
          : outcome.alertTitle && outcome.alertBody
          ? { title: outcome.alertTitle, body: outcome.alertBody }
          : state.activeAlert,
        stateHash: nextHash,
      };
    }),

  dismissAlert: () => set({ activeAlert: null }),

  setTreasuryOpen: (open: boolean) => set({ isTreasuryOpen: open }),

  setTaxRate: (rate: number) =>
    set((state) => ({
      economy: { ...state.economy, taxRate: Math.max(10, Math.min(55, rate)) },
    })),

  setInterestRate: (rate: number) =>
    set((state) => ({
      economy: { ...state.economy, interestRate: Math.max(2, Math.min(18, rate)) },
    })),

  issueBonds: () =>
    set((state) => {
      const player = state.countries[state.playerCountryId];
      if (!player) return state;
      return {
        countries: {
          ...state.countries,
          [player.id]: { ...player, treasury: player.treasury + 500 },
        },
        economy: { ...state.economy, debt: state.economy.debt + 550 },
        lastFeedback: {
          id: Date.now(),
          message: 'Bonos emitidos: +500 💰 (+550 deuda).',
          type: 'success',
        },
      };
    }),

  requestImfBailout: () =>
    set((state) => {
      const player = state.countries[state.playerCountryId];
      if (!player || state.economy.imfProgramActive) return state;
      return {
        countries: {
          ...state.countries,
          [player.id]: { ...player, treasury: player.treasury + 1000 },
        },
        economy: {
          ...state.economy,
          debt: state.economy.debt + 1050,
          imfProgramActive: true,
        },
        approval: Math.max(0, state.approval - 6),
        lastFeedback: {
          id: Date.now(),
          message: 'Acuerdo FMI firmado (+1000 💰, -6% Aprobación).',
          type: 'success',
        },
      };
    }),

  resolveEventOption: (optionId: string) =>
    set((state) => {
      const ev = state.activeEvent;
      const player = state.countries[state.playerCountryId];
      if (!ev || !player) return { activeEvent: null };
      const opt = ev.options.find((o) => o.id === optionId);
      if (!opt) return { activeEvent: null };

      return {
        activeEvent: null,
        countries: {
          ...state.countries,
          [player.id]: { ...player, treasury: player.treasury + opt.treasuryDelta },
        },
        approval: Math.max(0, Math.min(100, state.approval + opt.approvalDelta)),
        economy: {
          ...state.economy,
          inflation: Math.max(
            0.2,
            Number((state.economy.inflation + opt.inflationDelta).toFixed(2))
          ),
          corruption: Math.max(0, Math.min(100, state.economy.corruption + opt.corruptionDelta)),
        },
        lastFeedback: {
          id: Date.now(),
          message: `Decisión aplicada: ${opt.label}`,
          type: 'success',
        },
      };
    }),

  setCabinetTab: (tab: CabinetTab | null) => set({ cabinetTab: tab }),

  startResearch: (techId: string) =>
    set((state) => {
      const player = state.countries[state.playerCountryId];
      const tech = TECH_CATALOG.find((t) => t.id === techId);
      if (!player || !tech || state.research.activeTechId) return state;
      if (state.research.completedIds.includes(techId)) return state;
      if (player.treasury < tech.cost) {
        return {
          lastFeedback: {
            id: Date.now(),
            message: `Fondos insuficientes para ${tech.name} (${tech.cost} 💰).`,
            type: 'error',
          },
        };
      }
      return {
        countries: {
          ...state.countries,
          [player.id]: { ...player, treasury: player.treasury - tech.cost },
        },
        research: {
          ...state.research,
          activeTechId: tech.id,
          progressDays: 0,
        },
        lastFeedback: {
          id: Date.now(),
          message: `Investigando ${tech.name} (${tech.daysRequired} días).`,
          type: 'success',
        },
      };
    }),

  trainMilitaryUnit: (unitId: UnitTypeId) =>
    set((state) => {
      const player = state.countries[state.playerCountryId];
      const def = MILITARY_CATALOG.find((u) => u.id === unitId);
      if (!player || !def) return state;
      if (player.treasury < def.cost) {
        return {
          lastFeedback: {
            id: Date.now(),
            message: `Fondos insuficientes para ${def.name} (${def.cost} 💰).`,
            type: 'error',
          },
        };
      }
      return {
        countries: {
          ...state.countries,
          [player.id]: { ...player, treasury: player.treasury - def.cost },
        },
        military: {
          units: {
            ...state.military.units,
            [unitId]: (state.military.units[unitId] ?? 0) + 1,
          },
        },
        lastFeedback: {
          id: Date.now(),
          message: `Unidad entrenada: +1 ${def.name}.`,
          type: 'success',
        },
      };
    }),

  improveRelations: (targetCountryId: string) =>
    set((state) => {
      const player = state.countries[state.playerCountryId];
      const rel = state.diplomacy.relations[targetCountryId];
      if (!player || !rel) return state;
      if (player.politicalPower < 10) {
        return {
          lastFeedback: {
            id: Date.now(),
            message: 'Necesitas 10 Puntos Políticos.',
            type: 'error',
          },
        };
      }
      return {
        countries: {
          ...state.countries,
          [player.id]: { ...player, politicalPower: player.politicalPower - 10 },
        },
        diplomacy: {
          relations: {
            ...state.diplomacy.relations,
            [targetCountryId]: {
              ...rel,
              score: Math.min(100, rel.score + 15),
            },
          },
        },
        lastFeedback: {
          id: Date.now(),
          message: 'Relaciones diplomáticas mejoradas (+15).',
          type: 'success',
        },
      };
    }),

  signTradePact: (targetCountryId: string) =>
    set((state) => {
      const rel = state.diplomacy.relations[targetCountryId];
      if (!rel || rel.tradePact) return state;
      if (rel.score < 20) {
        return {
          lastFeedback: {
            id: Date.now(),
            message: 'Necesitas relación ≥ +20 para pacto comercial.',
            type: 'error',
          },
        };
      }
      return {
        diplomacy: {
          relations: {
            ...state.diplomacy.relations,
            [targetCountryId]: { ...rel, tradePact: true, score: Math.min(100, rel.score + 8) },
          },
        },
        lastFeedback: {
          id: Date.now(),
          message: 'Pacto Comercial firmado (+8 relación).',
          type: 'success',
        },
      };
    }),

  signAlliance: (targetCountryId: string) =>
    set((state) => {
      const rel = state.diplomacy.relations[targetCountryId];
      if (!rel || rel.alliance) return state;
      if (rel.score < 60) {
        return {
          lastFeedback: {
            id: Date.now(),
            message: 'Necesitas relación ≥ +60 para Alianza Militar.',
            type: 'error',
          },
        };
      }
      return {
        diplomacy: {
          relations: {
            ...state.diplomacy.relations,
            [targetCountryId]: { ...rel, alliance: true, score: Math.min(100, rel.score + 12) },
          },
        },
        lastFeedback: {
          id: Date.now(),
          message: '¡Alianza Militar sellada!',
          type: 'success',
        },
      };
    }),

  instantFinishResearch: () =>
    set((state) => {
      const tech = TECH_CATALOG.find((t) => t.id === state.research.activeTechId);
      if (!tech) return state;
      if (state.diamonds < 15) {
        return {
          lastFeedback: {
            id: Date.now(),
            message: 'Necesitas 15 💎 para completar al instante.',
            type: 'error',
          },
        };
      }
      return {
        diamonds: state.diamonds - 15,
        research: {
          completedIds: [...state.research.completedIds, tech.id],
          activeTechId: null,
          progressDays: 0,
        },
        activeAlert: {
          title: 'Investigación Acelerada 💎',
          body: `${tech.name} completada al instante (${tech.bonusLabel}).`,
        },
      };
    }),

  instantBuildFactory: (provinceId: string) =>
    set((state) => {
      const prov = state.provinces[provinceId];
      if (!prov || prov.countryId !== state.playerCountryId) return state;
      if (state.diamonds < 10) {
        return {
          lastFeedback: {
            id: Date.now(),
            message: 'Necesitas 10 💎 para construir al instante.',
            type: 'error',
          },
        };
      }
      return {
        diamonds: state.diamonds - 10,
        provinces: {
          ...state.provinces,
          [provinceId]: {
            ...prov,
            infrastructure: Math.min(10, prov.infrastructure + 1),
            economy: Math.min(100, prov.economy + 10),
          },
        },
        lastFeedback: {
          id: Date.now(),
          message: `⚡ Fábrica instantánea en ${prov.name} (+10% Eco, -10 💎).`,
          type: 'success',
        },
      };
    }),

  passUnResolution: (resolutionId: string) =>
    set((state) => {
      const player = state.countries[state.playerCountryId];
      const res = UN_RESOLUTIONS.find((r) => r.id === resolutionId);
      if (!player || !res || state.un.passedResolutions.includes(resolutionId)) return state;
      if (player.politicalPower < res.costPP) {
        return {
          lastFeedback: {
            id: Date.now(),
            message: `Necesitas ${res.costPP} Puntos Políticos.`,
            type: 'error',
          },
        };
      }
      return {
        countries: {
          ...state.countries,
          [player.id]: { ...player, politicalPower: player.politicalPower - res.costPP },
        },
        diamonds: state.diamonds + res.diamondReward,
        un: {
          reputation: Math.min(100, state.un.reputation + res.reputationDelta),
          passedResolutions: [...state.un.passedResolutions, res.id],
        },
        lastFeedback: {
          id: Date.now(),
          message: `ONU aprobó "${res.title}" (+${res.diamondReward} 💎).`,
          type: 'success',
        },
      };
    }),

  enactLaw: (lawId: string) =>
    set((state) => {
      const player = state.countries[state.playerCountryId];
      const law = NATIONAL_LAWS.find((l) => l.id === lawId);
      if (!player || !law || state.laws.enactedIds.includes(lawId)) return state;
      if (player.politicalPower < law.costPP) {
        return {
          lastFeedback: {
            id: Date.now(),
            message: `Necesitas ${law.costPP} Puntos Políticos para promulgar esta ley.`,
            type: 'error',
          },
        };
      }
      return {
        countries: {
          ...state.countries,
          [player.id]: { ...player, politicalPower: player.politicalPower - law.costPP },
        },
        laws: {
          enactedIds: [...state.laws.enactedIds, law.id],
        },
        approval: Math.max(0, Math.min(100, state.approval + law.approvalBonus)),
        economy: {
          ...state.economy,
          corruption: Math.max(0, Math.min(100, state.economy.corruption + law.corruptionDelta)),
        },
        society: {
          ...state.society,
          welfare: Math.max(0, Math.min(100, state.society.welfare + law.welfareDelta)),
        },
        lastFeedback: {
          id: Date.now(),
          message: `⚖️ Ley promulgada: ${law.title}.`,
          type: 'success',
        },
      };
    }),

  runSpyOperation: (opId: SpyOperation['id']) =>
    set((state) => {
      const player = state.countries[state.playerCountryId];
      const op = SPY_OPERATIONS.find((o) => o.id === opId);
      if (!player || !op) return state;
      if (player.treasury < op.costDollars || player.politicalPower < op.costPP) {
        return {
          lastFeedback: {
            id: Date.now(),
            message: `Requiere $${op.costDollars} y ${op.costPP} PP.`,
            type: 'error',
          },
        };
      }

      let nextProvinces = state.provinces;
      let nextCorruption = state.economy.corruption;
      let nextDiamonds = state.diamonds;
      let report = `Operación "${op.title}" completada con éxito.`;

      if (opId === 'intel_recon') {
        nextDiamonds += 5;
        report = 'Reconocimiento exitoso: defensas vecinas mapeadas (+5 💎).';
      } else if (opId === 'intel_sabotage' && state.selectedProvinceId) {
        const target = state.provinces[state.selectedProvinceId];
        if (target && target.countryId !== player.id) {
          nextProvinces = {
            ...state.provinces,
            [target.id]: {
              ...target,
              manpower: Math.max(2, Math.round(target.manpower * 0.65)),
              stability: Math.max(10, target.stability - 12),
            },
          };
          report = `Sabotaje en ${target.name}: guarnición reducida 35%.`;
        }
      } else if (opId === 'intel_counter') {
        nextCorruption = Math.max(0, nextCorruption - 4);
        report = 'Red de contraespionaje activa (-4% corrupción).';
      }

      return {
        countries: {
          ...state.countries,
          [player.id]: {
            ...player,
            treasury: player.treasury - op.costDollars,
            politicalPower: player.politicalPower - op.costPP,
          },
        },
        provinces: nextProvinces,
        diamonds: nextDiamonds,
        economy: { ...state.economy, corruption: nextCorruption },
        intelligence: {
          counterIntelActive: state.intelligence.counterIntelActive || opId === 'intel_counter',
          operationsCount: state.intelligence.operationsCount + 1,
          lastIntelReport: report,
        },
        lastFeedback: { id: Date.now(), message: `🕵️ ${report}`, type: 'success' },
      };
    }),

  claimMission: (missionId: string) =>
    set((state) => {
      const player = state.countries[state.playerCountryId];
      const mission = MISSIONS_CATALOG.find((m) => m.id === missionId);
      if (!player || !mission || state.missions.claimedIds.includes(missionId)) return state;
      if (!mission.isCompleted(state)) return state;

      return {
        countries: {
          ...state.countries,
          [player.id]: {
            ...player,
            treasury: player.treasury + mission.rewardDollars,
          },
        },
        diamonds: state.diamonds + mission.rewardDiamonds,
        missions: {
          claimedIds: [...state.missions.claimedIds, mission.id],
        },
        lastFeedback: {
          id: Date.now(),
          message: `🏆 Recompensa reclamada: +$${mission.rewardDollars} y +${mission.rewardDiamonds} 💎`,
          type: 'success',
        },
      };
    }),

  saveGame: () =>
    set((state) => {
      const player = state.countries[state.playerCountryId];
      if (!player) return state;
      const ok = saveGameSnapshot({
        schemaVersion: state.schemaVersion,
        savedAt: new Date().toISOString(),
        stateHash: state.stateHash,
        playerCountryId: state.playerCountryId,
        day: state.day,
        date: state.date,
        diamonds: state.diamonds,
        approval: state.approval,
        treasury: player.treasury,
        politicalPower: player.politicalPower,
        taxRate: state.economy.taxRate,
        interestRate: state.economy.interestRate,
        debt: state.economy.debt,
        completedTechIds: state.research.completedIds,
        enactedLawIds: state.laws.enactedIds,
        completedSpaceIds: state.space.completedMissionIds,
      });
      return {
        lastFeedback: {
          id: Date.now(),
          message: ok
            ? `💾 Partida guardada (Hash ${state.stateHash}).`
            : 'Guardado no disponible en este entorno.',
          type: ok ? 'success' : 'error',
        },
      };
    }),

  loadGame: () =>
    set((state) => {
      const snap = loadGameSnapshot();
      if (!snap) {
        return {
          lastFeedback: {
            id: Date.now(),
            message: 'No hay partida guardada todavía.',
            type: 'error',
          },
        };
      }
      const target = state.countries[snap.playerCountryId];
      if (!target) return state;
      return {
        playerCountryId: snap.playerCountryId,
        day: snap.day,
        date: snap.date,
        diamonds: snap.diamonds,
        approval: snap.approval,
        stateHash: snap.stateHash,
        countries: {
          ...state.countries,
          [snap.playerCountryId]: {
            ...target,
            isPlayer: true,
            treasury: snap.treasury,
            politicalPower: snap.politicalPower,
          },
        },
        economy: {
          ...state.economy,
          taxRate: snap.taxRate,
          interestRate: snap.interestRate,
          debt: snap.debt,
        },
        research: {
          ...state.research,
          completedIds: snap.completedTechIds,
        },
        laws: {
          enactedIds: snap.enactedLawIds,
        },
        space: {
          completedMissionIds: snap.completedSpaceIds,
          victoryAchieved: snap.completedSpaceIds.includes('space_mars_colony'),
        },
        lastFeedback: {
          id: Date.now(),
          message: `📂 Partida cargada (Día ${snap.day}, Hash ${snap.stateHash}).`,
          type: 'success',
        },
      };
    }),

  attackProvince: (provinceId: string) =>
    set((state) => {
      const prov = state.provinces[provinceId];
      if (!prov || prov.countryId === state.playerCountryId) return state;
      const basePower = computeMilitaryPower(state.military, state.research.completedIds);
      const myPower = Math.round(basePower * computeLawMilitaryMultiplier(state.laws.enactedIds));
      const { result, nextRngState } = resolveProvinceAssault(prov, myPower, state.rngState);

      const nextWarList = state.atWarWith.includes(prov.countryId)
        ? state.atWarWith
        : [...state.atWarWith, prov.countryId];

      const nextProvinces = result.victory
        ? {
            ...state.provinces,
            [provinceId]: {
              ...prov,
              countryId: state.playerCountryId,
              stability: Math.max(25, prov.stability - 20),
            },
          }
        : state.provinces;

      return {
        rngState: nextRngState,
        atWarWith: nextWarList,
        provinces: nextProvinces,
        diamonds: result.victory ? state.diamonds + 5 : state.diamonds,
        activeAlert: {
          title: result.victory ? '⚔️ Provincia Conquistada' : '🛡️ Asalto Fallido',
          body: result.summary + (result.victory ? ' (+5 💎 botín de guerra)' : ''),
        },
      };
    }),

  launchSpaceMission: (missionId: string, useDiamonds = false) =>
    set((state) => {
      const player = state.countries[state.playerCountryId];
      const mission = SPACE_MISSIONS.find((m) => m.id === missionId);
      if (!player || !mission || state.space.completedMissionIds.includes(missionId)) {
        return state;
      }

      if (useDiamonds) {
        if (state.diamonds < mission.instantDiamonds) {
          return {
            lastFeedback: {
              id: Date.now(),
              message: `Necesitas ${mission.instantDiamonds} 💎.`,
              type: 'error',
            },
          };
        }
      } else if (player.treasury < mission.costDollars) {
        return {
          lastFeedback: {
            id: Date.now(),
            message: `Fondos insuficientes (requiere $${mission.costDollars}).`,
            type: 'error',
          },
        };
      }

      const nextCompleted = [...state.space.completedMissionIds, mission.id];
      const isVictory = mission.id === 'space_mars_colony';

      return {
        countries: useDiamonds
          ? state.countries
          : {
              ...state.countries,
              [player.id]: { ...player, treasury: player.treasury - mission.costDollars },
            },
        diamonds:
          state.diamonds -
          (useDiamonds ? mission.instantDiamonds : 0) +
          mission.diamondReward,
        space: {
          completedMissionIds: nextCompleted,
          victoryAchieved: state.space.victoryAchieved || isVictory,
        },
        activeAlert: {
          title: isVictory ? '🏆 ¡VICTORIA ESPACIAL!' : `🚀 ${mission.title}`,
          body: isVictory
            ? `${player.name} ha colonizado Marte y lidera la humanidad (+${mission.diamondReward} 💎).`
            : `Misión completada con éxito (+${mission.diamondReward} 💎 de prestigio).`,
        },
      };
    }),

  setCountryPickerOpen: (open: boolean) => set({ isCountryPickerOpen: open }),

  selectPlayerCountry: (countryId: string) =>
    set((state) => {
      const target = state.countries[countryId];
      if (!target) return state;
      const nextCountries = { ...state.countries };
      const oldPlayer = nextCountries[state.playerCountryId];
      if (oldPlayer) {
        nextCountries[oldPlayer.id] = { ...oldPlayer, isPlayer: false };
      }
      nextCountries[countryId] = {
        ...target,
        isPlayer: true,
        treasury: Math.max(1500, target.treasury),
      };
      return {
        playerCountryId: countryId,
        countries: nextCountries,
        viewLevel: 'global',
        focusedCountryId: null,
        selectedProvinceId: null,
        lastFeedback: {
          id: Date.now(),
          message: `Ahora gobiernas ${target.name}.`,
          type: 'success',
        },
      };
    }),

  buildFactory: (provinceId: string) => {
    const state = get();
    const prov = state.provinces[provinceId];
    const player = state.countries[state.playerCountryId];
    if (!prov || !player) return;

    if (prov.countryId !== player.id) {
      set({
        lastFeedback: {
          id: Date.now(),
          message: 'Solo puedes construir en territorio propio.',
          type: 'error',
        },
      });
      return;
    }
    if (player.treasury < FACTORY_COST) {
      set({
        lastFeedback: {
          id: Date.now(),
          message: `Fondos insuficientes (requiere ${FACTORY_COST}).`,
          type: 'error',
        },
      });
      return;
    }

    set({
      countries: {
        ...state.countries,
        [player.id]: { ...player, treasury: player.treasury - FACTORY_COST },
      },
      provinces: {
        ...state.provinces,
        [provinceId]: {
          ...prov,
          infrastructure: Math.min(10, prov.infrastructure + 1),
          economy: Math.min(100, prov.economy + 8),
        },
      },
      lastFeedback: {
        id: Date.now(),
        message: `Fábrica construida en ${prov.name} (+8% Eco).`,
        type: 'success',
      },
    });
  },

  investInOrder: (provinceId: string) => {
    const state = get();
    const prov = state.provinces[provinceId];
    const player = state.countries[state.playerCountryId];
    if (!prov || !player) return;

    if (prov.countryId !== player.id) {
      set({
        lastFeedback: {
          id: Date.now(),
          message: 'Solo puedes invertir en orden en territorio propio.',
          type: 'error',
        },
      });
      return;
    }
    if (player.treasury < ORDER_COST) {
      set({
        lastFeedback: {
          id: Date.now(),
          message: `Fondos insuficientes (requiere ${ORDER_COST}).`,
          type: 'error',
        },
      });
      return;
    }

    set({
      countries: {
        ...state.countries,
        [player.id]: { ...player, treasury: player.treasury - ORDER_COST },
      },
      provinces: {
        ...state.provinces,
        [provinceId]: {
          ...prov,
          stability: Math.min(100, prov.stability + 12),
        },
      },
      lastFeedback: {
        id: Date.now(),
        message: `Orden reforzado en ${prov.name} (+12% Estab.).`,
        type: 'success',
      },
    });
  },

  recruitTroops: (provinceId: string) => {
    const state = get();
    const prov = state.provinces[provinceId];
    const player = state.countries[state.playerCountryId];
    if (!prov || !player) return;

    if (prov.countryId !== player.id) {
      set({
        lastFeedback: {
          id: Date.now(),
          message: 'No puedes reclutar en territorio extranjero.',
          type: 'error',
        },
      });
      return;
    }
    if (player.treasury < RECRUIT_COST) {
      set({
        lastFeedback: {
          id: Date.now(),
          message: `Fondos insuficientes (requiere ${RECRUIT_COST}).`,
          type: 'error',
        },
      });
      return;
    }

    set({
      countries: {
        ...state.countries,
        [player.id]: { ...player, treasury: player.treasury - RECRUIT_COST },
      },
      provinces: {
        ...state.provinces,
        [provinceId]: {
          ...prov,
          manpower: prov.manpower + 10,
          stability: Math.max(0, prov.stability - 3),
        },
      },
      lastFeedback: {
        id: Date.now(),
        message: `Regimiento reclutado en ${prov.name} (+10k tropas).`,
        type: 'success',
      },
    });
  },

  clearFeedback: () => set({ lastFeedback: null }),
}));
