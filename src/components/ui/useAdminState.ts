import {call,type CompSubmission,type Mode} from '../../engine/operations';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  COMP_TIERS,
  compressImageToDataUrl,
  getCachedAnalyticsStats,
  getCachedDatajCompList,
  getSavedAdminToken,
  parseCuratedImageWithAI,
  saveAdminToken,
  uploadCuratedImage,
  verifyAdminPasscode,
  type AnalyticsStatsPayload,
  type DatajCompDetail,
  type DatajCompSummary
} from '../../engine/curatedSync';
import type {
  CompTier,
  CuratedCompRecord,
  MetaCompUnit,
  S19Trait,
  S19Unit
} from '../../types/s19';
import {
  decodeWorkshopCode,
  sandboxEntriesToMetaUnits,
} from '../../engine/workshopStorage';
import { matchesUnitSearch } from './Common';
import { CuratedAdminModalProps } from './AdminTypes';

export function useAdminState({
  open,
  metaData,
  initialDraft,
  onConsumeDraft,
  onClose,
  data,
  curatedComps,
  officialComps = [],
  hiddenOfficialComps = [],
  tierOverrides = {},
  onUpdated,
  onTierOverridesUpdated,
  onAdminStateChange,
  onToast,
}: CuratedAdminModalProps) {
  const [token, setToken] = useState<string>(() => getSavedAdminToken());
  const [passcodeInput, setPasscodeInput] = useState('');
  const [authed, setAuthed] = useState<boolean>(() => Boolean(getSavedAdminToken()));
  const [verifying, setVerifying] = useState(false);
  const [authError, setAuthError] = useState('');

  const [mode, setMode] = useState<Mode>('stats');
  const [options,setOptions]=useState<Pick<CuratedCompRecord,'publishAt'|'pinUntil'|'locked'|'tags'>>({});
  const [editingRevision, setEditingRevision] = useState<string>();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [adoptingSubmission, setAdoptingSubmission] = useState<{ id: string; revision: string } | null>(null);
  const [tierSearch, setTierSearch] = useState('');
  const [savingTierKey, setSavingTierKey] = useState<string | null>(null);
  const [pruningTiers, setPruningTiers] = useState(false);

  // Analytics dashboard state (hydrated immediately from local cache for 0ms open)
  const [statsData, setStatsData] = useState<AnalyticsStatsPayload | null>(() =>
    getCachedAnalyticsStats()
  );
  const [statsLoading, setStatsLoading] = useState(false);
  const [statsError, setStatsError] = useState('');
  const [platformScope, setPlatformScope] = useState<'today' | 'total'>('today');
  const [selectedTrendDay, setSelectedTrendDay] = useState<string | null>(null);

  // DataJ importer state (hydrated immediately from local cache for 0ms open)
  const [datajComps, setDatajComps] = useState<DatajCompSummary[]>(() =>
    getCachedDatajCompList()
  );
  const [datajLoading, setDatajLoading] = useState(false);
  const [datajError, setDatajError] = useState('');
  const [datajSearch, setDatajSearch] = useState('');
  const [importingDatajId, setImportingDatajId] = useState<string | null>(null);
  const [expandedDatajId, setExpandedDatajId] = useState<string | null>(null);
  const [datajDetailCache, setDatajDetailCache] = useState<Record<string, DatajCompDetail>>({});
  const [loadingDetailId, setLoadingDetailId] = useState<string | null>(null);
  const [quickPublishingId, setQuickPublishingId] = useState<string | null>(null);

  // Form fields
  const [name, setName] = useState('');
  const [tier, setTier] = useState<CompTier>('S');
  const [playstyle, setPlaystyle] = useState('');
  const [jccCode, setJccCode] = useState('');
  const [notes, setNotes] = useState('');
  const [author, setAuthor] = useState('版主推荐');
  const [pinned, setPinned] = useState(true);
  const [avgRank, setAvgRank] = useState<number | null>(null);
  const [top4Rate, setTop4Rate] = useState<number | null>(null);
  const [top1Rate, setTop1Rate] = useState<number | null>(null);
  const [sourceRef, setSourceRef] = useState('');
  const [imageId, setImageId] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [autoAiParse, setAutoAiParse] = useState(true);
  const [aiParsing, setAiParsing] = useState(false);
  const [selectedUnits, setSelectedUnits] = useState<MetaCompUnit[]>([]);
  const [unitPickerOpen, setUnitPickerOpen] = useState(true);
  const [unitCostFilter, setUnitCostFilter] = useState<number>(0);
  const [unitSearch, setUnitSearch] = useState('');
  const [activeEditUnitName, setActiveEditUnitName] = useState<string | null>(null);
  const [equipSearch, setEquipSearch] = useState('');
  const [boardEditorOpen, setBoardEditorOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const unitPickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const saved = getSavedAdminToken();
    if (saved) {
      setToken(saved);
      setAuthed(true);
    }
  }, [open]);

  useEffect(() => {
    if (!open || !authed || !initialDraft) return;
    setEditingId(null);
    setEditingRevision(undefined);
    setOptions({});
    setName(initialDraft.name || '');
    setTier((COMP_TIERS.includes(initialDraft.tier as CompTier) ? initialDraft.tier : 'S') as CompTier);
    setPlaystyle(initialDraft.playstyle || '');
    setJccCode(initialDraft.jccCode || '');
    setNotes(initialDraft.notes || '');
    setAuthor('版主推荐');
    setPinned(true);
    setAvgRank(null);
    setTop4Rate(null);
    setTop1Rate(null);
    setSourceRef('');
    setImageId('');
    setImageUrl('');
    setSelectedUnits(initialDraft.units || []);
    setUnitPickerOpen(true);
    setActiveEditUnitName(null);
    setBoardEditorOpen(true);
    setMode('form');
    onConsumeDraft?.();
  }, [open, authed, initialDraft, onConsumeDraft]);

  const importWorkshopCode = (rawText: string): boolean => {
    const res = decodeWorkshopCode(rawText, data);
    if (!res.ok) {
      onToast(res.error);
      return false;
    }
    const v = res.value;
    setName(v.name);
    if (v.playstyle) setPlaystyle(v.playstyle);
    if (v.notes) setNotes(v.notes);
    if (v.jccCode) setJccCode(v.jccCode);
    setSelectedUnits(sandboxEntriesToMetaUnits(v.units));
    setUnitPickerOpen(true);
    setBoardEditorOpen(true);
    setActiveEditUnitName(null);
    onToast(`已从铲研所口令导入「${v.name}」（${v.units.length} 弈子）`);
    return true;
  };

  const unitsByName = useMemo(() => {
    const m = new Map(data.units.map((u) => [u.name, u]));
    return m;
  }, [data.units]);

  const unitsByNameRecord = useMemo(() => {
    const rec: Record<string, S19Unit> = {};
    for (const u of data.units) rec[u.name] = u;
    return rec;
  }, [data.units]);

  const traitsByName = useMemo(() => {
    const m = new Map<string, S19Trait>();
    for (const t of data.traits) m.set(t.name, t);
    return m;
  }, [data.traits]);

  const equipsById = useMemo(() => {
    const m = new Map((data.equips || []).map((e) => [e.id, e]));
    return m;
  }, [data.equips]);

  const availableCosts = useMemo(
    () => [0, ...Array.from(new Set(data.units.map((u) => u.cost))).sort((a, b) => a - b)],
    [data.units]
  );

  const filteredUnits = useMemo(() => {
    const q = unitSearch.trim().toLowerCase();
    const list = data.units.filter((u) => {
      if (unitCostFilter > 0 && u.cost !== unitCostFilter) return false;
      if (!q) return true;
      return matchesUnitSearch(u, q);
    });
    return [...list].sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name, 'zh-CN'));
  }, [data.units, unitSearch, unitCostFilter]);

  const filteredEquips = useMemo(() => {
    const q = equipSearch.trim().toLowerCase();
    const pool = (data.equips || []).filter(
      (e) => e.category !== 'part' && e.category !== 'consumable'
    );
    if (!q) {
      return pool.filter((e) => e.category === 'common').slice(0, 36);
    }
    return pool
      .filter((e) => {
        if (e.name.toLowerCase().includes(q)) return true;
        if ((e.nickname || '').toLowerCase().includes(q)) return true;
        return (e.aliases || []).some((a) => a.toLowerCase().includes(q));
      })
      .slice(0, 36);
  }, [data.equips, equipSearch]);

  const activeEditUnit = useMemo(
    () => selectedUnits.find((u) => u.name === activeEditUnitName) || null,
    [selectedUnits, activeEditUnitName]
  );

  const resetForm = () => {
    setOptions({});
    setEditingId(null);
    setEditingRevision(undefined);
    setAdoptingSubmission(null);
    setName('');
    setTier('S');
    setPlaystyle('');
    setJccCode('');
    setNotes('');
    setAuthor('版主推荐');
    setPinned(true);
    setAvgRank(null);
    setTop4Rate(null);
    setTop1Rate(null);
    setSourceRef('');
    setImageId('');
    setImageUrl('');
    setSelectedUnits([]);
    setUnitPickerOpen(true);
    setUnitCostFilter(0);
    setUnitSearch('');
    setActiveEditUnitName(null);
    setEquipSearch('');
    setBoardEditorOpen(false);
  };

  const loadSubmissionForAdopt = (sub: CompSubmission) => {
    setOptions({});
    setEditingId(null);
    setEditingRevision(undefined);
    setAdoptingSubmission({ id: sub.id, revision: sub.revision });
    setName(sub.name || '');
    setTier('A');
    setPlaystyle(sub.playstyle || '玩家投稿');
    setJccCode(sub.jccCode || '');
    setNotes(sub.notes || '');
    setAuthor(
      sub.author && sub.author !== '热心铲友' ? `玩家投稿 · ${sub.author}` : '玩家投稿'
    );
    setPinned(true);
    setAvgRank(null);
    setTop4Rate(null);
    setTop1Rate(null);
    setSourceRef(`submission:${sub.id}`);
    setImageId('');
    setImageUrl('');
    setSelectedUnits(sandboxEntriesToMetaUnits(sub.units || []));
    setUnitPickerOpen(true);
    setActiveEditUnitName(null);
    setBoardEditorOpen(true);
    setMode('form');
    onToast('已载入玩家投稿，选好评级后点发布即刻上架');
  };

  const loadForEdit = (rec: CuratedCompRecord) => {
    setAdoptingSubmission(null);
    setOptions({publishAt:rec.publishAt,pinUntil:rec.pinUntil,locked:rec.locked,tags:rec.tags});
    setEditingId(rec.id||null);
    setEditingRevision(rec.revision);
    setName(rec.name);
    setTier((COMP_TIERS.includes(rec.tier) ? rec.tier : 'S') as CompTier);
    setPlaystyle(rec.playstyle || '');
    setJccCode(rec.jccCode || '');
    setNotes(rec.notes || '');
    setAuthor(rec.author || '版主推荐');
    setPinned(rec.pinned !== false);
    setAvgRank(rec.avgRank ?? null);
    setTop4Rate(rec.top4Rate ?? null);
    setTop1Rate(rec.top1Rate ?? null);
    setSourceRef(rec.sourceRef || '');
    setImageId(rec.imageId || '');
    setImageUrl(rec.imageUrl || '');
    setSelectedUnits(rec.units || []);
    setUnitPickerOpen(true);
    setActiveEditUnitName(null);
    setBoardEditorOpen((rec.units || []).some((u) => u.pos != null));
    setMode('form');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = passcodeInput.trim();
    if (!trimmed) {
      setAuthError('请输入版主管理口令');
      return;
    }
    setVerifying(true);
    setAuthError('');
    const res = await verifyAdminPasscode(trimmed);
    setVerifying(false);
    if (!res.ok) {
      setAuthError(res.error || '管理口令错误');
      return;
    }
    saveAdminToken(res.token!);
    setToken(res.token!);
    setAuthed(true);
    setPasscodeInput('');
    onAdminStateChange?.(true);
    onToast('版主身份已验证');
  };

  const handleLogout = () => {
    if(token) void call(token,{action:'revoke'}).catch(()=>{});
    setMode('stats');
    saveAdminToken('');
    setToken('');
    setAuthed(false);
    resetForm();
    onAdminStateChange?.(false);
    onToast('已退出版主管理');
  };

  const runAiParse = async (target: { imageId?: string; dataUrl?: string }) => {
    if (!token) return;
    setAiParsing(true);
    try {
      const res = await parseCuratedImageWithAI(token, target, data);
      if (!res.ok) {
        if (res.error.includes('口令')) handleLogout();
        onToast(res.error);
        return;
      }
      const d = res.draft;
      if (d.name) setName(d.name);
      setTier(d.tier);
      if (d.playstyle) setPlaystyle(d.playstyle);
      if (d.author) setAuthor(d.author);
      if (d.jccCode && !jccCode.trim()) setJccCode(d.jccCode);
      if (d.notes) setNotes(d.notes);
      if (d.units.length > 0) {
        setSelectedUnits(d.units);
        setUnitPickerOpen(false);
      }
      const eqCount = d.units.reduce((acc, u) => acc + (u.equipIds?.length || 0), 0);
      const posCount = d.units.filter((u) => u.pos != null).length;
      const details = [
        d.units.length > 0 ? `${d.units.length} 弈子` : '',
        eqCount > 0 ? `${eqCount} 件装备` : '',
        posCount > 0 ? `${posCount} 站位` : '',
      ]
        .filter(Boolean)
        .join(' · ');
      onToast(details ? `AI 识别完成（${details}），核对后即可发布` : 'AI 已识别填充表单，请核对');
    } finally {
      setAiParsing(false);
    }
  };

  const handleImageBlob = async (blob: Blob) => {
    if (!token) return;
    setUploadingImage(true);
    try {
      const dataUrl = await compressImageToDataUrl(blob);
      const res = await uploadCuratedImage(token, dataUrl);
      if (!res.ok) {
        if (res.error.includes('口令')) {
          handleLogout();
        }
        onToast(res.error);
        return;
      }
      setImageId(res.imageId);
      setImageUrl(res.imageUrl);
      if (autoAiParse) {
        onToast('一图流已上传，正在 AI 自动识别...');
        void runAiParse({ imageId: res.imageId });
      } else {
        onToast('一图流已上传');
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : '图片处理失败');
    } finally {
      setUploadingImage(false);
    }
  };

  // Support Ctrl+V / Cmd+V screenshot paste while modal is open in form mode
  useEffect(() => {
    if (!open || !authed || mode !== 'form') return;
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            void handleImageBlob(blob);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [open, authed, mode, token]);

  return {
    options,setOptions,activeEditUnit, activeEditUnitName, adoptingSubmission, aiParsing, authError, authed, author, autoAiParse,
    availableCosts, avgRank, boardEditorOpen, curatedComps, data, datajComps, datajDetailCache,
    datajError, datajLoading, datajSearch, deletingId, editingId, editingRevision, equipSearch,
    equipsById, expandedDatajId, fileInputRef, filteredEquips, filteredUnits, handleImageBlob,
    handleLogin, handleLogout, hiddenOfficialComps, imageId, imageUrl, importWorkshopCode,
    importingDatajId, jccCode, loadForEdit, loadSubmissionForAdopt, loadingDetailId, metaData, mode, name, notes,
    officialComps, onClose, onTierOverridesUpdated, onToast, onUpdated, open, passcodeInput,
    pinned, platformScope, playstyle, pruningTiers, quickPublishingId, resetForm, runAiParse,
    saving, savingTierKey, selectedTrendDay, selectedUnits, setActiveEditUnitName, setAdoptingSubmission, setAuthor,
    setAutoAiParse, setAvgRank, setBoardEditorOpen, setDatajComps, setDatajDetailCache,
    setDatajError, setDatajLoading, setDatajSearch, setDeletingId, setEditingId,
    setEditingRevision, setEquipSearch, setExpandedDatajId, setImageId, setImageUrl,
    setImportingDatajId, setJccCode, setLoadingDetailId, setMode, setName, setNotes,
    setPasscodeInput, setPinned, setPlatformScope, setPlaystyle, setPruningTiers,
    setQuickPublishingId, setSaving, setSavingTierKey, setSelectedTrendDay, setSelectedUnits,
    setSourceRef, setStatsData, setStatsError, setStatsLoading, setTier, setTierSearch,
    setTop1Rate, setTop4Rate, setUnitCostFilter, setUnitPickerOpen, setUnitSearch, sourceRef,
    statsData, statsError, statsLoading, tier, tierOverrides, tierSearch, token, top1Rate,
    top4Rate, traitsByName, unitCostFilter, unitPickerOpen, unitPickerRef, unitSearch,
    unitsByName, unitsByNameRecord, uploadingImage, verifying,
  };
}
