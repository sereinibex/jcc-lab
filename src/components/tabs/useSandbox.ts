import { useCallback, useEffect, useMemo, useState } from 'react';
import { reconcileCompBoard } from '../../engine/boardPositioner';
import { resolveEmblemTraitName } from '../../engine/compAnalyzer';
import { call } from '../../engine/operations';
import { evaluateBoardUnlocks } from '../../engine/unlockEvaluator';
import { platform } from '../../engine/useCommunity';
import {
  EMPTY_WORKSHOP_META,
  assignAutoPosForNewUnit,
  decodeWorkshopCode,
  encodeWorkshopCode,
  isOfficialCodeStale,
  workshopToMetaComp,
  type SavedWorkshopComp,
  type WorkshopRoleTag,
} from '../../engine/workshopStorage';
import type { MetaComp, S19Equip, S19Trait, S19Unit } from '../../types/s19';
import { SandboxTabProps } from './SandboxTypes';

export interface MySubmissionStatus {
  id: string;
  name: string;
  author: string;
  unitCount: number;
  status: string;
  reply: string;
  created: string;
}

const MY_SUBMISSIONS_KEY = 'jcc_my_submissions_v1';

function loadMySubmissionIds(): string[] {
  try {
    const raw = localStorage.getItem(MY_SUBMISSIONS_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string' && !!x).slice(0, 20) : [];
  } catch {
    return [];
  }
}

function saveMySubmissionId(id: string): string[] {
  const next = [id, ...loadMySubmissionIds().filter((x) => x !== id)].slice(0, 20);
  try {
    localStorage.setItem(MY_SUBMISSIONS_KEY, JSON.stringify(next));
  } catch {
    /* private mode */
  }
  return next;
}

export function useSandbox({
  data,
  metaData,
  state,
  setState,
  isAdminAuthed,
  onPublishToAdmin,
  onSelectEnsemble,
  onSendToSmeech,
  onInspectUnit,
  onInspectTrait,
  onToast,
}: SandboxTabProps) {
  const [emblemOpen, setEmblemOpen] = useState(false);
  const [ensembleOpen, setEnsembleOpen] = useState(false);
  const [trackerOpen, setTrackerOpen] = useState(true);
  const [selectedUnitName, setSelectedUnitName] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [shareComp, setShareComp] = useState<MetaComp | null>(null);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [submitAuthor, setSubmitAuthor] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [mySubmissionIds, setMySubmissionIds] = useState<string[]>(loadMySubmissionIds);
  const [mySubmissions, setMySubmissions] = useState<MySubmissionStatus[]>([]);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);
  const [submissionsOpen, setSubmissionsOpen] = useState(false);

  const unitsByName = useMemo(() => {
    const m: Record<string, S19Unit> = {};
    for (const u of data.units) m[u.name] = u;
    return m;
  }, [data.units]);

  const traitsByName = useMemo(() => {
    const m: Record<string, S19Trait> = {};
    for (const t of data.traits) m[t.name] = t;
    return m;
  }, [data.traits]);

  const equipsById = useMemo(() => {
    const m = new Map<number, S19Equip>();
    for (const eq of data.equips || []) m.set(eq.id, eq);
    return m;
  }, [data.equips]);

  // Clear selection if selected unit is no longer on board
  useEffect(() => {
    if (selectedUnitName && !state.sandboxBoard.some((b) => b.name === selectedUnitName)) {
      setSelectedUnitName(null);
    }
  }, [selectedUnitName, state.sandboxBoard]);

  // Ensure legacy sandboxBoard entries without `.pos` get clean auto-positions seamlessly
  useEffect(() => {
    const hasUnpositioned = state.sandboxBoard.some((b) => b.pos == null);
    if (!hasUnpositioned || state.sandboxBoard.length === 0) return;
    const temp = workshopToMetaComp(
      { id: 'legacy', name: 'temp', units: state.sandboxBoard },
      unitsByName
    );
    const reconciled = reconcileCompBoard(temp, unitsByName, equipsById);
    const posMap = new Map(reconciled.units.map((u) => [u.name, u.pos]));
    setState((s) => ({
      ...s,
      sandboxBoard: s.sandboxBoard.map((b) =>
        b.pos != null ? b : { ...b, pos: posMap.get(b.name) }
      ),
    }));
  }, [state.sandboxBoard, unitsByName, equipsById, setState]);

  const activeEnsembleUnits =
    state.ensemble && state.ensembleOn ? state.ensemble : null;
  const ensembleSet = useMemo(
    () => new Set(activeEnsembleUnits || []),
    [activeEnsembleUnits]
  );

  const boardAnalysis = useMemo(() => {
    const entries = state.sandboxBoard
      .map((item) => {
        const u = unitsByName[item.name];
        return u ? { unit: u, star: item.star, equipIds: item.equipIds } : null;
      })
      .filter((x): x is { unit: S19Unit; star: number; equipIds: number[] | undefined } => Boolean(x));

    const slotsUsed = entries.reduce((s, e) => s + e.unit.slots, 0);

    const distinctMap = new Map<string, { unit: S19Unit; star: number; equipIds?: number[] }>();
    for (const e of entries) {
      const prev = distinctMap.get(e.unit.name);
      if (!prev || e.star > prev.star) distinctMap.set(e.unit.name, e);
    }

    const counts: Record<string, number> = {};
    const unitEffectiveTraits = new Map<string, Set<string>>();
    for (const { unit, star, equipIds } of distinctMap.values()) {
      const effectiveTraits = new Set<string>(unit.traits);
      if (
        activeEnsembleUnits &&
        (ensembleSet.has(unit.name) || unit.name === '娑娜')
      ) {
        effectiveTraits.add('合奏');
      }
      if (equipIds?.length) {
        for (const eid of equipIds) {
          const embTrait = resolveEmblemTraitName(equipsById.get(eid), traitsByName);
          if (embTrait) effectiveTraits.add(embTrait);
        }
      }
      unitEffectiveTraits.set(unit.name, effectiveTraits);
      for (const tName of effectiveTraits) {
        const tr = traitsByName[tName];
        if (!tr) continue;
        counts[tName] = (counts[tName] || 0) + (tr.isStarTrait ? star : 1);
      }
    }

    for (const [embTrait, embCount] of Object.entries(state.sandboxEmblems)) {
      if (embCount <= 0) continue;
      if (traitsByName[embTrait]?.isStarTrait) {
        const eligibleStars = Array.from(distinctMap.values())
          .filter((e) => !unitEffectiveTraits.get(e.unit.name)?.has(embTrait))
          .map((e) => e.star || 1)
          .sort((a, b) => b - a);
        for (let idx = 0; idx < embCount; idx++) {
          counts[embTrait] = (counts[embTrait] || 0) + (eligibleStars[idx] ?? 1);
        }
      } else {
        counts[embTrait] = (counts[embTrait] || 0) + embCount;
      }
    }

    const activeNonUnique: { trait: S19Trait; count: number }[] = [];
    const activeUnique: { trait: S19Trait; count: number }[] = [];
    const nearTraits: { trait: S19Trait; count: number; gap: number }[] = [];

    for (const tr of data.traits) {
      const c = counts[tr.name] || 0;
      if (c <= 0 || tr.min <= 0) continue;
      if (c >= tr.min) {
        if (tr.isExcludedFromSmeech || tr.isUnique || tr.name === '神秘乐器') {
          activeUnique.push({ trait: tr, count: c });
        } else {
          activeNonUnique.push({ trait: tr, count: c });
        }
      } else {
        nearTraits.push({ trait: tr, count: c, gap: tr.min - c });
      }
    }

    activeNonUnique.sort((a, b) => b.count - a.count || a.trait.min - b.trait.min);
    nearTraits.sort((a, b) => a.gap - b.gap || b.count - a.count);

    const unlocks = evaluateBoardUnlocks(
      entries,
      activeNonUnique.length,
      state.sandboxLevel
    );

    return {
      entries,
      slotsUsed,
      activeNonUnique,
      activeUnique,
      nearTraits,
      unlocks,
    };
  }, [
    state.sandboxBoard,
    state.sandboxEmblems,
    state.sandboxLevel,
    unitsByName,
    traitsByName,
    equipsById,
    data.traits,
    activeEnsembleUnits,
    ensembleSet,
  ]);

  const selectedNames = useMemo(
    () => new Set(state.sandboxBoard.map((b) => b.name)),
    [state.sandboxBoard]
  );
  const unlockedNames = useMemo(() => new Set(state.unlocked), [state.unlocked]);

  const selectedEntry = useMemo(
    () => state.sandboxBoard.find((b) => b.name === selectedUnitName) || null,
    [state.sandboxBoard, selectedUnitName]
  );

  const codeIsStale = useMemo(
    () =>
      isOfficialCodeStale(
        state.sandboxMeta,
        state.sandboxBoard.map((b) => b.name)
      ),
    [state.sandboxMeta, state.sandboxBoard]
  );

  const handleToggleBoardUnit = (u: S19Unit) => {
    const exists = state.sandboxBoard.some((b) => b.name === u.name);
    if (exists) {
      setState((s) => ({
        ...s,
        sandboxBoard: s.sandboxBoard.filter((b) => b.name !== u.name),
      }));
      if (selectedUnitName === u.name) setSelectedUnitName(null);
      return;
    }
    if (state.sandboxBoard.length >= 14) {
      onToast('工坊最多放置 14 个弈子');
      return;
    }
    const autoPos = assignAutoPosForNewUnit(state.sandboxBoard, u, unitsByName, equipsById);
    setState((s) => ({
      ...s,
      sandboxBoard: [...s.sandboxBoard, { name: u.name, star: 2, pos: autoPos }],
    }));
    setSelectedUnitName(u.name);
  };

  const handleRemoveUnit = (name: string) => {
    setState((s) => ({
      ...s,
      sandboxBoard: s.sandboxBoard.filter((b) => b.name !== name),
    }));
    if (selectedUnitName === name) setSelectedUnitName(null);
  };

  const handleMoveUnit = (unitName: string, targetPos: number) => {
    if (targetPos < 0 || targetPos >= 28) return;
    setState((s) => {
      const mover = s.sandboxBoard.find((b) => b.name === unitName);
      if (!mover || mover.pos === targetPos) return s;
      const oldPos = mover.pos;
      const occupant = s.sandboxBoard.find((b) => b.pos === targetPos && b.name !== unitName);
      return {
        ...s,
        sandboxBoard: s.sandboxBoard.map((b) => {
          if (b.name === unitName) return { ...b, pos: targetPos };
          if (occupant && b.name === occupant.name) {
            if (oldPos != null) return { ...b, pos: oldPos };
            const { pos: _p, ...rest } = b;
            return rest;
          }
          return b;
        }),
      };
    });
  };

  const handleAutoLayout = () => {
    if (state.sandboxBoard.length === 0) return;
    const stripped = state.sandboxBoard.map(({ pos: _p, ...rest }) => rest);
    const temp = workshopToMetaComp({ id: 'auto', name: 'auto', units: stripped }, unitsByName);
    const reconciled = reconcileCompBoard(temp, unitsByName, equipsById);
    const posMap = new Map(reconciled.units.map((u) => [u.name, u.pos]));
    setState((s) => ({
      ...s,
      sandboxBoard: s.sandboxBoard.map((b) => ({ ...b, pos: posMap.get(b.name) })),
    }));
    onToast('已按射程与主C/主坦定位智能摆位');
  };

  const handleSetStar = (name: string, star: number) => {
    setState((s) => ({
      ...s,
      sandboxBoard: s.sandboxBoard.map((b) => (b.name === name ? { ...b, star } : b)),
    }));
  };

  const handleSetRole = (name: string, roleTag?: WorkshopRoleTag) => {
    setState((s) => ({
      ...s,
      sandboxBoard: s.sandboxBoard.map((b) => {
        if (b.name !== name) return b;
        const copy = { ...b };
        if (roleTag) copy.roleTag = roleTag;
        else delete copy.roleTag;
        return copy;
      }),
    }));
  };

  const handleAddEquip = (name: string, equipId: number) => {
    const entry = state.sandboxBoard.find((b) => b.name === name);
    if (!entry) return;
    const cur = entry.equipIds || [];
    if (cur.length >= 3) {
      onToast('单个弈子最多装配 3 件装备（点已装图标可卸下）');
      return;
    }
    setState((s) => ({
      ...s,
      sandboxBoard: s.sandboxBoard.map((b) =>
        b.name === name ? { ...b, equipIds: [...(b.equipIds || []), equipId] } : b
      ),
    }));
  };

  const handleRemoveEquipAt = (name: string, idx: number) => {
    setState((s) => ({
      ...s,
      sandboxBoard: s.sandboxBoard.map((b) => {
        if (b.name !== name) return b;
        const next = [...(b.equipIds || [])];
        next.splice(idx, 1);
        const { equipIds: _e, ...rest } = b;
        return next.length ? { ...rest, equipIds: next } : rest;
      }),
    }));
  };

  const updateMeta = (patch: Partial<typeof state.sandboxMeta>) => {
    setState((s) => ({
      ...s,
      sandboxMeta: { ...s.sandboxMeta, ...patch },
    }));
  };

  const handleClearBoard = () => {
    setSelectedUnitName(null);
    setState((s) => ({
      ...s,
      sandboxBoard: [],
      sandboxEmblems: {},
      sandboxMeta: { ...EMPTY_WORKSHOP_META },
    }));
  };

  const handleSaveComp = (asNew = false) => {
    if (state.sandboxBoard.length === 0) {
      onToast('请先在棋盘上添加至少 1 个弈子');
      return;
    }
    const compName =
      state.sandboxMeta.name.trim() ||
      (boardAnalysis.activeNonUnique[0]
        ? `${boardAnalysis.activeNonUnique[0].count}${boardAnalysis.activeNonUnique[0].trait.name}自定义`
        : `${state.sandboxBoard[0].name}阵容`);
    const nowIso = new Date().toISOString();
    const existingId = !asNew ? state.sandboxMeta.editingSavedId : null;
    const targetId =
      existingId && state.savedWorkshopComps.some((c) => c.id === existingId)
        ? existingId
        : `ws_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

    const record: SavedWorkshopComp = {
      id: targetId,
      name: compName,
      playstyle: state.sandboxMeta.playstyle.trim(),
      notes: state.sandboxMeta.notes.trim(),
      jccCode: state.sandboxMeta.jccCode.trim(),
      sourceName: state.sandboxMeta.sourceName || undefined,
      sourceRosterSig: state.sandboxMeta.sourceRosterSig || undefined,
      level: state.sandboxLevel,
      emblems: { ...state.sandboxEmblems },
      units: state.sandboxBoard.map((u) => ({
        ...u,
        ...(u.equipIds?.length ? { equipIds: [...u.equipIds] } : {}),
      })),
      updatedAt: nowIso,
    };

    setState((s) => {
      const rest = s.savedWorkshopComps.filter((c) => c.id !== targetId);
      return {
        ...s,
        sandboxMeta: {
          ...s.sandboxMeta,
          name: compName,
          editingSavedId: targetId,
        },
        savedWorkshopComps: [record, ...rest].slice(0, 40),
      };
    });
    onToast(existingId ? `已更新「${compName}」` : `已保存到我的阵容「${compName}」`);
  };

  const handleLoadSavedComp = (saved: SavedWorkshopComp) => {
    setSelectedUnitName(null);
    setState((s) => ({
      ...s,
      sandboxLevel: saved.level || 9,
      sandboxEmblems: { ...(saved.emblems || {}) },
      sandboxBoard: saved.units.map((u) => ({
        ...u,
        ...(u.equipIds?.length ? { equipIds: [...u.equipIds] } : {}),
      })),
      sandboxMeta: {
        name: saved.name,
        playstyle: saved.playstyle || '',
        notes: saved.notes || '',
        jccCode: saved.jccCode || '',
        sourceName: saved.sourceName || '',
        sourceRosterSig: saved.sourceRosterSig || '',
        editingSavedId: saved.id,
      },
    }));
    onToast(`已载入「${saved.name}」`);
  };

  const handleDeleteSavedComp = (id: string, name: string) => {
    setState((s) => ({
      ...s,
      savedWorkshopComps: s.savedWorkshopComps.filter((c) => c.id !== id),
      sandboxMeta:
        s.sandboxMeta.editingSavedId === id
          ? { ...s.sandboxMeta, editingSavedId: null }
          : s.sandboxMeta,
    }));
    onToast(`已删除「${name}」`);
  };

  const handleDuplicateSavedComp = (saved: SavedWorkshopComp) => {
    const copy: SavedWorkshopComp = {
      ...saved,
      id: `ws_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      name: `${saved.name} 副本`,
      updatedAt: new Date().toISOString(),
    };
    setState((s) => ({
      ...s,
      savedWorkshopComps: [copy, ...s.savedWorkshopComps].slice(0, 40),
    }));
    onToast(`已复制「${copy.name}」`);
  };

  const copyText = async (text: string, okMsg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onToast(okMsg);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      onToast(okMsg);
    }
  };

  const handleCopyWorkshopCode = (target?: SavedWorkshopComp) => {
    const units = target ? target.units : state.sandboxBoard;
    if (!units.length) {
      onToast('请先添加弈子后再分享口令');
      return;
    }
    const code = encodeWorkshopCode(
      target
        ? {
            name: target.name,
            playstyle: target.playstyle,
            notes: target.notes,
            jccCode: target.jccCode,
            level: target.level,
            emblems: target.emblems,
            units: target.units,
          }
        : {
            name: state.sandboxMeta.name || '我的自定义阵容',
            playstyle: state.sandboxMeta.playstyle,
            notes: state.sandboxMeta.notes,
            jccCode: state.sandboxMeta.jccCode,
            level: state.sandboxLevel,
            emblems: state.sandboxEmblems,
            units: state.sandboxBoard,
          },
      unitsByName
    );
    void copyText(code, '已复制铲研所分享口令，好友可在工坊一键导入');
  };

  const handleImportCodeSubmit = () => {
    const res = decodeWorkshopCode(importText, data);
    if (!res.ok) {
      onToast(res.error);
      return;
    }
    const v = res.value;
    setSelectedUnitName(null);
    setState((s) => ({
      ...s,
      sandboxLevel: v.level,
      sandboxEmblems: v.emblems,
      sandboxBoard: v.units,
      sandboxMeta: {
        name: v.name,
        playstyle: v.playstyle,
        notes: v.notes,
        jccCode: v.jccCode,
        sourceName: '',
        sourceRosterSig: '',
        editingSavedId: null,
      },
    }));
    setImportText('');
    setImportOpen(false);
    onToast(`已导入「${v.name}」（${v.units.length} 弈子）`);
  };

  const handleCopyJccCode = () => {
    const code = state.sandboxMeta.jccCode.trim();
    if (!code) return;
    void copyText(
      code,
      codeIsStale
        ? '已复制原官方阵容码（注意：不含你在工坊里的修改）'
        : '已复制游戏阵容码，可去游戏内导入'
    );
  };

  const handleOpenShareCard = (target?: SavedWorkshopComp) => {
    const units = target ? target.units : state.sandboxBoard;
    if (!units.length) {
      onToast('请先添加弈子再生成一图流');
      return;
    }
    const mc = workshopToMetaComp(
      target
        ? {
            id: target.id,
            name: target.name,
            playstyle: target.playstyle,
            notes: target.notes,
            jccCode: target.jccCode,
            units: target.units,
            updatedAt: target.updatedAt,
          }
        : {
            id: 'workshop_current',
            name: state.sandboxMeta.name || '我的自定义阵容',
            playstyle: state.sandboxMeta.playstyle,
            notes: state.sandboxMeta.notes,
            jccCode: state.sandboxMeta.jccCode,
            units: state.sandboxBoard,
          },
      unitsByName
    );
    setShareComp(mc);
  };

  const refreshMySubmissions = useCallback(async (idsOverride?: string[]) => {
    const ids = idsOverride ?? loadMySubmissionIds();
    setMySubmissionIds(ids);
    if (!ids.length) {
      setMySubmissions([]);
      return;
    }
    setLoadingSubmissions(true);
    try {
      const res = await call<{ items?: MySubmissionStatus[] }>('', {
        action: 'submissionStatus',
        ids,
      });
      setMySubmissions(Array.isArray(res.items) ? res.items : []);
    } catch {
      /* ignore transient fetch error */
    } finally {
      setLoadingSubmissions(false);
    }
  }, []);

  useEffect(() => {
    if (submissionsOpen && mySubmissionIds.length > 0) {
      void refreshMySubmissions(mySubmissionIds);
    }
  }, [submissionsOpen, mySubmissionIds, refreshMySubmissions]);

  const handleSubmitCompToReview = async () => {
    const compName = state.sandboxMeta.name.trim();
    if (compName.length < 2) {
      onToast('请先在顶部填写至少 2 个字的阵容名称');
      return;
    }
    if (state.sandboxBoard.length < 3) {
      onToast('投稿阵容至少需要放置 3 个弈子');
      return;
    }
    setSubmitting(true);
    try {
      const workshopCode = encodeWorkshopCode(
        {
          name: compName,
          playstyle: state.sandboxMeta.playstyle,
          notes: state.sandboxMeta.notes,
          jccCode: state.sandboxMeta.jccCode,
          level: state.sandboxLevel,
          emblems: state.sandboxEmblems,
          units: state.sandboxBoard,
        },
        unitsByName
      );
      const res = await call<{ id: string }>('', {
        action: 'submitComp',
        name: compName,
        author: submitAuthor.trim() || '热心铲友',
        playstyle: state.sandboxMeta.playstyle.trim(),
        notes: state.sandboxMeta.notes.trim(),
        jccCode: state.sandboxMeta.jccCode.trim(),
        workshopCode,
        level: state.sandboxLevel,
        platform: platform(),
        units: state.sandboxBoard,
      });
      const updated = saveMySubmissionId(res.id);
      setMySubmissionIds(updated);
      setSubmitOpen(false);
      setSubmissionsOpen(true);
      void refreshMySubmissions(updated);
      onToast('已投稿给版主审核，可在「我的投稿」查看进度！');
    } catch (e) {
      onToast((e as Error).message || '投稿失败，请稍后重试');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePublishToAdmin = () => {
    if (!onPublishToAdmin) return;
    if (!state.sandboxBoard.length) {
      onToast('请先在棋盘上摆好弈子');
      return;
    }
    const mc = workshopToMetaComp(
      {
        id: 'workshop_publish',
        name: state.sandboxMeta.name || '新阵容',
        playstyle: state.sandboxMeta.playstyle,
        notes: state.sandboxMeta.notes,
        jccCode: state.sandboxMeta.jccCode,
        units: state.sandboxBoard,
      },
      unitsByName
    );
    onPublishToAdmin(mc);
  };

  const totalSandboxEmblems = Object.values(state.sandboxEmblems).reduce(
    (s, n) => s + n,
    0
  );

  return {
    activeEnsembleUnits,
    boardAnalysis,
    codeIsStale,
    data,
    emblemOpen,
    ensembleOpen,
    ensembleSet,
    equipsById,
    handleAddEquip,
    handleAutoLayout,
    handleClearBoard,
    handleCopyJccCode,
    handleCopyWorkshopCode,
    handleDeleteSavedComp,
    handleDuplicateSavedComp,
    handleImportCodeSubmit,
    handleLoadSavedComp,
    handleMoveUnit,
    handleOpenShareCard,
    handlePublishToAdmin,
    handleRemoveEquipAt,
    handleRemoveUnit,
    handleSaveComp,
    handleSetRole,
    handleSetStar,
    handleSubmitCompToReview,
    handleToggleBoardUnit,
    importOpen,
    importText,
    isAdminAuthed,
    loadingSubmissions,
    metaData,
    mySubmissionIds,
    mySubmissions,
    onInspectTrait,
    onInspectUnit,
    onSelectEnsemble,
    onSendToSmeech,
    refreshMySubmissions,
    selectedEntry,
    selectedNames,
    selectedUnitName,
    setEmblemOpen,
    setEnsembleOpen,
    setImportOpen,
    setImportText,
    setSelectedUnitName,
    setShareComp,
    setState,
    setSubmissionsOpen,
    setSubmitAuthor,
    setSubmitOpen,
    setTrackerOpen,
    shareComp,
    state,
    submissionsOpen,
    submitAuthor,
    submitOpen,
    submitting,
    totalSandboxEmblems,
    trackerOpen,
    unitsByName,
    unlockedNames,
    updateMeta,
  };
}

export type SandboxModel = ReturnType<typeof useSandbox>;
