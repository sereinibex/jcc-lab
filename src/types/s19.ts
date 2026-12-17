export type TraitType = '种族' | '职业' | '独占';

export interface S19UnitStats {
  hp: string;
  ad: string;
  armor: number;
  mr: number;
  as: string;
  range: number;
  startMana: number;
  maxMana: number;
}

export interface S19UnitSpecialSkill {
  skillName: string;
  skillDetail: string;
  role?: string;
}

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
  chessId?: number;
  title?: string;
  role?: string;
  roleKey?: string;
  stats?: S19UnitStats;
  recEquips?: number[];
  specialSkills?: S19UnitSpecialSkill[];
}

export interface S19TraitLevel {
  level: number;
  style: number;
  desc: string;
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
  introduce?: string;
  levels?: S19TraitLevel[];
  unitNames?: string[];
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

export type EquipCategory =
  | 'part'
  | 'common'
  | 'aoen'
  | 'guangming'
  | 'emblem'
  | 'other'
  | 'consumable';

export interface S19Equip {
  id: number;
  name: string;
  tftName: string;
  nickname: string;
  aliases: string[];
  category: EquipCategory;
  formula: number[];
  effectAttr: string;
  effect: string;
  icon: string;
}

export interface S19Augment {
  id: string;
  name: string;
  tier: 'silver' | 'gold' | 'prismatic';
  rounds: string[];
  desc: string;
  aliases: string[];
}

export interface S19RoleInfo {
  key: string;
  name: string;
  desc: string;
}

export interface S19ReferenceData {
  levelExps: number[];
  poolSizes: number[];
  shopRates: { level: number; probs: string[] }[];
  roles: S19RoleInfo[];
}

export interface S19RewardItem {
  title: string;
  count?: string | number;
  equipId?: number;
  heroName?: string;
  star?: number;
}

export interface S19RewardOption {
  percent?: string;
  desc?: string;
  rewards: S19RewardItem[];
}

export interface S19RewardTier {
  label: string;
  options: S19RewardOption[];
}

export interface S19RewardTable {
  id: string;
  name: string;
  subtitle: string;
  category: 'trait' | 'mechanic' | 'augment';
  traitName?: string;
  heroName?: string;
  tiers: S19RewardTier[];
}

export interface S19Data {
  meta: {
    version: string;
    updatedAt: string;
    targetTraits: number;
    datatftFile?: string;
    datatftUpdateTime?: string;
  };
  units: S19Unit[];
  traits: S19Trait[];
  ensemble: S19EnsembleData;
  emblems: S19Emblem[];
  equips: S19Equip[];
  augments: S19Augment[];
  reference: S19ReferenceData;
  rewardTables?: S19RewardTable[];
}

export interface MetaCompUnit {
  name: string;
  isCarry?: boolean;
  items?: string[];
  equipIds?: number[];
  isThreeStar?: boolean;
  star?: number;
  pos?: number;
}

export interface MetaCompStrategy {
  finalUnits?: MetaCompUnit[];
  earlyUnits?: MetaCompUnit[];
  recommendedAugments?: string[];
  open?: string;
  core?: string;
  earlyDesc?: string;
  midDesc?: string;
  finalDesc?: string;
}

export type CompTier = 'S+' | 'S' | 'A' | 'B' | 'C' | 'D';

export interface CompTierOverride {
  revision?: string;
  tier?: CompTier;
  hidden?: boolean;
  recommended?: boolean;
  rosterSig: string;
  compName?: string;
  updatedAt?: string;
}

export interface CuratedCompRecord {
  status?: 'draft'|'live'|'trash';
  tags?:string;
  pinUntil?:string;
  publishAt?:string;
  locked?:boolean;
  order?:number;
  quickImport?:boolean;
  revision?: string;
  id: string;
  name: string;
  tier: CompTier;
  playstyle?: string;
  jccCode?: string;
  notes?: string;
  author?: string;
  imageId?: string;
  imageUrl?: string;
  pinned?: boolean;
  avgRank?: number | null;
  top4Rate?: number | null;
  top1Rate?: number | null;
  sourceRef?: string;
  units: MetaCompUnit[];
  createdAt?: string;
  updatedAt?: string;
}

export interface CuratedCompsStore {
  updatedAt: string;
  comps: CuratedCompRecord[];
  tierOverrides?: Record<string, CompTierOverride>;
}

export interface MetaComp {
  id: string;
  name: string;
  source: 'jcc' | 'curated' | 'custom';
  curated?: boolean;
  tags?: string;
  order?: number;
  pinned?: boolean;
  imageId?: string;
  imageUrl?: string;
  notes?: string;
  author?: string;
  updatedAt?: string;
  tier: string;
  originalTier?: string;
  tierOverridden?: boolean;
  tierRank: number;
  avgRank: number | null;
  top4Rate: number | null;
  top1Rate: number | null;
  playRate: number | null;
  playstyle?: string;
  difficulty?: string;
  jccCode?: string;
  strategyId?: number;
  strategy?: MetaCompStrategy;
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

export type AugmentTierRank = 'S' | 'A' | 'B' | 'C' | 'D';

export interface AugmentTierInfo {
  tier: AugmentTierRank;
  score: number;
}

export type EquipFitTier = 'S+' | 'S' | 'A' | 'B' | 'C';

export interface UnitEquipRec {
  equipId: number;
  category: 'common' | 'aoen' | 'guangming' | 'emblem';
  tier?: EquipFitTier;
  isCore?: boolean;
  required?: boolean;
  delta?: number | null;
  avgRank?: number | null;
  playRate?: number | null;
  sampleCount?: number;
  source?: 'datatft' | 'dataj' | 'both';
}

export interface UnitEquipCombo {
  equipIds: number[];
  avgRank?: number | null;
  top4Rate?: number | null;
  sampleCount?: number;
}

export interface UnitEquipProfile {
  common: UnitEquipRec[];
  artifacts: UnitEquipRec[];
  radiants: UnitEquipRec[];
  emblems: UnitEquipRec[];
  combos?: UnitEquipCombo[];
}

export interface S19MetaData {
  meta: {
    updatedAt: string;
    source: string;
    version: string;
    compCount: number;
    audit?:{id:string;name:string;changes:string[];signature:string}[];
    augmentTierPlatform?: string;
    augmentTierVersion?: string;
    unitEquipsUpdatedAt?: string;
    unitEquipsSource?: string;
  };
  comps: MetaComp[];
  unitStrength: Record<string, UnitStrengthInfo>;
  augmentTiers?: Record<string, AugmentTierInfo>;
  unitEquips?: Record<string, UnitEquipProfile>;
}

export type NoticeKind = 'hotfix' | 'patch' | 'maintenance' | 'other';

export interface JccNoticeSection {
  heading?: string;
  lines: string[];
}

export interface JccNotice {
  id: string;
  title: string;
  shortTitle: string;
  publishedAt: string;
  date: string;
  kind: NoticeKind;
  versionTag?: string;
  summary: string;
  sections: JccNoticeSection[];
  url: string;
}

export interface JccNoticesData {
  meta: {
    updatedAt: string;
    source: string;
    count: number;
  };
  notices: JccNotice[];
}
