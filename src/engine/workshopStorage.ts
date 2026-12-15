import { reconcileCompBoard } from './boardPositioner';
import { classifyCompGear } from './compAnalyzer';
import type { MetaComp, MetaCompUnit, S19Data, S19Equip, S19Unit } from '../types/s19';

export type WorkshopRoleTag = 'mainCarry' | 'subCarry' | 'mainTank';

export interface SandboxEntry {
  name: string;
  star: number;
  pos?: number;
  equipIds?: number[];
  roleTag?: WorkshopRoleTag;
}

export interface WorkshopMeta {
  name: string;
  playstyle: string;
  notes: string;
  jccCode: string;
  sourceName: string;
  sourceRosterSig: string;
  editingSavedId: string | null;
}

export interface SavedWorkshopComp {
  id: string;
  name: string;
  playstyle: string;
  notes: string;
  jccCode: string;
  sourceName?: string;
  sourceRosterSig?: string;
  level: number;
  emblems: Record<string, number>;
  units: SandboxEntry[];
  updatedAt: string;
}

export const EMPTY_WORKSHOP_META: WorkshopMeta = {
  name: '',
  playstyle: '',
  notes: '',
  jccCode: '',
  sourceName: '',
  sourceRosterSig: '',
  editingSavedId: null,
};

export const WORKSHOP_CODE_PREFIX = '【铲研所】';

export function computeRosterSig(names: string[]): string {
  return Array.from(new Set(names.filter(Boolean)))
    .sort((a, b) => a.localeCompare(b, 'zh-CN'))
    .join('|');
}

export function isOfficialCodeStale(meta: WorkshopMeta, currentNames: string[]): boolean {
  if (!meta.jccCode.trim() || !meta.sourceRosterSig) return false;
  return computeRosterSig(currentNames) !== meta.sourceRosterSig;
}

export function buildSandboxEntriesFromComp(
  comp: MetaComp,
  unitsByName: Record<string, S19Unit>,
  equipsById: Map<number, S19Equip>
): SandboxEntry[] {
  const reconciled = reconcileCompBoard(comp, unitsByName, equipsById);
  const posByName = new Map<string, number>();
  for (const u of reconciled.units) {
    if (u.pos != null) posByName.set(u.name, u.pos);
  }
  const geared = classifyCompGear(comp, unitsByName, equipsById);
  const roleByName = new Map<string, WorkshopRoleTag>();
  for (const g of geared) {
    if (g.roleTag === '主C') roleByName.set(g.unit.name, 'mainCarry');
    else if (g.roleTag === '主坦' || g.roleTag === '主坦推荐') roleByName.set(g.unit.name, 'mainTank');
    else if (g.roleTag === '副C') roleByName.set(g.unit.name, 'subCarry');
  }

  return comp.units
    .filter((cu) => Boolean(unitsByName[cu.name]))
    .map((cu) => {
      const pos = posByName.get(cu.name);
      const roleTag = roleByName.get(cu.name) || (cu.isCarry ? 'subCarry' : undefined);
      const equipIds = cu.equipIds?.length ? cu.equipIds.slice(0, 3) : undefined;
      return {
        name: cu.name,
        star: cu.star || (cu.isThreeStar ? 3 : 2),
        ...(pos != null ? { pos } : {}),
        ...(equipIds ? { equipIds } : {}),
        ...(roleTag ? { roleTag } : {}),
      };
    });
}

export function buildWorkshopMetaFromComp(comp: MetaComp): WorkshopMeta {
  const notesParts: string[] = [];
  if (comp.notes) notesParts.push(comp.notes);
  else if (comp.strategy) {
    if (comp.strategy.core) notesParts.push(`核心：${comp.strategy.core}`);
    if (comp.strategy.midDesc) notesParts.push(`节奏：${comp.strategy.midDesc}`);
  }
  return {
    name: comp.name,
    playstyle: comp.playstyle || '',
    notes: notesParts.join('\n').slice(0, 600),
    jccCode: comp.jccCode || '',
    sourceName: comp.name,
    sourceRosterSig: computeRosterSig(comp.units.map((u) => u.name)),
    editingSavedId: null,
  };
}

/**
 * Automatically pick an unoccupied hex (0..27) for a newly added unit using the smart board positioner.
 */
export function assignAutoPosForNewUnit(
  existingBoard: SandboxEntry[],
  newUnit: S19Unit,
  unitsByName: Record<string, S19Unit>,
  equipsById: Map<number, S19Equip>
): number {
  const tempComp: MetaComp = {
    id: 'workshop_temp',
    name: 'temp',
    source: 'custom',
    tier: 'A',
    tierRank: 2,
    avgRank: null,
    top4Rate: null,
    top1Rate: null,
    playRate: null,
    playstyle: '',
    difficulty: '',
    hasSmeech: false,
    unlockUnits: [],
    units: [
      ...existingBoard.map((e) => ({
        name: e.name,
        ...(e.pos != null ? { pos: e.pos } : {}),
        ...(e.equipIds?.length ? { equipIds: e.equipIds } : {}),
        ...(e.star >= 3 ? { isThreeStar: true } : {}),
        ...(e.roleTag === 'mainCarry' || e.roleTag === 'subCarry' ? { isCarry: true } : {}),
      })),
      { name: newUnit.name },
    ],
  };
  const reconciled = reconcileCompBoard(tempComp, unitsByName, equipsById);
  const placed = reconciled.units.find((u) => u.name === newUnit.name);
  if (placed?.pos != null) return placed.pos;
  const occupied = new Set(existingBoard.map((e) => e.pos).filter((p): p is number => p != null));
  for (let i = 0; i < 28; i++) {
    if (!occupied.has(i)) return i;
  }
  return 0;
}

export function sandboxEntriesToMetaUnits(entries: SandboxEntry[]): MetaCompUnit[] {
  return entries.map((e) => ({
    name: e.name,
    ...(e.pos != null ? { pos: e.pos } : {}),
    ...(e.equipIds?.length ? { equipIds: e.equipIds.slice(0, 3) } : {}),
    ...(e.roleTag === 'mainCarry' || e.roleTag === 'subCarry' ? { isCarry: true } : {}),
    ...(e.star >= 3 ? { isThreeStar: true } : {}),
    star: e.star,
  }));
}

export function workshopToMetaComp(
  input: {
    id: string;
    name: string;
    playstyle?: string;
    notes?: string;
    jccCode?: string;
    units: SandboxEntry[];
    updatedAt?: string;
  },
  unitsByName: Record<string, S19Unit>
): MetaComp {
  const metaUnits = sandboxEntriesToMetaUnits(input.units);
  const unlockUnits = metaUnits
    .map((u) => u.name)
    .filter((name) => Boolean(unitsByName[name]?.needUnlock));
  const hasPos = metaUnits.some((u) => u.pos != null);
  return {
    id: input.id,
    name: input.name.trim() || '未命名阵容',
    source: 'custom',
    tier: 'S',
    tierRank: 1,
    avgRank: null,
    top4Rate: null,
    top1Rate: null,
    playRate: null,
    playstyle: input.playstyle?.trim() || '自定义工坊',
    difficulty: '',
    ...(input.jccCode?.trim() ? { jccCode: input.jccCode.trim() } : {}),
    notes: input.notes?.trim() || undefined,
    author: '我的阵容',
    updatedAt: input.updatedAt,
    ...(hasPos ? { strategy: { finalUnits: metaUnits } } : {}),
    units: metaUnits,
    hasSmeech: metaUnits.some((u) => u.name === '史密奇'),
    unlockUnits,
  };
}

// --- Compact UTF-8 Base64URL encoding for 【铲研所】 share codes ---

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

interface CompactWorkshopPayload {
  v: 1;
  n: string;
  lv?: number;
  ps?: string;
  nt?: string;
  jc?: string;
  em?: Record<string, number>;
  u: Array<[string, number, number, number[]?, string?]>;
}

const ROLE_TO_SHORT: Record<WorkshopRoleTag, string> = {
  mainCarry: 'c',
  subCarry: 's',
  mainTank: 't',
};
const SHORT_TO_ROLE: Record<string, WorkshopRoleTag> = {
  c: 'mainCarry',
  s: 'subCarry',
  t: 'mainTank',
};

export function encodeWorkshopCode(
  input: {
    name: string;
    playstyle?: string;
    notes?: string;
    jccCode?: string;
    level?: number;
    emblems?: Record<string, number>;
    units: SandboxEntry[];
  },
  unitsByName: Record<string, S19Unit>
): string {
  const cleanName = (input.name.trim() || '自定义阵容').replace(/#/g, '').slice(0, 32);
  const payload: CompactWorkshopPayload = {
    v: 1,
    n: cleanName,
    ...(input.level && input.level !== 9 ? { lv: input.level } : {}),
    ...(input.playstyle?.trim() ? { ps: input.playstyle.trim().slice(0, 24) } : {}),
    ...(input.notes?.trim() ? { nt: input.notes.trim().slice(0, 400) } : {}),
    ...(input.jccCode?.trim() ? { jc: input.jccCode.trim().slice(0, 140) } : {}),
    ...(input.emblems && Object.keys(input.emblems).length
      ? {
          em: Object.fromEntries(
            Object.entries(input.emblems).filter(([, c]) => Number.isFinite(c) && c > 0)
          ),
        }
      : {}),
    u: input.units.slice(0, 14).map((e) => {
      const code = unitsByName[e.name]?.jccCode || e.name;
      const row: [string, number, number, number[]?, string?] = [
        code,
        Math.min(3, Math.max(1, Math.round(e.star || 2))),
        e.pos != null && e.pos >= 0 && e.pos < 28 ? e.pos : -1,
      ];
      if (e.equipIds?.length || e.roleTag) {
        row.push(e.equipIds?.length ? e.equipIds.slice(0, 3) : []);
      }
      if (e.roleTag) {
        row.push(ROLE_TO_SHORT[e.roleTag]);
      }
      return row;
    }),
  };
  const jsonBytes = new TextEncoder().encode(JSON.stringify(payload));
  const encoded = bytesToBase64Url(jsonBytes);
  return `${WORKSHOP_CODE_PREFIX}#${cleanName}#${encoded}`;
}

export interface DecodedWorkshopCode {
  name: string;
  playstyle: string;
  notes: string;
  jccCode: string;
  level: number;
  emblems: Record<string, number>;
  units: SandboxEntry[];
}

export function decodeWorkshopCode(
  rawText: string,
  data: S19Data
): { ok: true; value: DecodedWorkshopCode } | { ok: false; error: string } {
  const text = String(rawText || '').trim();
  if (!text) return { ok: false, error: '请先粘贴铲研所口令' };

  const match = text.match(/【铲研所】#([^#\n]*)#([A-Za-z0-9_-]+)/);
  if (!match) {
    return {
      ok: false,
      error: '未识别到有效口令（格式应为 【铲研所】#阵容名#...）',
    };
  }

  let parsed: CompactWorkshopPayload;
  try {
    const bytes = base64UrlToBytes(match[2]);
    const jsonText = new TextDecoder().decode(bytes);
    parsed = JSON.parse(jsonText) as CompactWorkshopPayload;
  } catch {
    return { ok: false, error: '口令内容已损坏或不完整，请重新复制' };
  }

  if (!parsed || parsed.v !== 1 || !Array.isArray(parsed.u)) {
    return { ok: false, error: '口令版本不受支持' };
  }

  const unitByCode = new Map<string, S19Unit>();
  const unitByName = new Map<string, S19Unit>();
  for (const u of data.units) {
    if (u.jccCode) unitByCode.set(u.jccCode, u);
    unitByName.set(u.name, u);
  }
  const validEquipIds = new Set((data.equips || []).map((e) => e.id));
  const validTraitNames = new Set(data.traits.map((t) => t.name));

  const units: SandboxEntry[] = [];
  const seen = new Set<string>();
  const usedHex = new Set<number>();

  for (const tuple of parsed.u.slice(0, 14)) {
    if (!Array.isArray(tuple) || typeof tuple[0] !== 'string') continue;
    const u = unitByCode.get(tuple[0]) || unitByName.get(tuple[0]);
    if (!u || seen.has(u.name)) continue;
    seen.add(u.name);
    const star = Math.min(3, Math.max(1, Math.round(Number(tuple[1]) || 2)));
    const rawPos = Number(tuple[2]);
    let pos: number | undefined;
    if (Number.isInteger(rawPos) && rawPos >= 0 && rawPos < 28 && !usedHex.has(rawPos)) {
      pos = rawPos;
      usedHex.add(rawPos);
    }
    const rawEq = Array.isArray(tuple[3]) ? tuple[3] : [];
    const equipIds = rawEq
      .map((x) => Number(x))
      .filter((id) => Number.isFinite(id) && validEquipIds.has(id))
      .slice(0, 3);
    const roleTag = typeof tuple[4] === 'string' ? SHORT_TO_ROLE[tuple[4]] : undefined;
    units.push({
      name: u.name,
      star,
      ...(pos != null ? { pos } : {}),
      ...(equipIds.length ? { equipIds } : {}),
      ...(roleTag ? { roleTag } : {}),
    });
  }

  if (units.length === 0) {
    return { ok: false, error: '口令中未找到有效的 S19 弈子' };
  }

  const emblems: Record<string, number> = {};
  if (parsed.em && typeof parsed.em === 'object') {
    for (const [k, v] of Object.entries(parsed.em)) {
      const cnt = Math.min(3, Math.max(0, Math.round(Number(v) || 0)));
      if (cnt > 0 && validTraitNames.has(k)) emblems[k] = cnt;
    }
  }

  const level = Math.min(11, Math.max(6, Math.round(Number(parsed.lv) || 9)));

  return {
    ok: true,
    value: {
      name: String(parsed.n || match[1] || '导入阵容').trim().slice(0, 40),
      playstyle: String(parsed.ps || '').trim().slice(0, 24),
      notes: String(parsed.nt || '').trim().slice(0, 600),
      jccCode: String(parsed.jc || '').trim().slice(0, 140),
      level,
      emblems,
      units,
    },
  };
}
