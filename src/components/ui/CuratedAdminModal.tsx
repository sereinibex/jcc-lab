import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Edit3,
  Eye,
  EyeOff,
  Globe,
  ImagePlus,
  KeyRound,
  ListOrdered,
  Loader2,
  LogOut,
  Monitor,
  Pin,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Smartphone,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  CompTier,
  CompTierOverride,
  CuratedCompRecord,
  CuratedCompsStore,
  MetaComp,
  MetaCompUnit,
  S19Data,
  S19Trait,
  S19Unit,
} from '../../types/s19';
import {
  COMP_TIERS,
  cacheAnalyticsStats,
  cacheDatajCompList,
  compressImageToDataUrl,
  deleteCuratedComp,
  extractNameFromJccCode,
  fetchAnalyticsStats,
  fetchDatajCompDetail,
  fetchDatajCompList,
  fetchGithubReleaseStatsClientFallback,
  getCachedAnalyticsStats,
  getCachedDatajCompList,
  getCompOverrideKey,
  getCompRosterSignature,
  getSavedAdminToken,
  parseCuratedImageWithAI,
  pruneStaleTierOverrides,
  replaceCompTierOverrides,
  resolveDatajUnitsToS19,
  saveAdminToken,
  saveCompHiddenState,
  saveCompTierOverride,
  saveCuratedComp,
  uploadCuratedImage,
  verifyAdminPasscode,
  type AnalyticsStatsPayload,
  type DatajCompDetail,
  type DatajCompSummary,
} from '../../engine/curatedSync';
import { matchesUnitSearch, TraitIcon, UnitAvatar } from './Common';
import { EquipIcon } from './DetailModals';
import { HexBoardView } from './HexBoardView';

interface CuratedAdminModalProps {
  open: boolean;
  onClose: () => void;
  data: S19Data;
  curatedComps: CuratedCompRecord[];
  officialComps?: MetaComp[];
  hiddenOfficialComps?: MetaComp[];
  tierOverrides?: Record<string, CompTierOverride>;
  onUpdated: (store: CuratedCompsStore) => void;
  onTierOverridesUpdated?: (tierOverrides: Record<string, CompTierOverride>) => void;
  onAdminStateChange?: (isAuthed: boolean) => void;
  onToast: (msg: string) => void;
}

const TIERS: CompTier[] = ['S+', 'S', 'A', 'B', 'C', 'D'];
const PLAYSTYLE_PRESETS = ['速升8级', '6级慢D', '7级慢D', '九五运营', '低费赌狗', '专属强化'];

function adminTierBtnClass(tier: CompTier, active: boolean): string {
  if (!active) {
    return 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]';
  }
  switch (tier) {
    case 'S+':
      return 'border-rose-600 bg-gradient-to-r from-rose-600 to-amber-500 text-white shadow-xs';
    case 'S':
      return 'border-[var(--accent-rose)] bg-[var(--accent-rose)] text-white';
    case 'A':
      return 'border-[var(--accent-amber)] bg-[var(--accent-amber)] text-white';
    case 'B':
      return 'border-[var(--accent-blue)] bg-[var(--accent-blue)] text-white';
    default:
      return 'border-[var(--accent-solid)] bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]';
  }
}

export const CuratedAdminModal: React.FC<CuratedAdminModalProps> = ({
  open,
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
}) => {
  const [token, setToken] = useState<string>(() => getSavedAdminToken());
  const [passcodeInput, setPasscodeInput] = useState('');
  const [authed, setAuthed] = useState<boolean>(() => Boolean(getSavedAdminToken()));
  const [verifying, setVerifying] = useState(false);
  const [authError, setAuthError] = useState('');

  const [mode, setMode] = useState<'form' | 'list' | 'tiers' | 'dataj' | 'stats'>('form');
  const [editingId, setEditingId] = useState<string | null>(null);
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
    setEditingId(null);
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

  const loadForEdit = (rec: CuratedCompRecord) => {
    setEditingId(rec.id);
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
    saveAdminToken(trimmed);
    setToken(trimmed);
    setAuthed(true);
    setPasscodeInput('');
    onAdminStateChange?.(true);
    onToast('版主身份已验证');
  };

  const handleLogout = () => {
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
      return [...prev, { name: unitName }];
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
    setSelectedUnits((prev) =>
      prev.map((u) => {
        if (u.name === unitName) {
          if (u.pos === pos) {
            const { pos: _p, ...rest } = u;
            return rest;
          }
          return { ...u, pos };
        }
        // If another unit occupied this hex, clear its pos
        if (u.pos === pos) {
          const { pos: _p, ...rest } = u;
          return rest;
        }
        return u;
      })
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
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
      ...(editingId ? { id: editingId } : {}),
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

    onUpdated(res.store);
    onToast(editingId ? '版主推荐已更新，全端立即生效' : '已发布到「版主推荐」，全端秒级可见');
    resetForm();
    setMode('list');
  };

  const handleDelete = async (id: string, compName: string) => {
    if (!window.confirm(`确定删除版主推荐「${compName}」吗？删除后所有客户端将同步移除。`)) {
      return;
    }
    setDeletingId(id);
    const res = await deleteCuratedComp(token, id);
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
    () => [...officialComps, ...hiddenOfficialComps],
    [officialComps, hiddenOfficialComps]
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
    // Fetch GitHub Release counts asynchronously so it NEVER blocks D1 stats rendering
    if (!res.stats.releases || force) {
      void fetchGithubReleaseStatsClientFallback().then((ghReleases) => {
        if (!ghReleases) return;
        setStatsData((prev) => {
          if (!prev) return prev;
          const merged = { ...prev, releases: ghReleases };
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
      ...(existing ? { id: existing.id } : {}),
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
    const res = await saveCompTierOverride(token, comp, nextTier);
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
    const res = await saveCompHiddenState(token, comp, hidden);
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
    const res = await replaceCompTierOverrides(token, clean);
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
    const res = await replaceCompTierOverrides(token, {});
    setPruningTiers(false);
    if (!res.ok) {
      if (res.error.includes('口令')) handleLogout();
      onToast(res.error);
      return;
    }
    onTierOverridesUpdated?.(res.tierOverrides);
    onToast('已全部恢复数据源默认');
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-t-3xl sm:rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-4 py-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
              <Star className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold text-[var(--text-primary)]">
                版主推荐管理
              </h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                发布后网页版、iOS、Windows 全端自动同步可见
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {authed && (
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                title="清除本机版主口令"
              >
                <LogOut className="h-3 w-3" />
                退出
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
              aria-label="关闭"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        {!authed ? (
          <form onSubmit={handleLogin} className="p-5 space-y-4">
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3 text-xs text-[var(--text-secondary)] leading-relaxed">
              请输入版主管理口令。验证通过后将保存在当前设备本地，后续可直接发布、编辑或删除「版主推荐」阵容与一图流。
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--text-primary)]">
                管理口令
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="password"
                  value={passcodeInput}
                  onChange={(e) => setPasscodeInput(e.target.value)}
                  placeholder="输入版主口令..."
                  autoFocus
                  className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-2.5 pl-9 pr-3 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent-blue)]"
                />
              </div>
              {authError && <p className="text-xs text-rose-500">{authError}</p>}
            </div>
            <button
              type="submit"
              disabled={verifying}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-solid)] py-2.5 text-sm font-semibold text-[var(--accent-solid-fg)] disabled:opacity-50"
            >
              {verifying && <Loader2 className="h-4 w-4 animate-spin" />}
              验证并进入管理
            </button>
          </form>
        ) : (
          <>
            {/* Mode Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 px-4 py-2">
              <div className="inline-flex flex-wrap rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    if (mode !== 'form') {
                      resetForm();
                      setMode('form');
                    }
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-medium transition ${
                    mode === 'form'
                      ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  <Plus className="h-3.5 w-3.5" />
                  {editingId ? '编辑阵容' : '发布新阵容'}
                </button>
                <button
                  type="button"
                  onClick={() => setMode('list')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-medium transition ${
                    mode === 'list'
                      ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  已发布（{curatedComps.length}）
                </button>
                <button
                  type="button"
                  onClick={() => setMode('tiers')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-medium transition ${
                    mode === 'tiers'
                      ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  <ListOrdered className="h-3.5 w-3.5" />
                  官方榜管理
                  {overriddenCount + hiddenOfficialComps.length > 0
                    ? `（${overriddenCount + hiddenOfficialComps.length}）`
                    : ''}
                </button>
                <button
                  type="button"
                  onClick={() => setMode('dataj')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-medium transition ${
                    mode === 'dataj'
                      ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  <Download className="h-3.5 w-3.5" />
                  从 DataJ 导入
                </button>
                <button
                  type="button"
                  onClick={() => setMode('stats')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-medium transition ${
                    mode === 'stats'
                      ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  <BarChart3 className="h-3.5 w-3.5" />
                  数据看板
                </button>
              </div>
              {editingId && mode === 'form' && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  取消编辑
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {mode === 'form' ? (
                <form onSubmit={handleSubmit} className="space-y-4">
                  {(sourceRef || avgRank != null) && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-500/30 bg-indigo-500/8 px-3 py-2 text-[11px]">
                      <div className="flex flex-wrap items-center gap-2 text-indigo-600 dark:text-indigo-400">
                        <span className="font-semibold">
                          {sourceRef.startsWith('dataj:')
                            ? `已从 DataJ 精确导入（#${sourceRef.slice(6)}）`
                            : '附带大数据战绩'}
                        </span>
                        {avgRank != null && <span>均名 {avgRank.toFixed(2)}</span>}
                        {top4Rate != null && <span>前四 {(top4Rate * 100).toFixed(1)}%</span>}
                        {top1Rate != null && <span>登顶 {(top1Rate * 100).toFixed(1)}%</span>}
                      </div>
                      <span className="text-[10px] text-[var(--text-muted)]">
                        {pinned ? '当前：置顶版主推荐' : '当前：按评级自然融入主榜'}
                      </span>
                    </div>
                  )}

                  {/* Name & Tier */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2 space-y-1">
                      <label className="text-xs font-semibold text-[var(--text-primary)]">
                        阵容名称 *
                      </label>
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="如：6护卫烈娜塔、拼多多真伤塞纳"
                        maxLength={60}
                        className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent-blue)]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-[var(--text-primary)]">
                        推荐评级
                      </label>
                      <div className="grid grid-cols-6 gap-1">
                        {TIERS.map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setTier(t)}
                            className={`rounded-xl border py-2 text-xs font-bold transition ${adminTierBtnClass(
                              t,
                              tier === t
                            )}`}
                          >
                            {t}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Image Upload (一图流) */}
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-semibold text-[var(--text-primary)]">
                        一图流图片（支持手机选图 / Ctrl+V 粘贴截图）
                      </label>
                      <div className="flex items-center gap-2.5">
                        <label className="inline-flex cursor-pointer items-center gap-1 text-[11px] text-[var(--text-secondary)] select-none">
                          <input
                            type="checkbox"
                            checked={autoAiParse}
                            onChange={(e) => setAutoAiParse(e.target.checked)}
                            className="h-3.5 w-3.5 accent-indigo-500"
                          />
                          传图自动 AI 识别
                        </label>
                        {imageUrl && (
                          <button
                            type="button"
                            onClick={() => {
                              setImageId('');
                              setImageUrl('');
                            }}
                            className="text-[11px] text-rose-500 hover:underline"
                          >
                            移除图片
                          </button>
                        )}
                      </div>
                    </div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void handleImageBlob(file);
                        e.target.value = '';
                      }}
                    />
                    {imageUrl ? (
                      <div className="space-y-2">
                        <div className="relative overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
                          <img
                            src={imageUrl}
                            alt="一图流预览"
                            className="max-h-60 w-full object-contain"
                          />
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            disabled={uploadingImage || aiParsing}
                            className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-lg bg-black/70 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-xs disabled:opacity-50"
                          >
                            <Upload className="h-3 w-3" />
                            更换图片
                          </button>
                        </div>
                        {imageId && (
                          <button
                            type="button"
                            onClick={() => void runAiParse({ imageId })}
                            disabled={aiParsing || uploadingImage}
                            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-indigo-500/35 bg-indigo-500/12 py-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400 transition hover:bg-indigo-500/20 disabled:opacity-60"
                          >
                            {aiParsing ? (
                              <>
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                AI 正在识图提取阵容、装备、站位与运营要点...
                              </>
                            ) : (
                              <>
                                <Sparkles className="h-3.5 w-3.5" />
                                AI 识别一图流 · 自动填充阵容与运营攻略
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploadingImage}
                        className="flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)]/70 py-5 text-xs text-[var(--text-secondary)] transition hover:border-[var(--accent-blue)] hover:text-[var(--accent-blue)]"
                      >
                        {uploadingImage ? (
                          <>
                            <Loader2 className="h-5 w-5 animate-spin text-[var(--accent-blue)]" />
                            <span>正在压缩并上传一图流...</span>
                          </>
                        ) : (
                          <>
                            <ImagePlus className="h-5 w-5" />
                            <span>点击选择一图流图片，或直接粘贴截图</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  {/* JCC Code */}
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[var(--text-primary)]">
                      金铲铲阵容码（选填，用户可一键复制导入游戏）
                    </label>
                    <input
                      type="text"
                      value={jccCode}
                      onChange={(e) => {
                        const val = e.target.value;
                        setJccCode(val);
                        if (!name.trim()) {
                          const extracted = extractNameFromJccCode(val);
                          if (extracted) setName(extracted);
                        }
                      }}
                      placeholder="粘贴【阵容码】#...#..."
                      className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-mono text-[var(--text-primary)] outline-none focus:border-[var(--accent-blue)]"
                    />
                  </div>

                  {/* Notes */}
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[var(--text-primary)]">
                      运营思路 / 装备 / 过渡要点（选填）
                    </label>
                    <textarea
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      rows={3}
                      placeholder="可简写搜牌节奏、核心装备、推荐海克斯或变阵条件..."
                      className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-xs leading-relaxed text-[var(--text-primary)] outline-none focus:border-[var(--accent-blue)]"
                    />
                  </div>

                  {/* Playstyle, Author & Pin */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-semibold text-[var(--text-primary)] mr-1">
                        玩法标签
                      </span>
                      {PLAYSTYLE_PRESETS.map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setPlaystyle((cur) => (cur === p ? '' : p))}
                          className={`rounded-lg border px-2 py-0.5 text-[11px] transition ${
                            playstyle === p
                              ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] font-semibold text-[var(--accent-blue)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {p}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={playstyle}
                        onChange={(e) => setPlaystyle(e.target.value)}
                        placeholder="自定义标签（选填）"
                        maxLength={24}
                        className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-blue)]"
                      />
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          value={author}
                          onChange={(e) => setAuthor(e.target.value)}
                          placeholder="署名（默认：版主推荐）"
                          maxLength={30}
                          className="flex-1 min-w-0 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-blue)]"
                        />
                        <button
                          type="button"
                          onClick={() => setPinned((p) => !p)}
                          className={`inline-flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition ${
                            pinned
                              ? 'border-indigo-500/40 bg-indigo-500/12 text-indigo-600 dark:text-indigo-400'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-muted)]'
                          }`}
                        >
                          <Pin className="h-3 w-3" />
                          {pinned ? '已置顶' : '不置顶'}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Unit, Equip & 4x7 Board Editor (Default Open, No Screenshot Needed!) */}
                  <div
                    ref={unitPickerRef}
                    className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setUnitPickerOpen((v) => {
                          const next = !v;
                          if (next) {
                            window.setTimeout(() => {
                              unitPickerRef.current?.scrollIntoView({
                                behavior: 'smooth',
                                block: 'nearest',
                              });
                            }, 50);
                          }
                          return next;
                        });
                      }}
                      className="flex w-full items-center justify-between px-3 py-2.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                    >
                      <span>
                        成型弈子 / 装备 / 站位（已选 {selectedUnits.length}，不传图也可直接手动选）
                      </span>
                      {unitPickerOpen ? (
                        <ChevronUp className="h-4 w-4 text-[var(--text-muted)]" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" />
                      )}
                    </button>

                    {/* Selected Units Strip */}
                    {selectedUnits.length > 0 && (
                      <div className="border-t border-[var(--border-hairline)] px-3 py-2 space-y-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {selectedUnits.map((su) => {
                            const u = unitsByName.get(su.name);
                            const isEditingThis = activeEditUnitName === su.name;
                            return (
                              <div
                                key={su.name}
                                className={`inline-flex items-center gap-1 rounded-lg border px-1.5 py-1 text-[11px] transition ${
                                  isEditingThis
                                    ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)]'
                                    : su.isCarry
                                      ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)]'
                                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
                                }`}
                              >
                                {u && <UnitAvatar unit={u} size="xs" />}
                                <button
                                  type="button"
                                  onClick={() =>
                                    setActiveEditUnitName((cur) =>
                                      cur === su.name ? null : su.name
                                    )
                                  }
                                  className="font-medium text-[var(--text-primary)]"
                                  title="点击配置主C / 三星 / 装备 / 站位"
                                >
                                  {su.name}
                                  {su.isThreeStar ? ' ★★★' : su.isCarry ? ' (C)' : ''}
                                </button>
                                {(su.equipIds?.length || 0) > 0 && (
                                  <span className="flex items-center gap-0.5">
                                    {su.equipIds!.map((eid, eIdx) => {
                                      const eq = equipsById.get(eid);
                                      return eq ? (
                                        <EquipIcon key={`${eid}-${eIdx}`} equip={eq} size="xs" />
                                      ) : null;
                                    })}
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={() => toggleUnitSelection(su.name)}
                                  className="text-[var(--text-muted)] hover:text-rose-500"
                                  aria-label={`移除 ${su.name}`}
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[var(--text-muted)]">
                          <span>点击已选弈子可设置「主C / ★★★ / 装备 / 站位」</span>
                          <button
                            type="button"
                            onClick={() => setBoardEditorOpen((v) => !v)}
                            className="font-semibold text-[var(--accent-blue)] hover:underline"
                          >
                            {boardEditorOpen ? '收起 4×7 站位棋盘' : '展开 4×7 站位摆盘'}
                          </button>
                        </div>

                        {/* Active Unit Quick Inspector (Carry / 3★ / Equips) */}
                        {activeEditUnit && (
                          <div className="rounded-xl border border-[var(--accent-blue)]/40 bg-[var(--bg-surface)] p-2.5 space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-bold text-[var(--text-primary)]">
                                配置：{activeEditUnit.name}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => toggleUnitFlag(activeEditUnit.name, 'isCarry')}
                                  className={`rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${
                                    activeEditUnit.isCarry
                                      ? 'border-[var(--accent-amber)] bg-[var(--accent-amber)] text-white'
                                      : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                                  }`}
                                >
                                  主C
                                </button>
                                <button
                                  type="button"
                                  onClick={() => toggleUnitFlag(activeEditUnit.name, 'isThreeStar')}
                                  className={`rounded-lg border px-2 py-0.5 text-[11px] font-semibold ${
                                    activeEditUnit.isThreeStar
                                      ? 'border-[var(--accent-amber)] bg-[var(--accent-amber)] text-white'
                                      : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                                  }`}
                                >
                                  追三星 ★★★
                                </button>
                              </div>
                            </div>

                            <div className="space-y-1.5">
                              {(activeEditUnit.equipIds?.length || 0) > 0 && (
                                <div className="flex flex-wrap items-center gap-1">
                                  <span className="text-[10px] text-[var(--text-muted)]">已配装（点击移除）：</span>
                                  {activeEditUnit.equipIds!.map((eid, eIdx) => {
                                    const eq = equipsById.get(eid);
                                    if (!eq) return null;
                                    return (
                                      <button
                                        key={`${eid}-${eIdx}`}
                                        type="button"
                                        onClick={() => removeUnitEquipAt(activeEditUnit.name, eIdx)}
                                        className="inline-flex items-center gap-1 rounded-md border border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-blue)]"
                                        title="点击卸下该装备"
                                      >
                                        <EquipIcon equip={eq} size="xs" />
                                        <span>{eq.name}</span>
                                        <X className="h-2.5 w-2.5" />
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                              <div className="relative">
                                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-[var(--text-muted)]" />
                                <input
                                  type="text"
                                  value={equipSearch}
                                  onChange={(e) => setEquipSearch(e.target.value)}
                                  placeholder="搜装备（如：青龙刀、羊刀、泰坦、狂徒...最多选3件）"
                                  className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-1 pl-7 pr-2 text-[11px] text-[var(--text-primary)] outline-none"
                                />
                              </div>
                              <div className="flex max-h-24 flex-wrap gap-1 overflow-y-auto">
                                {filteredEquips.map((eq) => {
                                  const equipped = (activeEditUnit.equipIds || []).includes(eq.id);
                                  return (
                                    <button
                                      key={eq.id}
                                      type="button"
                                      onClick={() => toggleUnitEquip(activeEditUnit.name, eq.id)}
                                      className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] transition ${
                                        equipped
                                          ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] font-semibold text-[var(--accent-blue)]'
                                          : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                                      }`}
                                    >
                                      <EquipIcon equip={eq} size="xs" />
                                      <span>{eq.name}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Interactive 4x7 Board Position Editor */}
                        {boardEditorOpen && (
                          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 space-y-2">
                            <div className="text-[11px] text-[var(--text-secondary)]">
                              {activeEditUnit
                                ? `点击下方格子放置「${activeEditUnit.name}」（第 1 排前排，第 4 排后排）`
                                : '先点上方某个已选弈子，再点下方格子摆站位'}
                            </div>
                            <div className="space-y-1">
                              {[0, 1, 2, 3].map((row) => (
                                <div
                                  key={row}
                                  className={`grid grid-cols-7 gap-1 ${row % 2 === 1 ? 'pl-3' : 'pr-3'}`}
                                >
                                  {[0, 1, 2, 3, 4, 5, 6].map((col) => {
                                    const pos = row * 7 + col;
                                    const occupant = selectedUnits.find((u) => u.pos === pos);
                                    const occUnit = occupant
                                      ? unitsByName.get(occupant.name)
                                      : undefined;
                                    return (
                                      <button
                                        key={pos}
                                        type="button"
                                        onClick={() => {
                                          if (activeEditUnit) {
                                            assignUnitPos(activeEditUnit.name, pos);
                                          } else if (occupant) {
                                            setActiveEditUnitName(occupant.name);
                                          } else {
                                            onToast('请先点击上方某个已选弈子再点格子');
                                          }
                                        }}
                                        className={`flex h-9 items-center justify-center rounded-lg border text-[10px] transition ${
                                          occupant
                                            ? occupant.name === activeEditUnitName
                                              ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)]'
                                              : 'border-[var(--border-strong)] bg-[var(--bg-subtle)]'
                                            : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)]/40 hover:border-[var(--accent-blue)]'
                                        }`}
                                        title={occupant ? occupant.name : `第${row + 1}排第${col + 1}列`}
                                      >
                                        {occUnit ? (
                                          <UnitAvatar unit={occUnit} size="xs" />
                                        ) : (
                                          <span className="text-[9px] text-[var(--text-muted)]/60">
                                            {row + 1}-{col + 1}
                                          </span>
                                        )}
                                      </button>
                                    );
                                  })}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Champion Picker Grid (Search + Cost Filter) */}
                    {unitPickerOpen && (
                      <div className="border-t border-[var(--border-hairline)] p-2.5 space-y-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <div className="relative flex-1 min-w-[140px]">
                            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                            <input
                              type="text"
                              value={unitSearch}
                              onChange={(e) => setUnitSearch(e.target.value)}
                              placeholder="搜弈子名/简称/羁绊..."
                              className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] py-1.5 pl-8 pr-3 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-blue)]"
                            />
                          </div>
                          <div className="flex flex-wrap items-center gap-1">
                            {availableCosts.map((cost) => (
                              <button
                                key={cost}
                                type="button"
                                onClick={() => setUnitCostFilter(cost)}
                                className={`rounded-lg border px-2 py-1 text-[11px] font-medium transition ${
                                  unitCostFilter === cost
                                    ? 'border-[var(--accent-blue)] bg-[var(--accent-blue)] text-white'
                                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                                }`}
                              >
                                {cost === 0 ? '全部' : `${cost}费`}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div className="grid max-h-52 grid-cols-5 sm:grid-cols-8 gap-1.5 overflow-y-auto pr-1">
                          {filteredUnits.map((u) => {
                            const picked = selectedUnits.some((x) => x.name === u.name);
                            return (
                              <button
                                key={u.id}
                                type="button"
                                onClick={() => toggleUnitSelection(u.name)}
                                className={`relative flex flex-col items-center rounded-lg border p-1 text-[10px] transition ${
                                  picked
                                    ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)]'
                                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)]'
                                }`}
                              >
                                {picked && (
                                  <span className="absolute right-0.5 top-0.5 rounded-full bg-[var(--accent-blue)] p-0.5 text-white">
                                    <Check className="h-2 w-2" />
                                  </span>
                                )}
                                <UnitAvatar unit={u} size="xs" />
                                <span className="mt-0.5 w-full truncate text-center text-[var(--text-primary)]">
                                  {u.name}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Submit */}
                  <button
                    type="submit"
                    disabled={saving || uploadingImage || aiParsing}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-solid)] py-2.5 text-sm font-semibold text-[var(--accent-solid-fg)] disabled:opacity-50"
                  >
                    {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                    {editingId ? '保存修改并同步全端' : '立即发布到「版主推荐」'}
                  </button>
                </form>
              ) : mode === 'list' ? (
                <div className="space-y-2.5">
                  {curatedComps.length === 0 ? (
                    <div className="py-10 text-center text-xs text-[var(--text-muted)]">
                      还没有发布过版主推荐阵容，点击左上角「发布新阵容」上传第一套吧
                    </div>
                  ) : (
                    curatedComps.map((rec) => (
                      <div
                        key={rec.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {rec.imageUrl ? (
                            <img
                              src={rec.imageUrl}
                              alt={rec.name}
                              className="h-11 w-11 shrink-0 rounded-lg border border-[var(--border-hairline)] object-cover"
                            />
                          ) : (
                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-indigo-500/15 text-xs font-bold text-indigo-600 dark:text-indigo-400">
                              {rec.tier}
                            </span>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="rounded bg-indigo-500/15 px-1.5 py-0.5 text-[10px] font-bold text-indigo-600 dark:text-indigo-400">
                                {rec.tier}
                              </span>
                              <span className="truncate text-xs font-bold text-[var(--text-primary)]">
                                {rec.name}
                              </span>
                              {rec.pinned && (
                                <Pin className="h-3 w-3 shrink-0 text-indigo-500" />
                              )}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-[var(--text-muted)]">
                              <span>{rec.author || '版主推荐'}</span>
                              {rec.jccCode && <span>· 含阵容码</span>}
                              {rec.imageUrl && <span>· 含一图流</span>}
                              {rec.units.length > 0 && <span>· {rec.units.length}弈子</span>}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => loadForEdit(rec)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                          >
                            <Edit3 className="h-3 w-3" />
                            编辑
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(rec.id, rec.name)}
                            disabled={deletingId === rec.id}
                            className="inline-flex items-center justify-center rounded-lg border border-rose-500/25 bg-rose-500/10 p-1.5 text-rose-500 hover:bg-rose-500/20 disabled:opacity-50"
                            title="删除"
                          >
                            {deletingId === rec.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              ) : mode === 'tiers' ? (
                <div className="space-y-3">
                  <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                    在此给 <b className="text-[var(--text-primary)]">datatft</b> 官方阵容自定义 <b className="text-[var(--text-primary)]">S+ / S / A / B / C / D</b> 评级或直接 <b className="text-rose-500">下架</b>，全端秒级生效。后续自动抓取只要该阵容弈子未更换，始终保留你的定级或保持下架；若弈子调整则自动重置/重新放出，源站删除则同步移除。
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="relative flex-1 min-w-[180px]">
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                      <input
                        type="search"
                        value={tierSearch}
                        onChange={(e) => setTierSearch(e.target.value)}
                        placeholder="搜阵容名 / 弈子 / 评级..."
                        className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-1.5 pl-8 pr-3 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-blue)]"
                      />
                    </div>
                    <div className="flex items-center gap-1.5">
                      {staleOverrideCount > 0 && (
                        <button
                          type="button"
                          disabled={pruningTiers}
                          onClick={() => void handlePruneStaleOverrides()}
                          className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-medium text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 disabled:opacity-50"
                        >
                          清理 {staleOverrideCount} 条失效记录
                        </button>
                      )}
                      {(overriddenCount > 0 || hiddenOfficialComps.length > 0) && (
                        <button
                          type="button"
                          disabled={pruningTiers}
                          onClick={() => void handleResetAllOverrides()}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-50"
                        >
                          <RotateCcw className="h-3 w-3" />
                          全部恢复
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    {filteredOfficialComps.map((comp) => {
                      const key = getCompOverrideKey(comp);
                      const ov = tierOverrides[key];
                      const currentSig = getCompRosterSignature(comp);
                      const expired = Boolean(ov && ov.rosterSig !== currentSig);
                      const busy = savingTierKey === key;

                      return (
                        <div
                          key={comp.id}
                          className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                            comp.tierOverridden
                              ? 'border-indigo-500/35 bg-indigo-500/5'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)]'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`inline-flex h-5 min-w-6 items-center justify-center rounded px-1 text-[10px] font-bold ${adminTierBtnClass(
                                  (comp.tier.toUpperCase() as CompTier) || 'B',
                                  true
                                )}`}
                              >
                                {comp.tier}
                              </span>
                              <span className="truncate text-xs font-bold text-[var(--text-primary)]">
                                {comp.name}
                              </span>
                              {comp.tierOverridden && comp.originalTier && (
                                <span className="shrink-0 rounded bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
                                  原 {comp.originalTier}
                                </span>
                              )}
                              {expired && (
                                <span className="shrink-0 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-600 dark:text-amber-400">
                                  {ov?.hidden ? '弈子已变·已重新放出' : '弈子已变·已自动重置'}
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 truncate text-[10px] text-[var(--text-muted)]">
                              {comp.avgRank != null ? `均名 ${comp.avgRank.toFixed(2)}` : '实时榜单'}
                              {comp.top4Rate != null ? ` · 前四 ${(comp.top4Rate * 100).toFixed(0)}%` : ''}
                              {comp.units.length > 0 ? ` · ${comp.units.map((u) => u.name).slice(0, 6).join('、')}` : ''}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1 shrink-0">
                            {COMP_TIERS.map((t) => {
                              const active = comp.tier.toUpperCase() === t;
                              return (
                                <button
                                  key={t}
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleSetOfficialTier(comp, t)}
                                  className={`rounded-lg border px-2 py-1 text-[11px] font-bold transition disabled:opacity-50 ${adminTierBtnClass(
                                    t,
                                    active
                                  )}`}
                                >
                                  {t}
                                </button>
                              );
                            })}
                            {comp.tierOverridden && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleSetOfficialTier(comp, null)}
                                title="恢复数据源默认评级"
                                className="inline-flex h-6 w-6 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-50"
                              >
                                <RotateCcw className="h-3 w-3" />
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleToggleHideOfficial(comp, true)}
                              title="下架此源站阵容（弈子不变后续不再抓回）"
                              className="ml-0.5 inline-flex items-center gap-0.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2 py-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 disabled:opacity-50"
                            >
                              <EyeOff className="h-3 w-3" />
                              下架
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Hidden Official Comps Section */}
                  {filteredHiddenComps.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-[var(--border-hairline)]">
                      <div className="flex items-center justify-between text-xs font-semibold text-rose-600 dark:text-rose-400">
                        <span className="inline-flex items-center gap-1">
                          <EyeOff className="h-3.5 w-3.5" />
                          已手动下架的源站阵容（{filteredHiddenComps.length}）
                        </span>
                        <span className="text-[10px] font-normal text-[var(--text-muted)]">
                          弈子不变不会再出现 · 随时可一键恢复
                        </span>
                      </div>
                      {filteredHiddenComps.map((comp) => {
                        const key = getCompOverrideKey(comp);
                        const busy = savingTierKey === key;
                        return (
                          <div
                            key={comp.id}
                            className="flex items-center justify-between gap-2 rounded-xl border border-rose-500/25 bg-rose-500/5 px-3 py-2"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="rounded bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--text-muted)]">
                                  原 {comp.originalTier || comp.tier}
                                </span>
                                <span className="truncate text-xs font-semibold text-[var(--text-secondary)] line-through">
                                  {comp.name}
                                </span>
                              </div>
                              <div className="mt-0.5 truncate text-[10px] text-[var(--text-muted)]">
                                {comp.units.map((u) => u.name).slice(0, 7).join('、')}
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleToggleHideOfficial(comp, false)}
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-50"
                            >
                              <Eye className="h-3 w-3" />
                              恢复显示
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : mode === 'dataj' ? (
                <div className="space-y-3">
                  <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                    仅 <b className="text-[var(--text-primary)]">1 次边缘缓存请求</b> 加载全部弈子头像与成装（均复用本地离线图标、0 外链图）；点击任意阵容再按需拉取其 <b className="text-[var(--text-primary)]">4×7 推荐站位与阵容码</b>（边缘缓存 15 分钟，不并发刷接口防风控），确认后可直接一键定级入库。
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                      <input
                        type="search"
                        value={datajSearch}
                        onChange={(e) => setDatajSearch(e.target.value)}
                        placeholder="搜 DataJ 阵容名 / 核心棋子..."
                        className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-1.5 pl-8 pr-3 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-blue)]"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={datajLoading}
                      onClick={() => void loadDatajList(true)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-50"
                      title="强制刷新 DataJ 列表"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${datajLoading ? 'animate-spin' : ''}`} />
                      刷新列表
                    </button>
                  </div>

                  {datajError && (
                    <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-500">
                      {datajError}
                    </div>
                  )}

                  {datajLoading && datajComps.length === 0 ? (
                    <div className="flex flex-col items-center justify-center gap-2 py-12 text-xs text-[var(--text-muted)]">
                      <Loader2 className="h-5 w-5 animate-spin text-[var(--accent-blue)]" />
                      <span>正在从 dataj.cc 拉取最新阵容列表...</span>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {filteredDatajComps.map((dc) => {
                        const existingCurated = curatedComps.find(
                          (c) => c.sourceRef === `dataj:${dc.compId}`
                        );
                        const alreadyImported = Boolean(existingCurated);
                        const isExpanded = expandedDatajId === dc.compId;
                        const detail = datajDetailCache[dc.compId];
                        const isLoadingDetail = loadingDetailId === dc.compId;
                        const importing = importingDatajId === dc.compId;
                        const quickPublishing = quickPublishingId === dc.compId;
                        const resolvedPreviewUnits = resolveDatajUnitsToS19(dc.heroes, data);
                        const resolvedDetailUnits = detail
                          ? resolveDatajUnitsToS19(detail.units, data)
                          : [];

                        return (
                          <div
                            key={dc.compId}
                            className={`rounded-xl border overflow-hidden transition ${
                              isExpanded
                                ? 'border-[var(--accent-blue)] bg-[var(--bg-surface)] shadow-xs'
                                : alreadyImported
                                  ? 'border-emerald-500/35 bg-emerald-500/5'
                                  : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)]'
                            }`}
                          >
                            {/* Top Row: Title, Traits, Stats & Quick Buttons */}
                            <div className="p-2.5 sm:p-3 space-y-2">
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span
                                      className={`inline-flex h-5 min-w-6 items-center justify-center rounded px-1.5 text-[10px] font-bold ${adminTierBtnClass(
                                        (COMP_TIERS.includes(dc.tier as CompTier)
                                          ? dc.tier
                                          : 'A') as CompTier,
                                        true
                                      )}`}
                                    >
                                      {dc.tier}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => void handleToggleExpandDataj(dc.compId)}
                                      className="truncate text-left text-xs sm:text-sm font-bold text-[var(--text-primary)] hover:text-[var(--accent-blue)]"
                                    >
                                      {dc.name}
                                    </button>
                                    {alreadyImported && existingCurated && (
                                      <span className="shrink-0 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                                        已入库 · {existingCurated.tier}
                                      </span>
                                    )}
                                    {(dc.traits || []).slice(0, 4).map((tName) => {
                                      const tr = traitsByName.get(tName);
                                      return (
                                        <span
                                          key={tName}
                                          className="inline-flex items-center gap-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] px-1.5 py-0.5 text-[10px] text-[var(--text-secondary)]"
                                        >
                                          {tr && <TraitIcon trait={tr} className="h-3 w-3" />}
                                          {tName}
                                        </span>
                                      );
                                    })}
                                  </div>
                                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)] tabular-nums">
                                    {dc.avgRank != null && (
                                      <span>
                                        均名 <b className="text-[var(--text-primary)]">{dc.avgRank.toFixed(2)}</b>
                                      </span>
                                    )}
                                    {dc.top4Rate != null && (
                                      <span className="text-[var(--accent-emerald)] font-medium">
                                        前四 {(dc.top4Rate * 100).toFixed(1)}%
                                      </span>
                                    )}
                                    {dc.top1Rate != null && (
                                      <span className="text-[var(--accent-amber)] font-medium">
                                        登顶 {(dc.top1Rate * 100).toFixed(1)}%
                                      </span>
                                    )}
                                    {dc.sampleCount > 0 && <span>· {dc.sampleCount} 场</span>}
                                  </div>
                                </div>

                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => void handleToggleExpandDataj(dc.compId)}
                                    className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition ${
                                      isExpanded
                                        ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                                        : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                                    }`}
                                  >
                                    {isLoadingDetail ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : isExpanded ? (
                                      <ChevronUp className="h-3.5 w-3.5" />
                                    ) : (
                                      <ChevronDown className="h-3.5 w-3.5" />
                                    )}
                                    {isExpanded ? '收起站位' : '看站位'}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={Boolean(importingDatajId) || Boolean(quickPublishingId)}
                                    onClick={() => void handleImportDatajComp(dc)}
                                    className="inline-flex items-center gap-1 rounded-xl bg-[var(--accent-solid)] px-2.5 py-1.5 text-xs font-semibold text-[var(--accent-solid-fg)] hover:opacity-90 disabled:opacity-50"
                                  >
                                    {importing ? (
                                      <>
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                        拉取中
                                      </>
                                    ) : (
                                      <>
                                        <Download className="h-3.5 w-3.5" />
                                        {alreadyImported ? '编辑更新' : '导入编辑'}
                                      </>
                                    )}
                                  </button>
                                </div>
                              </div>

                              {/* Visual Hero Avatars + 3★ + Carry + Equipped Items (100% local offline icons!) */}
                              {resolvedPreviewUnits.length > 0 && (
                                <div className="flex flex-wrap items-start gap-1.5 pt-0.5">
                                  {resolvedPreviewUnits.map((ru) => {
                                    const u = unitsByName.get(ru.name);
                                    if (!u) return null;
                                    const eqIds = ru.equipIds || [];
                                    return (
                                      <div
                                        key={ru.name}
                                        className={`relative flex w-[50px] flex-col items-center rounded-lg border p-1 ${
                                          ru.isCarry
                                            ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)]'
                                            : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
                                        }`}
                                        title={ru.name}
                                      >
                                        {ru.isThreeStar && (
                                          <span className="absolute -top-1.5 left-0.5 z-10 rounded bg-amber-500 px-1 text-[8px] font-bold text-white leading-tight">
                                            ★★★
                                          </span>
                                        )}
                                        {ru.isCarry && (
                                          <span className="absolute -top-1.5 right-0.5 z-10 rounded bg-[var(--accent-amber)] px-1 text-[8px] font-bold text-white leading-tight">
                                            C
                                          </span>
                                        )}
                                        <UnitAvatar unit={u} size="sm" />
                                        {eqIds.length > 0 && (
                                          <div className="-mt-1.5 z-10 flex items-center justify-center gap-0.5">
                                            {eqIds.map((eid, eIdx) => {
                                              const eq = equipsById.get(eid);
                                              return eq ? (
                                                <EquipIcon key={`${eid}-${eIdx}`} equip={eq} size="xs" />
                                              ) : null;
                                            })}
                                          </div>
                                        )}
                                        <span className="mt-0.5 w-full truncate text-center text-[10px] font-medium text-[var(--text-primary)]">
                                          {u.name}
                                        </span>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>

                            {/* Lazy-Loaded Expanded Detail: Exact 4x7 Hex Board + Quick Tier Publish */}
                            {isExpanded && (
                              <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 p-3 space-y-2.5">
                                {isLoadingDetail && !detail ? (
                                  <div className="flex items-center justify-center gap-2 py-6 text-xs text-[var(--text-muted)]">
                                    <Loader2 className="h-4 w-4 animate-spin text-[var(--accent-blue)]" />
                                    <span>按需加载 4×7 推荐站位与详情...</span>
                                  </div>
                                ) : detail ? (
                                  <>
                                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-500/25 bg-indigo-500/5 px-2.5 py-2 text-[11px]">
                                      <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                                        一键定级直出主榜：
                                      </span>
                                      <div className="flex flex-wrap items-center gap-1">
                                        {COMP_TIERS.map((t) => {
                                          const active = existingCurated?.tier === t;
                                          return (
                                            <button
                                              key={t}
                                              type="button"
                                              disabled={quickPublishing}
                                              onClick={() => void handleQuickPublishDataj(dc, t)}
                                              className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition disabled:opacity-50 ${adminTierBtnClass(
                                                t,
                                                active
                                              )}`}
                                            >
                                              {t}
                                            </button>
                                          );
                                        })}
                                        {quickPublishing && (
                                          <Loader2 className="ml-1 h-3.5 w-3.5 animate-spin text-[var(--accent-blue)]" />
                                        )}
                                      </div>
                                    </div>

                                    {resolvedDetailUnits.some((u) => u.pos != null) ? (
                                      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5">
                                        <div className="mb-1 flex items-center justify-between text-[11px]">
                                          <span className="font-semibold text-[var(--text-primary)]">
                                            4×7 推荐站位（{resolvedDetailUnits.filter((u) => u.pos != null).length} 弈子已精准就位）
                                          </span>
                                          {detail.jccCode && (
                                            <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                                              含官方阵容码
                                            </span>
                                          )}
                                        </div>
                                        <HexBoardView
                                          units={resolvedDetailUnits}
                                          unitsByName={unitsByNameRecord}
                                          equipsById={equipsById}
                                          compact
                                        />
                                      </div>
                                    ) : (
                                      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-muted)]">
                                        源站该阵容暂无站位数据，可点「导入编辑」手动摆盘。
                                      </div>
                                    )}

                                    {detail.notes && (
                                      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-[11px] leading-relaxed text-[var(--text-secondary)] whitespace-pre-wrap">
                                        {detail.notes}
                                      </div>
                                    )}
                                  </>
                                ) : (
                                  <div className="py-4 text-center text-xs text-rose-500">
                                    未能读取到站位详情，请稍后重试
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                      {!datajLoading && filteredDatajComps.length === 0 && !datajError && (
                        <div className="py-10 text-center text-xs text-[var(--text-muted)]">
                          没有匹配的 DataJ 阵容
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-[11px]">
                    <span className="text-[var(--text-secondary)]">
                      全端匿名设备日活统计（北京时间自然日 · 网页 / iOS / 安卓 / Windows 自动上报）
                    </span>
                    <button
                      type="button"
                      disabled={statsLoading}
                      onClick={() => void loadStats(true)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-50"
                    >
                      <RefreshCw className={`h-3 w-3 ${statsLoading ? 'animate-spin' : ''}`} />
                      刷新数据
                    </button>
                  </div>

                  {statsError && (
                    <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-500">
                      {statsError}
                    </div>
                  )}

                  {statsLoading && !statsData ? (
                    <div className="flex flex-col items-center justify-center gap-2 py-12 text-xs text-[var(--text-muted)]">
                      <Loader2 className="h-5 w-5 animate-spin text-[var(--accent-blue)]" />
                      <span>正在加载全端统计看板...</span>
                    </div>
                  ) : statsData ? (
                    (() => {
                      const s = statsData.summary;
                      const pMap =
                        platformScope === 'today'
                          ? statsData.todayByPlatform
                          : statsData.totalByPlatform;
                      const pTotal =
                        pMap.web + pMap.ios + pMap.android + pMap.windows;
                      const platformRows: Array<{
                        key: 'web' | 'ios' | 'android' | 'windows';
                        label: string;
                        color: string;
                        icon: React.ReactNode;
                      }> = [
                        { key: 'web', label: '网页版 / PWA', color: 'bg-blue-500', icon: <Globe className="h-3.5 w-3.5 text-blue-500" /> },
                        { key: 'ios', label: 'iOS 客户端 (IPA)', color: 'bg-indigo-500', icon: <Smartphone className="h-3.5 w-3.5 text-indigo-500" /> },
                        { key: 'android', label: '安卓客户端 (APK)', color: 'bg-emerald-500', icon: <Smartphone className="h-3.5 w-3.5 text-emerald-500" /> },
                        { key: 'windows', label: 'Windows 桌面端', color: 'bg-amber-500', icon: <Monitor className="h-3.5 w-3.5 text-amber-500" /> },
                      ];
                      const maxDau = Math.max(1, ...statsData.trend.map((t) => t.dau));
                      const activeTrend =
                        statsData.trend.find((t) => t.day === selectedTrendDay) ||
                        statsData.trend[statsData.trend.length - 1];

                      return (
                        <div className="space-y-3.5">
                          {/* 4 KPI Cards */}
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 tabular-nums">
                            <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/5 p-3">
                              <div className="text-[11px] font-medium text-[var(--text-muted)]">
                                今日活跃设备 (DAU)
                              </div>
                              <div className="mt-1 text-2xl font-extrabold text-indigo-600 dark:text-indigo-400">
                                {s.todayDau}
                              </div>
                              <div className="mt-1 text-[10px] text-[var(--text-secondary)]">
                                新增 +{s.todayNew} · 打开 {s.todayHits} 次
                              </div>
                            </div>
                            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3">
                              <div className="text-[11px] font-medium text-[var(--text-muted)]">
                                昨日活跃设备
                              </div>
                              <div className="mt-1 text-2xl font-extrabold text-[var(--text-primary)]">
                                {s.yesterdayDau}
                              </div>
                              <div className="mt-1 text-[10px] text-[var(--text-secondary)]">
                                {s.yesterdayDau > 0
                                  ? `今日对比 ${s.todayDau >= s.yesterdayDau ? '+' : ''}${Math.round(((s.todayDau - s.yesterdayDau) / s.yesterdayDau) * 100)}%`
                                  : '按北京时间 0 点结算'}
                              </div>
                            </div>
                            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3">
                              <div className="text-[11px] font-medium text-[var(--text-muted)]">
                                近 7 日活跃 (WAU)
                              </div>
                              <div className="mt-1 text-2xl font-extrabold text-[var(--accent-emerald)]">
                                {s.wau7d}
                              </div>
                              <div className="mt-1 text-[10px] text-[var(--text-secondary)]">
                                近 30 日去重 {s.mau30d}
                              </div>
                            </div>
                            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3">
                              <div className="text-[11px] font-medium text-[var(--text-muted)]">
                                历史累计设备
                              </div>
                              <div className="mt-1 text-2xl font-extrabold text-[var(--text-primary)]">
                                {s.totalDevices}
                              </div>
                              <div className="mt-1 text-[10px] text-[var(--text-secondary)]">
                                统计截止 {statsData.today}
                              </div>
                            </div>
                          </div>

                          {/* 14-Day DAU Trend Chart */}
                          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3 space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-bold text-[var(--text-primary)]">
                                近 14 天日活趋势（点击柱子看当天明细）
                              </span>
                              {activeTrend && (
                                <span className="text-[11px] text-[var(--text-secondary)] tabular-nums">
                                  <b>{activeTrend.day}</b>：DAU <b>{activeTrend.dau}</b> · 新增 +{activeTrend.newUsers} · 网页 {activeTrend.byPlatform.web} / iOS {activeTrend.byPlatform.ios} / 安卓 {activeTrend.byPlatform.android} / Win {activeTrend.byPlatform.windows}
                                </span>
                              )}
                            </div>

                            <div className="grid grid-cols-14 gap-1 items-end h-32 pt-4">
                              {statsData.trend.map((pt) => {
                                const heightPct = pt.dau > 0 ? Math.max(8, Math.round((pt.dau / maxDau) * 100)) : 3;
                                const isSelected = activeTrend?.day === pt.day;
                                return (
                                  <button
                                    key={pt.day}
                                    type="button"
                                    onClick={() => setSelectedTrendDay(pt.day)}
                                    className="group flex h-full flex-col items-center justify-end gap-1"
                                    title={`${pt.day}：DAU ${pt.dau}（新增 +${pt.newUsers}）`}
                                  >
                                    <span className="text-[9px] font-semibold tabular-nums text-[var(--text-muted)] group-hover:text-[var(--text-primary)]">
                                      {pt.dau > 0 ? pt.dau : ''}
                                    </span>
                                    <div className="flex w-full flex-1 items-end">
                                      <div
                                        className={`w-full rounded-t-md transition-all ${
                                          pt.dau === 0
                                            ? 'bg-[var(--border-hairline)]'
                                            : isSelected
                                              ? 'bg-indigo-500'
                                              : 'bg-indigo-500/60 group-hover:bg-indigo-500/85'
                                        }`}
                                        style={{ height: `${heightPct}%` }}
                                      />
                                    </div>
                                    <span
                                      className={`text-[9px] tabular-nums ${
                                        isSelected
                                          ? 'font-bold text-indigo-600 dark:text-indigo-400'
                                          : 'text-[var(--text-muted)]'
                                      }`}
                                    >
                                      {pt.day.slice(8)}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {/* Platform Breakdown + GitHub Release Downloads */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {/* Platform Breakdown */}
                            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3 space-y-2.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-[var(--text-primary)]">
                                  各端活跃分布
                                </span>
                                <div className="inline-flex rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0.5 text-[10px]">
                                  <button
                                    type="button"
                                    onClick={() => setPlatformScope('today')}
                                    className={`rounded-md px-2 py-0.5 font-medium ${
                                      platformScope === 'today'
                                        ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                                        : 'text-[var(--text-secondary)]'
                                    }`}
                                  >
                                    今日
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setPlatformScope('total')}
                                    className={`rounded-md px-2 py-0.5 font-medium ${
                                      platformScope === 'total'
                                        ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                                        : 'text-[var(--text-secondary)]'
                                    }`}
                                  >
                                    累计
                                  </button>
                                </div>
                              </div>

                              <div className="space-y-2">
                                {platformRows.map((row) => {
                                  const val = pMap[row.key];
                                  const pct = pTotal > 0 ? Math.round((val / pTotal) * 100) : 0;
                                  return (
                                    <div key={row.key} className="space-y-1">
                                      <div className="flex items-center justify-between text-[11px] tabular-nums">
                                        <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-primary)]">
                                          {row.icon}
                                          {row.label}
                                        </span>
                                        <span className="text-[var(--text-secondary)]">
                                          <b className="text-[var(--text-primary)]">{val}</b> ({pct}%)
                                        </span>
                                      </div>
                                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
                                        <div
                                          className={`h-full rounded-full transition-all ${row.color}`}
                                          style={{ width: `${pct}%` }}
                                        />
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>

                            {/* GitHub Release Client Downloads */}
                            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3 space-y-2.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-[var(--text-primary)]">
                                  客户端包体下载量 {statsData.releases?.tag ? `(${statsData.releases.tag})` : ''}
                                </span>
                                {statsData.releases && (
                                  <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                    合计 {statsData.releases.totalDownloads} 次
                                  </span>
                                )}
                              </div>

                              {statsData.releases && statsData.releases.assets.length > 0 ? (
                                <div className="space-y-1.5">
                                  {statsData.releases.assets.map((asset) => (
                                    <div
                                      key={asset.name}
                                      className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11px] tabular-nums"
                                    >
                                      <span className="truncate font-medium text-[var(--text-primary)]">
                                        {asset.name}
                                      </span>
                                      <span className="shrink-0 font-bold text-[var(--accent-blue)]">
                                        {asset.downloadCount} 次
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <div className="py-6 text-center text-[11px] text-[var(--text-muted)]">
                                  暂未获取到 GitHub Release 下载记录
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })()
                  ) : null}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
