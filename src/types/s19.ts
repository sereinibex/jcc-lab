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
