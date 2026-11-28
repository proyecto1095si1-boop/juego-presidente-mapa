import type { WorldNewsItem } from '../engine/ai';
import type { CalendarDate } from '../engine/clock';
import type { DiplomacyState } from '../engine/diplomacy';
import type { EconomicEvent, EconomyState } from '../engine/economy';
import type { IntelligenceState, SpyOperation } from '../engine/intelligence';
import type { LawsState } from '../engine/laws';
import type { MilitaryState, UnitTypeId } from '../engine/military';
import type { MissionsState } from '../engine/missions';
import type { ResearchState } from '../engine/research';
import type { SocietyState } from '../engine/society';
import type { UnState } from '../engine/un';
import type { SpaceState } from '../engine/space';

export type CabinetTab = 'research' | 'military' | 'diplomacy' | 'laws' | 'space' | 'missions';

export type ResourceType = 'grain' | 'iron' | 'oil' | 'tech' | 'wine' | 'timber';

export type MapMode = 'political' | 'economic' | 'stability';

export type ViewLevel = 'global' | 'national';

/** Velocidades de Fase 6: Pausa (0), 1x, 2x y 5x (acelerado con diamantes) */
export type GameSpeed = 0 | 1 | 2 | 5;

export interface Country {
  id: string;
  name: string;
  color: string;
  capitalProvinceId: string;
  treasury: number; // En dólares ($)
  politicalPower: number;
  isPlayer: boolean;
}

export interface Province {
  id: string;
  name: string;
  countryId: string;
  population: number; // En miles
  economy: number; // 0 - 100
  stability: number; // 0 - 100
  infrastructure: number; // Nivel 1 - 10
  manpower: number; // Tropas disponibles (en miles)
  resources: ResourceType[];
}

export interface ActionFeedback {
  id: number;
  message: string;
  type: 'success' | 'error';
}

export interface GameAlert {
  title: string;
  body: string;
}

export interface GameState {
  // Metadatos del motor determinista (Fase 5.5)
  schemaVersion: number;
  seed: number;
  rngState: number;
  stateHash: string;

  // Navegación jerárquica (LOD)
  viewLevel: ViewLevel;
  focusedCountryId: string | null;
  selectedProvinceId: string | null;
  mapMode: MapMode;

  // Reloj, ciclo real y diamantes (Fase 6)
  day: number;
  date: CalendarDate;
  speed: GameSpeed;
  hdBalance: number;
  diamonds: number; // Moneda premium para acelerar e instaconstruir
  approval: number;
  activeAlert: GameAlert | null;

  // Economía profunda y sociedad (Fases 7 y 8)
  economy: EconomyState;
  society: SocietyState;
  activeEvent: EconomicEvent | null;
  isTreasuryOpen: boolean;

  // Investigación, Ejército, Diplomacia, ONU y Guerra (Fases 9–13)
  research: ResearchState;
  military: MilitaryState;
  diplomacy: DiplomacyState;
  un: UnState;
  space: SpaceState;
  laws: LawsState;
  intelligence: IntelligenceState;
  missions: MissionsState;
  newsFeed: WorldNewsItem[];
  atWarWith: string[];
  cabinetTab: CabinetTab | null;
  isCountryPickerOpen: boolean;

  // Diccionarios de juego
  countries: Record<string, Country>;
  provinces: Record<string, Province>;
  playerCountryId: string;

  // Feedback visual
  lastFeedback: ActionFeedback | null;

  // Acciones de navegación
  focusCountry: (countryId: string) => void;
  selectProvince: (provinceId: string | null) => void;
  resetToGlobal: () => void;
  setMapMode: (mode: MapMode) => void;

  // Acciones de simulación y persistencia
  setSpeed: (speed: GameSpeed) => void;
  tickDay: () => void;
  dismissAlert: () => void;
  saveGame: () => void;
  loadGame: () => void;

  // Acciones de Economía y Tesorería (Fase 7)
  setTreasuryOpen: (open: boolean) => void;
  setTaxRate: (rate: number) => void;
  setInterestRate: (rate: number) => void;
  issueBonds: () => void;
  requestImfBailout: () => void;
  resolveEventOption: (optionId: string) => void;

  // Acciones de Gabinete, Diamantes, ONU, Leyes, Guerra y Espacio (Fases 9–16)
  setCabinetTab: (tab: CabinetTab | null) => void;
  startResearch: (techId: string) => void;
  instantFinishResearch: () => void;
  trainMilitaryUnit: (unitId: UnitTypeId) => void;
  improveRelations: (targetCountryId: string) => void;
  signTradePact: (targetCountryId: string) => void;
  signAlliance: (targetCountryId: string) => void;
  passUnResolution: (resolutionId: string) => void;
  enactLaw: (lawId: string) => void;
  runSpyOperation: (opId: SpyOperation['id']) => void;
  claimMission: (missionId: string) => void;
  attackProvince: (provinceId: string) => void;
  launchSpaceMission: (missionId: string, useDiamonds?: boolean) => void;
  setCountryPickerOpen: (open: boolean) => void;
  selectPlayerCountry: (countryId: string) => void;

  // Acciones sobre provincias
  buildFactory: (provinceId: string) => void;
  instantBuildFactory: (provinceId: string) => void;
  investInOrder: (provinceId: string) => void;
  recruitTroops: (provinceId: string) => void;
  clearFeedback: () => void;
}
