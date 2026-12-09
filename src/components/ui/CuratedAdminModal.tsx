import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Edit3,
  ImagePlus,
  KeyRound,
  Loader2,
  LogOut,
  Pin,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { CuratedCompRecord, CuratedCompsStore, MetaCompUnit, S19Data } from '../../types/s19';
import {
  compressImageToDataUrl,
  deleteCuratedComp,
  extractNameFromJccCode,
  getSavedAdminToken,
  parseCuratedImageWithAI,
  saveAdminToken,
  saveCuratedComp,
  uploadCuratedImage,
  verifyAdminPasscode,
} from '../../engine/curatedSync';
import { matchesUnitSearch, UnitAvatar } from './Common';

interface CuratedAdminModalProps {
  open: boolean;
  onClose: () => void;
  data: S19Data;
  curatedComps: CuratedCompRecord[];
  onUpdated: (store: CuratedCompsStore) => void;
  onAdminStateChange?: (isAuthed: boolean) => void;
  onToast: (msg: string) => void;
}

const TIERS: Array<'S' | 'A' | 'B' | 'C'> = ['S', 'A', 'B', 'C'];
const PLAYSTYLE_PRESETS = ['速升8级', '6级慢D', '7级慢D', '九五运营', '低费赌狗', '专属强化'];

export const CuratedAdminModal: React.FC<CuratedAdminModalProps> = ({
  open,
  onClose,
  data,
  curatedComps,
  onUpdated,
  onAdminStateChange,
  onToast,
}) => {
  const [token, setToken] = useState<string>(() => getSavedAdminToken());
  const [passcodeInput, setPasscodeInput] = useState('');
  const [authed, setAuthed] = useState<boolean>(() => Boolean(getSavedAdminToken()));
  const [verifying, setVerifying] = useState(false);
  const [authError, setAuthError] = useState('');

  const [mode, setMode] = useState<'form' | 'list'>('form');
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form fields
  const [name, setName] = useState('');
  const [tier, setTier] = useState<'S' | 'A' | 'B' | 'C'>('S');
  const [playstyle, setPlaystyle] = useState('');
  const [jccCode, setJccCode] = useState('');
  const [notes, setNotes] = useState('');
  const [author, setAuthor] = useState('版主推荐');
  const [pinned, setPinned] = useState(true);
  const [imageId, setImageId] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [autoAiParse, setAutoAiParse] = useState(true);
  const [aiParsing, setAiParsing] = useState(false);
  const [selectedUnits, setSelectedUnits] = useState<MetaCompUnit[]>([]);
  const [unitPickerOpen, setUnitPickerOpen] = useState(false);
  const [unitSearch, setUnitSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  const filteredUnits = useMemo(() => {
    const q = unitSearch.trim().toLowerCase();
    const list = q
      ? data.units.filter((u) => matchesUnitSearch(u, q))
      : data.units;
    return [...list].sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name, 'zh-CN'));
  }, [data.units, unitSearch]);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setTier('S');
    setPlaystyle('');
    setJccCode('');
    setNotes('');
    setAuthor('版主推荐');
    setPinned(true);
    setImageId('');
    setImageUrl('');
    setSelectedUnits([]);
    setUnitPickerOpen(false);
    setUnitSearch('');
  };

  const loadForEdit = (rec: CuratedCompRecord) => {
    setEditingId(rec.id);
    setName(rec.name);
    setTier((['S', 'A', 'B', 'C'].includes(rec.tier) ? rec.tier : 'S') as 'S' | 'A' | 'B' | 'C');
    setPlaystyle(rec.playstyle || '');
    setJccCode(rec.jccCode || '');
    setNotes(rec.notes || '');
    setAuthor(rec.author || '版主推荐');
    setPinned(rec.pinned !== false);
    setImageId(rec.imageId || '');
    setImageUrl(rec.imageUrl || '');
    setSelectedUnits(rec.units || []);
    setUnitPickerOpen((rec.units || []).length > 0);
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
      if (exists) return prev.filter((u) => u.name !== unitName);
      if (prev.length >= 12) {
        onToast('最多选择 12 个弈子');
        return prev;
      }
      return [...prev, { name: unitName }];
    });
  };

  const cycleUnitRole = (unitName: string) => {
    setSelectedUnits((prev) =>
      prev.map((u) => {
        if (u.name !== unitName) return u;
        if (!u.isCarry && !u.isThreeStar) return { ...u, isCarry: true };
        if (u.isCarry && !u.isThreeStar) return { ...u, isCarry: true, isThreeStar: true };
        const { isCarry: _c, isThreeStar: _s, ...rest } = u;
        return rest;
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

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-t-3xl sm:rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden"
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
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 px-4 py-2">
              <div className="inline-flex rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    if (mode !== 'form') {
                      resetForm();
                      setMode('form');
                    }
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-medium transition ${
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
                  className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-medium transition ${
                    mode === 'list'
                      ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  已发布（{curatedComps.length}）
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
                      <div className="grid grid-cols-4 gap-1">
                        {TIERS.map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setTier(t)}
                            className={`rounded-xl border py-2 text-xs font-bold transition ${
                              tier === t
                                ? 'border-[var(--accent-blue)] bg-[var(--accent-blue)] text-white'
                                : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                            }`}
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

                  {/* Optional Unit Picker */}
                  <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setUnitPickerOpen((v) => !v)}
                      className="flex w-full items-center justify-between px-3 py-2 text-xs font-semibold text-[var(--text-primary)]"
                    >
                      <span>
                        可选：点选成型弈子（已选 {selectedUnits.length}，选后自动算羁绊与解锁卡）
                      </span>
                      {unitPickerOpen ? (
                        <ChevronUp className="h-4 w-4 text-[var(--text-muted)]" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" />
                      )}
                    </button>

                    {selectedUnits.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 border-t border-[var(--border-hairline)] px-3 py-2">
                        {selectedUnits.map((su) => {
                          const u = unitsByName.get(su.name);
                          return (
                            <div
                              key={su.name}
                              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 py-1 text-[11px]"
                            >
                              {u && <UnitAvatar unit={u} size="xs" />}
                              <button
                                type="button"
                                onClick={() => cycleUnitRole(su.name)}
                                className="font-medium text-[var(--text-primary)]"
                                title="点击切换：普通 → 主C → 3★主C"
                              >
                                {su.name}
                                {su.isThreeStar ? ' ★★★' : su.isCarry ? ' (C)' : ''}
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleUnitSelection(su.name)}
                                className="text-[var(--text-muted)] hover:text-rose-500"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </div>
                          );
                        })}
                        <span className="self-center text-[10px] text-[var(--text-muted)]">
                          点名字可切 主C / ★★★
                        </span>
                      </div>
                    )}

                    {unitPickerOpen && (
                      <div className="border-t border-[var(--border-hairline)] p-2.5 space-y-2">
                        <div className="relative">
                          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                          <input
                            type="text"
                            value={unitSearch}
                            onChange={(e) => setUnitSearch(e.target.value)}
                            placeholder="搜弈子名/简称..."
                            className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] py-1.5 pl-8 pr-3 text-xs text-[var(--text-primary)] outline-none"
                          />
                        </div>
                        <div className="grid max-h-40 grid-cols-5 sm:grid-cols-8 gap-1.5 overflow-y-auto pr-1">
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
              ) : (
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
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
