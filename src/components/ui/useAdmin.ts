import React, { useEffect, useMemo } from 'react';
import {
  COMP_TIERS,
  cacheAnalyticsStats,
  cacheDatajCompList,
  deleteCuratedComp,
  fetchAnalyticsStats,
  fetchDatajCompDetail,
  fetchDatajCompList,
  fetchGithubReleaseStatsClientFallback,
  getCompOverrideKey,
  pruneStaleTierOverrides,
  replaceCompTierOverrides,
  resolveDatajUnitsToS19,
  saveCompHiddenState,
  saveCompTierOverride,
  saveCuratedComp,
  type DatajCompDetail,
  type DatajCompSummary
} from '../../engine/curatedSync';
import type {
  CompTier,
  MetaComp,
  MetaCompUnit
} from '../../types/s19';
import { reconcileCompBoard } from '../../engine/boardPositioner';
import { call } from '../../engine/operations';
import { assignAutoPosForNewUnit, type WorkshopRoleTag } from '../../engine/workshopStorage';
import { CuratedAdminModalProps } from './AdminTypes';
import { useAdminState } from './useAdminState';

export function useAdmin(props: CuratedAdminModalProps) {
  const stateModel = useAdminState(props);
  const {
    activeEditUnitName, authed, author, avgRank, curatedComps, data, datajComps, datajDetailCache,
    datajLoading, datajSearch, editingId, editingRevision, expandedDatajId, handleLogout,
    hiddenOfficialComps, imageId, imageUrl, jccCode, mode, name, notes, officialComps,
    onTierOverridesUpdated, onToast, onUpdated, open, pinned, playstyle, resetForm, selectedUnits,
    setActiveEditUnitName, setAuthor, setAvgRank, setBoardEditorOpen, setDatajComps,
    setDatajDetailCache, setDatajError, setDatajLoading, setDeletingId, setEditingId,
    setEditingRevision, setExpandedDatajId, setImportingDatajId, setJccCode, setLoadingDetailId,
    setMode, setName, setNotes, setPinned, setPlaystyle, setPruningTiers, setQuickPublishingId,
    setSaving, setSavingTierKey, setSelectedUnits, setSourceRef, setStatsData, setStatsError,
    setStatsLoading, setTier, setTop1Rate, setTop4Rate, setUnitPickerOpen, sourceRef, statsLoading,
    tier, tierOverrides, tierSearch, token, top1Rate, top4Rate,
  } = stateModel;
  const toggleUnitSelection = (unitName: string) => {
    setSelectedUnits((prev) => {
      const exists = prev.some((u) => u.name === unitName);
      if (exists) {
        if (activeEditUnitName === unitName) setActiveEditUnitName(null);
        return prev.filter((u) => u.name !== unitName);
      }
      if (prev.length >= 12) {
        onToast('最多选择 12 个弈子');
        return prev;
      }
      const unitObj = stateModel.unitsByNameRecord[unitName];
      const autoPos = unitObj
        ? assignAutoPosForNewUnit(
            prev.map((u) => ({
              name: u.name,
              star: u.star || (u.isThreeStar ? 3 : 2),
              pos: u.pos,
              equipIds: u.equipIds,
              roleTag: u.isCarry ? 'mainCarry' : undefined,
            })),
            unitObj,
            stateModel.unitsByNameRecord,
            stateModel.equipsById
          )
        : undefined;
      return [...prev, { name: unitName, ...(autoPos != null ? { pos: autoPos } : {}) }];
    });
  };

  const toggleUnitFlag = (unitName: string, field: 'isCarry' | 'isThreeStar') => {
    setSelectedUnits((prev) =>
      prev.map((u) => {
        if (u.name !== unitName) return u;
        const nextVal = !u[field];
        const copy: MetaCompUnit = { ...u };
        if (nextVal) copy[field] = true;
        else delete copy[field];
        return copy;
      })
    );
  };

  const removeUnitEquipAt = (unitName: string, index: number) => {
    setSelectedUnits((prev) =>
      prev.map((u) => {
        if (u.name !== unitName) return u;
        const cur = [...(u.equipIds || [])];
        if (index < 0 || index >= cur.length) return u;
        cur.splice(index, 1);
        const { equipIds: _e, ...rest } = u;
        return cur.length ? { ...rest, equipIds: cur } : rest;
      })
    );
  };

  const toggleUnitEquip = (unitName: string, equipId: number) => {
    setSelectedUnits((prev) =>
      prev.map((u) => {
        if (u.name !== unitName) return u;
        const cur = u.equipIds || [];
        if (cur.length >= 3) {
          if (cur.includes(equipId)) {
            const idx = cur.lastIndexOf(equipId);
            const next = [...cur];
            next.splice(idx, 1);
            const { equipIds: _e, ...rest } = u;
            return next.length ? { ...rest, equipIds: next } : rest;
          }
          onToast('单个弈子最多配 3 件装备');
          return u;
        }
        return { ...u, equipIds: [...cur, equipId] };
      })
    );
  };

  const assignUnitPos = (unitName: string, pos: number) => {
    setSelectedUnits((prev) => {
      const mover = prev.find((u) => u.name === unitName);
      if (!mover || mover.pos === pos) return prev;
      const oldPos = mover.pos;
      const occupant = prev.find((u) => u.pos === pos && u.name !== unitName);
      return prev.map((u) => {
        if (u.name === unitName) return { ...u, pos };
        if (occupant && u.name === occupant.name) {
          if (oldPos != null) return { ...u, pos: oldPos };
          const { pos: _p, ...rest } = u;
          return rest;
        }
        return u;
      });
    });
  };

  const setUnitStar = (unitName: string, star: number) => {
    setSelectedUnits((prev) =>
      prev.map((u) => {
        if (u.name !== unitName) return u;
        const copy: MetaCompUnit = { ...u, star };
        if (star >= 3) copy.isThreeStar = true;
        else delete copy.isThreeStar;
        return copy;
      })
    );
  };

  const setUnitRoleTag = (unitName: string, roleTag?: WorkshopRoleTag) => {
    setSelectedUnits((prev) =>
      prev.map((u) => {
        if (u.name !== unitName) return u;
        const copy: MetaCompUnit = { ...u };
        if (roleTag === 'mainCarry' || roleTag === 'subCarry') copy.isCarry = true;
        else delete copy.isCarry;
        return copy;
      })
    );
  };

  const autoLayoutSelectedUnits = () => {
    if (!selectedUnits.length) return;
    const temp: MetaComp = {
      id: 'admin_auto',
      name: 'admin_auto',
      source: 'curated',
      tier: 'S',
      tierRank: 1,
      avgRank: null,
      top4Rate: null,
      top1Rate: null,
      playRate: null,
      playstyle: '',
      difficulty: '',
      hasSmeech: false,
      unlockUnits: [],
      units: selectedUnits.map(({ pos: _p, ...rest }) => rest),
    };
    const reconciled = reconcileCompBoard(temp, stateModel.unitsByNameRecord, stateModel.equipsById);
    const posMap = new Map(reconciled.units.map((u) => [u.name, u.pos]));
    setSelectedUnits((prev) => prev.map((u) => ({ ...u, pos: posMap.get(u.name) })));
    onToast('已智能排布 4×7 站位');
  };

  const handleSubmit = async (e?: React.FormEvent, draft=false) => {
    e?.preventDefault();
    if (!name.trim()) {
      onToast('请填写阵容名称');
      return;
    }
    if (!imageUrl && !jccCode.trim() && !notes.trim() && selectedUnits.length === 0) {
      onToast('请至少上传一图流、填写阵容码、选择弈子或填写说明');
      return;
    }
    setSaving(true);
    const res = await saveCuratedComp(token, {
      ...stateModel.options, status:draft?'draft':'live',
      ...(editingId ? { id: editingId, revision: editingRevision } : {}),
      name: name.trim(),
      tier,
      playstyle: playstyle.trim() || '版主推荐',
      jccCode: jccCode.trim(),
      notes: notes.trim(),
      author: author.trim() || '版主推荐',
      imageId: imageId || undefined,
      imageUrl: imageUrl || undefined,
      pinned,
      ...(avgRank != null ? { avgRank } : {}),
      ...(top4Rate != null ? { top4Rate } : {}),
      ...(top1Rate != null ? { top1Rate } : {}),
      ...(sourceRef ? { sourceRef } : {}),
      units: selectedUnits,
    });
    setSaving(false);

    if (!res.ok) {
      if (res.error.includes('口令')) handleLogout();
      onToast(res.error);
      return;
    }

    if (!draft && stateModel.adoptingSubmission) {
      try {
        await call(token, {
          action: 'submission',
          id: stateModel.adoptingSubmission.id,
          revision: stateModel.adoptingSubmission.revision,
          value: {
            status: '已采纳',
            reply: `已定级 ${tier} 级并上架至上分阵容，感谢投稿！`,
          },
        });
      } catch {
        /* ignore submission status sync error */
      }
    }

    onUpdated(res.store);
    onToast(draft?'草稿已保存':Date.parse(stateModel.options.publishAt||'')>Date.now()?'已安排发布':'已发布');
    resetForm();
    setMode('list');
  };

  const handleDelete = async (id: string, compName: string) => {
    if (!window.confirm(`将「${compName}」移入回收站？`)) {
      return;
    }
    setDeletingId(id);
    const res = await deleteCuratedComp(token, id, curatedComps.find(c => c.id === id)?.revision);
    setDeletingId(null);
    if (!res.ok) {
      if (res.error.includes('口令')) handleLogout();
      onToast(res.error);
      return;
    }
    onUpdated(res.store);
    if (editingId === id) resetForm();
    onToast('已删除');
  };

  const allRawOfficialComps = useMemo(
    () => props.rawComps ?? [...officialComps, ...hiddenOfficialComps],
    [officialComps, hiddenOfficialComps,props.rawComps]
  );

  const overriddenCount = useMemo(
    () => officialComps.filter((c) => c.tierOverridden).length,
    [officialComps]
  );

  const staleOverrideCount = useMemo(() => {
    const clean = pruneStaleTierOverrides(allRawOfficialComps, tierOverrides);
    return Math.max(0, Object.keys(tierOverrides).length - Object.keys(clean).length);
  }, [allRawOfficialComps, tierOverrides]);

  const filteredOfficialComps = useMemo(() => {
    const q = tierSearch.trim().toLowerCase();
    if (!q) return officialComps;
    return officialComps.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.tier.toLowerCase().includes(q) ||
        c.units.some((u) => u.name.toLowerCase().includes(q))
    );
  }, [officialComps, tierSearch]);

  const filteredHiddenComps = useMemo(() => {
    const q = tierSearch.trim().toLowerCase();
    if (!q) return hiddenOfficialComps;
    return hiddenOfficialComps.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.units.some((u) => u.name.toLowerCase().includes(q))
    );
  }, [hiddenOfficialComps, tierSearch]);

  const filteredDatajComps = useMemo(() => {
    const q = datajSearch.trim().toLowerCase();
    if (!q) return datajComps;
    return datajComps.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.tier.toLowerCase().includes(q) ||
        c.heroes.some((h) => h.name.toLowerCase().includes(q))
    );
  }, [datajComps, datajSearch]);

  const loadDatajList = async (force = false) => {
    if (!token) return;
    if (!force && datajComps.length > 0) return;
    setDatajLoading(true);
    setDatajError('');
    const res = await fetchDatajCompList(token, force);
    setDatajLoading(false);
    if (!res.ok) {
      if (res.error.includes('口令')) handleLogout();
      setDatajError(res.error);
      return;
    }
    setDatajComps(res.comps);
    cacheDatajCompList(res.comps);
    if (force) {
      setDatajDetailCache({});
    }
  };

  useEffect(() => {
    if (open && authed && mode === 'dataj' && datajComps.length === 0 && !datajLoading) {
      void loadDatajList(false);
    }
  }, [open, authed, mode]);

  const loadStats = async (force = false) => {
    if (!token) return;
    setStatsLoading(true);
    setStatsError('');
    const res = await fetchAnalyticsStats(token, force);
    setStatsLoading(false);
    if (!res.ok) {
      if (res.error.includes('口令')) handleLogout();
      setStatsError(res.error);
      return;
    }
    setStatsData(res.stats);
    // Always refresh GitHub Release counts asynchronously from the admin browser when server hit stale/rate-limited cache
    if (!res.stats.releases || res.stats.releases.stale || force) {
      void fetchGithubReleaseStatsClientFallback().then((ghReleases) => {
        if (!ghReleases) return;
        setStatsData((prev) => {
          if (!prev) return prev;
          const merged = { ...prev, releases: { ...ghReleases, stale: false } };
          cacheAnalyticsStats(merged);
          return merged;
        });
      });
    }
  };

  useEffect(() => {
    if (open && authed && mode === 'stats' && !statsLoading) {
      void loadStats(false);
    }
  }, [open, authed, mode]);

  const ensureDatajDetail = async (compId: string): Promise<DatajCompDetail | null> => {
    if (datajDetailCache[compId]) return datajDetailCache[compId];
    if (!token) return null;
    const res = await fetchDatajCompDetail(token, compId, false);
    if (!res.ok) {
      if (res.error.includes('口令')) handleLogout();
      onToast(res.error);
      return null;
    }
    setDatajDetailCache((prev) => ({ ...prev, [compId]: res.comp }));
    return res.comp;
  };

  const handleToggleExpandDataj = async (compId: string) => {
    if (expandedDatajId === compId) {
      setExpandedDatajId(null);
      return;
    }
    setExpandedDatajId(compId);
    if (!datajDetailCache[compId]) {
      setLoadingDetailId(compId);
      await ensureDatajDetail(compId);
      setLoadingDetailId(null);
    }
  };

  const handleQuickPublishDataj = async (
    summary: DatajCompSummary,
    chosenTier: CompTier
  ) => {
    if (!token) return;
    setQuickPublishingId(summary.compId);
    const detail = await ensureDatajDetail(summary.compId);
    if (!detail) {
      setQuickPublishingId(null);
      return;
    }
    const resolvedUnits = resolveDatajUnitsToS19(detail.units, data);
    const existing = curatedComps.find((c) => c.sourceRef === `dataj:${detail.compId}`);
    const res = await saveCuratedComp(token, {
      quickImport:true,
      ...(existing ? { id: existing.id, revision: existing.revision } : {}),
      name: detail.name || summary.name,
      tier: chosenTier,
      playstyle: 'DataJ 精选',
      jccCode: detail.jccCode || '',
      notes: detail.notes || '',
      author: 'DataJ 精选',
      pinned: false,
      avgRank: detail.avgRank ?? summary.avgRank ?? undefined,
      top4Rate: detail.top4Rate ?? summary.top4Rate ?? undefined,
      top1Rate: detail.top1Rate ?? summary.top1Rate ?? undefined,
      sourceRef: `dataj:${detail.compId}`,
      units: resolvedUnits,
    });
    setQuickPublishingId(null);
    if (!res.ok) {
      if (res.error.includes('口令')) handleLogout();
      onToast(res.error);
      return;
    }
    onUpdated(res.store);
    const posCount = resolvedUnits.filter((u) => u.pos != null).length;
    onToast(
      `已将「${detail.name || summary.name}」定级 ${chosenTier} 并入库（含 ${posCount} 个精确站位），全端生效`
    );
  };

  const handleImportDatajComp = async (summary: DatajCompSummary) => {
    if (!token) return;
    setImportingDatajId(summary.compId);
    const detail = await ensureDatajDetail(summary.compId);
    setImportingDatajId(null);
    if (!detail) return;
    const resolvedUnits = resolveDatajUnitsToS19(detail.units, data);
    const existing = curatedComps.find((c) => c.sourceRef === `dataj:${detail.compId}`);
    resetForm();
    if (existing) {
      setEditingId(existing.id);
      setEditingRevision(existing.revision);
    }
    setName(detail.name || summary.name);
    setTier((COMP_TIERS.includes(detail.tier) ? detail.tier : 'A') as CompTier);
    setPlaystyle('DataJ 精选');
    setJccCode(detail.jccCode || '');
    setNotes(detail.notes || '');
    setAuthor('DataJ 精选');
    // Default unpinned so imported comps sort seamlessly by S+/S/A/B/C/D tier alongside official comps
    setPinned(false);
    setAvgRank(detail.avgRank ?? summary.avgRank ?? null);
    setTop4Rate(detail.top4Rate ?? summary.top4Rate ?? null);
    setTop1Rate(detail.top1Rate ?? summary.top1Rate ?? null);
    setSourceRef(`dataj:${detail.compId}`);
    setSelectedUnits(resolvedUnits);
    setUnitPickerOpen(false);
    setBoardEditorOpen(true);
    setMode('form');
    const posCount = resolvedUnits.filter((u) => u.pos != null).length;
    onToast(
      `已导入「${detail.name}」（${resolvedUnits.length} 弈子 · ${posCount} 站位已精确还原），请核对评级与站位后发布`
    );
  };

  const handleSetOfficialTier = async (comp: MetaComp, nextTier: CompTier | null) => {
    const key = getCompOverrideKey(comp);
    setSavingTierKey(key);
    const res = await saveCompTierOverride(token, comp, nextTier, tierOverrides);
    setSavingTierKey(null);
    if (!res.ok) {
      if (res.error.includes('口令')) handleLogout();
      onToast(res.error);
      return;
    }
    onTierOverridesUpdated?.(res.tierOverrides);
    onToast(nextTier ? `已将「${comp.name}」定级为 ${nextTier}，全端生效` : `已恢复「${comp.name}」默认评级`);
  };

  const handleToggleHideOfficial = async (comp: MetaComp, hidden: boolean) => {
    const key = getCompOverrideKey(comp);
    setSavingTierKey(key);
    const res = await saveCompHiddenState(token, comp, hidden, tierOverrides);
    setSavingTierKey(null);
    if (!res.ok) {
      if (res.error.includes('口令')) handleLogout();
      onToast(res.error);
      return;
    }
    onTierOverridesUpdated?.(res.tierOverrides);
    onToast(
      hidden
        ? `已下架「${comp.name}」（弈子不变不再抓取回来）`
        : `已恢复显示「${comp.name}」`
    );
  };

  const handlePruneStaleOverrides = async () => {
    setPruningTiers(true);
    const clean = pruneStaleTierOverrides(allRawOfficialComps, tierOverrides);
    const res = await replaceCompTierOverrides(token, clean, tierOverrides);
    setPruningTiers(false);
    if (!res.ok) {
      if (res.error.includes('口令')) handleLogout();
      onToast(res.error);
      return;
    }
    onTierOverridesUpdated?.(res.tierOverrides);
    onToast('已清理失效记录');
  };

  const handleResetAllOverrides = async () => {
    if (!window.confirm('确定清空所有官方阵容的自定义定级与下架记录，全部恢复数据源默认吗？')) return;
    setPruningTiers(true);
    const res = await replaceCompTierOverrides(token, {}, tierOverrides);
    setPruningTiers(false);
    if (!res.ok) {
      if (res.error.includes('口令')) handleLogout();
      onToast(res.error);
      return;
    }
    onTierOverridesUpdated?.(res.tierOverrides);
    onToast('已全部恢复数据源默认');
  };

  return {
    ...stateModel,rawComps:props.rawComps,metaUpdatedAt:props.metaUpdatedAt,audit:props.audit,refreshFeed:props.refreshFeed,
    assignUnitPos, autoLayoutSelectedUnits, filteredDatajComps, filteredHiddenComps, filteredOfficialComps, handleDelete,
    handleImportDatajComp, handlePruneStaleOverrides, handleQuickPublishDataj, handleResetAllOverrides,
    handleSetOfficialTier, handleSubmit, handleToggleExpandDataj, handleToggleHideOfficial,
    loadDatajList, loadStats, overriddenCount, removeUnitEquipAt, setUnitRoleTag, setUnitStar,
    staleOverrideCount, toggleUnitEquip, toggleUnitFlag, toggleUnitSelection,
  };
}

export type AdminModel = ReturnType<typeof useAdmin>;
