export type TraitType = '种族' | '职业' | '独占';

export interface S19Unit {
  id: string;
  name: string;
  nameEn: string;
  cost: 1 | 2 | 3 | 4 | 5 | 7;
  traits: string[];
  races: string[];
  classes: string[];
  aliases: string[];
  needUnlock: boolean;
  unlockDesc: string;
  slots: number;
  tftCode: string; // 3-char hex string for TFTSet19 team planner
  plannerDecimal: number;
  jccCode: string; // 2-char code from datatft
  abilityName: string;
  abilityDesc: string;
  icon: string;
}

export interface S19Trait {
  id: string;
  name: string;
  type: TraitType;
  breakpoints: number[];
  breakpointsRaw: string;
  min: number;
  desc: string;
  isUnique: boolean;
  isExcludedFromSmeech: boolean;
  isStarTrait: boolean;
  icon: string;
  svgViewBox?: string;
  svgBody?: string;
}

export interface S19EnsembleLineup {
  id: number;
  label: string;
  units: string[];
}

export interface S19EnsembleData {
  name: string;
  min: number;
  icon: string;
  pool: string[];
  lineups: S19EnsembleLineup[];
}

export type EmblemCategory = 'spatula' | 'pan' | 'elusive';

export interface S19Emblem {
  trait: string;
  category: EmblemCategory;
  recipePart: string;
  apiName: string;
  icon: string;
}

export interface S19Data {
  meta: {
    version: string;
    updatedAt: string;
    targetTraits: number;
  };
  units: S19Unit[];
  traits: S19Trait[];
  ensemble: S19EnsembleData;
  emblems: S19Emblem[];
}

export interface MetaCompUnit {
  name: string;
  isCarry?: boolean;
  items?: string[];
}

export interface MetaComp {
  id: string;
  name: string;
  source: 'jcc' | 'custom';
  tier: string;
  tierRank: number;
  avgRank: number | null;
  top4Rate: number | null;
  top1Rate: number | null;
  playRate: number | null;
  playstyle?: string;
  difficulty?: string;
  units: MetaCompUnit[];
  hasSmeech: boolean;
  unlockUnits: string[];
}

export interface UnitStrengthInfo {
  score: number;
  tier: 'S' | 'A' | 'B' | 'C';
  metaCount: number;
  bestCompName?: string;
}

export interface S19MetaData {
  meta: {
    updatedAt: string;
    source: string;
    version: string;
    compCount: number;
  };
  comps: MetaComp[];
  unitStrength: Record<string, UnitStrengthInfo>;
}
