import {
  AlertTriangle,
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FilePlus2,
  FolderOpen,
  Image as ImageIcon,
  Inbox,
  Loader2,
  Music,
  RefreshCw,
  Save,
  Send,
  Share2,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import React from 'react';
import { dateText } from '../../engine/operations';
import { TraitIcon, UnitAvatar } from '../ui/Common';
import { EmblemSheet } from '../ui/EmblemSheet';
import { EnsembleSheet } from '../ui/EnsembleSheet';
import { InteractiveHexBoard } from '../ui/InteractiveHexBoard';
import { ShareCompCardModal } from '../ui/ShareCompCardModal';
import { UnitPicker } from '../ui/UnitPicker';
import { WorkshopUnitInspector } from '../ui/WorkshopUnitInspector';
import { LEVELS, SandboxTabProps } from './SandboxTypes';
import { useSandbox } from './useSandbox';

export const SandboxTab: React.FC<SandboxTabProps> = (props) => {
  const model = useSandbox(props);
  const {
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
  } = model;

  const selectedUnitObj = selectedEntry ? unitsByName[selectedEntry.name] : undefined;
  const editingExisting = Boolean(
    state.sandboxMeta.editingSavedId &&
      state.savedWorkshopComps.some((c) => c.id === state.sandboxMeta.editingSavedId)
  );

  return (
    <div className="lg:grid lg:grid-cols-[1.25fr_0.75fr] lg:gap-4 lg:items-start space-y-3 lg:space-y-0 pb-6">
      {/* LEFT / PRIMARY COLUMN: Header HUD + 4x7 Interactive Board + Selected Unit Inspector + Hero Picker */}
      <div className="space-y-3">
        {/* Top Workbench HUD */}
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 shadow-[var(--shadow-card)] space-y-2.5">
          {/* Name & Quick Workshop Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={state.sandboxMeta.name}
              onChange={(e) => updateMeta({ name: e.target.value })}
              placeholder="输入阵容名称（如：6护卫萨勒芬妮变阵）"
              maxLength={40}
              className="flex-1 min-w-[160px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] outline-none focus:border-[var(--accent-blue)]"
            />
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setImportOpen((v) => !v)}
                className={`inline-flex h-8 items-center gap-1 rounded-xl border px-2.5 text-xs font-medium transition ${
                  importOpen
                    ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                }`}
                title="导入好友分享的【铲研所】口令"
              >
                <Download className="h-3.5 w-3.5" />
                导入口令
              </button>
              <button
                type="button"
                onClick={handleClearBoard}
                disabled={state.sandboxBoard.length === 0 && !state.sandboxMeta.name}
                className="inline-flex h-8 items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--accent-rose)] disabled:opacity-40"
                title="新建空白工坊"
              >
                <FilePlus2 className="h-3.5 w-3.5" />
                新建
              </button>
            </div>
          </div>

          {/* Import 【铲研所】 Share Code Box */}
          {importOpen && (
            <div className="rounded-xl border border-[var(--accent-blue)]/35 bg-[var(--bg-subtle)]/80 p-2.5 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[var(--text-primary)]">
                  粘贴铲研所分享口令（【铲研所】#阵容名#...）
                </span>
                <button
                  type="button"
                  onClick={() => setImportOpen(false)}
                  className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <textarea
                rows={2}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder="粘贴好友发来的【铲研所】口令，自动还原全部弈子、装备、星级与站位…"
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)] outline-none focus:border-[var(--accent-blue)]"
              />
              <div className="flex justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setImportText('');
                    setImportOpen(false);
                  }}
                  className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs text-[var(--text-secondary)]"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={handleImportCodeSubmit}
                  className="rounded-lg bg-[var(--accent-solid)] px-3 py-1 text-xs font-semibold text-[var(--accent-solid-fg)]"
                >
                  确认导入
                </button>
              </div>
            </div>
          )}

          {/* Level + Population + Traits + Ensemble/Emblems/Smeech */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-2.5">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-[var(--text-secondary)]">等级</span>
              <div className="flex gap-1">
                {LEVELS.map((lv) => (
                  <button
                    key={lv}
                    type="button"
                    onClick={() => setState((s) => ({ ...s, sandboxLevel: lv }))}
                    className={`h-7 w-7 rounded-lg text-xs font-semibold ${
                      state.sandboxLevel === lv
                        ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                        : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {lv}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-3 text-xs text-[var(--text-secondary)] tabular-nums">
              <span>
                人口{' '}
                <b
                  className={
                    boardAnalysis.slotsUsed > state.sandboxLevel
                      ? 'text-[var(--accent-rose)]'
                      : 'text-[var(--text-primary)]'
                  }
                >
                  {boardAnalysis.slotsUsed}/{state.sandboxLevel}
                </b>
              </span>
              <span>
                非单人羁绊{' '}
                <b
                  className={
                    boardAnalysis.activeNonUnique.length >= 9
                      ? 'text-[var(--accent-emerald)]'
                      : 'text-[var(--accent-blue)]'
                  }
                >
                  {boardAnalysis.activeNonUnique.length}/9
                </b>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--border-hairline)] pt-2">
            <button
              type="button"
              onClick={() => setEnsembleOpen(true)}
              className={`inline-flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-medium ${
                activeEnsembleUnits
                  ? 'border-[var(--accent-purple)] bg-[var(--accent-purple-soft)] text-[var(--accent-purple)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              <Music className="h-3.5 w-3.5" />
              合奏
            </button>

            <button
              type="button"
              onClick={() => setEmblemOpen(true)}
              className={`inline-flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-medium ${
                totalSandboxEmblems > 0
                  ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              纹章 {totalSandboxEmblems > 0 ? `(${totalSandboxEmblems})` : ''}
            </button>

            <button
              type="button"
              onClick={() => onSendToSmeech('pivot')}
              disabled={state.sandboxBoard.length === 0}
              className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-40"
            >
              <Send className="h-3 w-3" />
              去史密奇求解
            </button>

            <div className="ml-auto flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleSaveComp(false)}
                disabled={state.sandboxBoard.length === 0}
                className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[var(--accent-solid)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-solid-fg)] disabled:opacity-40"
              >
                <Save className="h-3.5 w-3.5" />
                {editingExisting ? '更新保存' : '保存阵容'}
              </button>
              {editingExisting && (
                <button
                  type="button"
                  onClick={() => handleSaveComp(true)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                >
                  另存为
                </button>
              )}
            </div>
          </div>
        </div>

        {/* 4x7 Interactive Hex Board */}
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 shadow-[var(--shadow-card)] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[var(--text-primary)]">
              4×7 战术棋盘
              {state.sandboxBoard.length > 0 && (
                <span className="ml-1.5 font-normal text-[var(--text-muted)]">
                  （{state.sandboxBoard.length} 弈子）
                </span>
              )}
            </span>
            {state.sandboxBoard.length > 0 && (
              <button
                type="button"
                onClick={handleClearBoard}
                className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--accent-rose)]"
              >
                <Trash2 className="h-3 w-3" />
                清空棋盘
              </button>
            )}
          </div>

          <InteractiveHexBoard
            entries={state.sandboxBoard}
            unitsByName={unitsByName}
            equipsById={equipsById}
            selectedUnitName={selectedUnitName}
            onSelectUnit={setSelectedUnitName}
            onMoveUnit={handleMoveUnit}
            onAutoLayout={handleAutoLayout}
          />

          {state.sandboxBoard.length === 0 && (
            <p className="text-center text-xs text-[var(--text-muted)] pt-1">
              从下方点选 S19 弈子自动落位，或从「上分阵容 / 智能助手」一键带入工坊微调
            </p>
          )}
        </div>

        {/* Selected Unit Inspector (Star / Core Role / Recommended Equips) */}
        {selectedEntry && selectedUnitObj && (
          <WorkshopUnitInspector
            entry={selectedEntry}
            unit={selectedUnitObj}
            equips={data.equips || []}
            equipsById={equipsById}
            unitEquipProfile={metaData?.unitEquips?.[selectedUnitObj.name]}
            onChangeStar={(star) => handleSetStar(selectedEntry.name, star)}
            onChangeRole={(role) => handleSetRole(selectedEntry.name, role)}
            onAddEquip={(eqId) => handleAddEquip(selectedEntry.name, eqId)}
            onRemoveEquipAt={(idx) => handleRemoveEquipAt(selectedEntry.name, idx)}
            onRemoveUnit={() => handleRemoveUnit(selectedEntry.name)}
            onClose={() => setSelectedUnitName(null)}
            onInspectUnit={onInspectUnit}
          />
        )}

        {/* Hero Picker */}
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 shadow-[var(--shadow-card)]">
          <UnitPicker
            units={data.units}
            selectedNames={selectedNames}
            unlockedNames={unlockedNames}
            ensembleSet={ensembleSet}
            onSelectUnit={handleToggleBoardUnit}
          />
        </div>
      </div>

      {/* RIGHT COLUMN: Live Traits + Unlocks + Notes/Code/Share + Saved My Comps */}
      <div className="space-y-3 lg:sticky lg:top-0">
        {/* Live Trait Breakdown */}
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 shadow-[var(--shadow-card)] space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-[var(--text-primary)]">实时羁绊面板</h3>
            {boardAnalysis.activeNonUnique.length >= 9 && (
              <span className="rounded-full bg-[var(--accent-emerald-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--accent-emerald)]">
                ✓ 已满足史密奇 9 羁绊
              </span>
            )}
          </div>

          {boardAnalysis.activeNonUnique.length === 0 &&
          boardAnalysis.activeUnique.length === 0 &&
          boardAnalysis.nearTraits.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">暂无羁绊激活</p>
          ) : (
            <div className="space-y-2">
              {boardAnalysis.activeNonUnique.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {boardAnalysis.activeNonUnique.map(({ trait, count }) => (
                    <button
                      key={trait.name}
                      type="button"
                      onClick={() => onInspectTrait?.(trait.name)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] px-2 py-1 text-xs font-semibold text-[var(--accent-blue)] hover:opacity-85"
                    >
                      <TraitIcon trait={trait} className="h-3.5 w-3.5" />
                      <span>{trait.name}</span>
                      <span className="text-[10px] opacity-80">
                        {count}
                        {trait.isStarTrait ? '★' : ''}/{trait.min}
                        {trait.isStarTrait ? '★' : ''}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {boardAnalysis.activeUnique.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {boardAnalysis.activeUnique.map(({ trait, count }) => (
                    <button
                      key={trait.name}
                      type="button"
                      onClick={() => onInspectTrait?.(trait.name)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--accent-purple)] bg-[var(--accent-purple-soft)] px-2 py-1 text-xs text-[var(--accent-purple)] hover:opacity-85"
                    >
                      <TraitIcon trait={trait} className="h-3.5 w-3.5" />
                      <span>{trait.name}</span>
                      <span className="text-[10px] opacity-80">
                        {count}/{trait.min} (单人)
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {boardAnalysis.nearTraits.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1 border-t border-[var(--border-hairline)]">
                  {boardAnalysis.nearTraits.slice(0, 10).map(({ trait, count, gap }) => (
                    <button
                      key={trait.name}
                      type="button"
                      onClick={() => onInspectTrait?.(trait.name)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      <TraitIcon trait={trait} className="h-3 w-3 opacity-70" />
                      <span>{trait.name}</span>
                      <span>
                        {count}/{trait.min} (差{gap}
                        {trait.isStarTrait ? '★' : ''})
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Share, Notes & Official Code Card */}
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 shadow-[var(--shadow-card)] space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-[var(--text-primary)]">分享与阵容备注</h3>
            {state.sandboxMeta.sourceName && (
              <span className="text-[10.5px] text-[var(--text-muted)] truncate max-w-[160px]">
                基于「{state.sandboxMeta.sourceName}」
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => handleCopyWorkshopCode()}
              disabled={state.sandboxBoard.length === 0}
              className="inline-flex flex-1 min-w-[110px] items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-40"
            >
              <Share2 className="h-3.5 w-3.5" />
              复制铲研所口令
            </button>
            <button
              type="button"
              onClick={() => handleOpenShareCard()}
              disabled={state.sandboxBoard.length === 0}
              className="inline-flex flex-1 min-w-[110px] items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-40"
            >
              <ImageIcon className="h-3.5 w-3.5" />
              生成一图流
            </button>
          </div>

          <button
            type="button"
            onClick={() => setSubmitOpen((v) => !v)}
            disabled={state.sandboxBoard.length < 3}
            className={`flex w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition disabled:opacity-40 ${
              submitOpen
                ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
            }`}
            title="将这套自定义阵容投稿给版主审核，采纳后将上架至「版主推荐」"
          >
            <Upload className="h-3.5 w-3.5" />
            {submitOpen ? '收起投稿表单' : '投稿给版主审核（采纳可上版主推荐）'}
          </button>

          {submitOpen && (
            <div className="rounded-xl border border-[var(--accent-blue)]/35 bg-[var(--bg-subtle)]/80 p-3 space-y-2.5">
              <div className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
                将把当前 <b className="text-[var(--text-primary)]">{state.sandboxMeta.name.trim() || '（请先填顶部阵容名）'}</b>（{state.sandboxBoard.length} 弈子、装备、星级、站位与备注）提交给版主审核，审核通过后将展示在「上分阵容 · 版主推荐」中。
              </div>
              <input
                type="text"
                value={submitAuthor}
                onChange={(e) => setSubmitAuthor(e.target.value)}
                placeholder="署名昵称（选填，不填默认「热心铲友」）"
                maxLength={20}
                className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-blue)]"
              />
              <div className="flex justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setSubmitOpen(false)}
                  className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs text-[var(--text-secondary)]"
                >
                  取消
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleSubmitCompToReview()}
                  className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent-solid)] px-3 py-1 text-xs font-semibold text-[var(--accent-solid-fg)] disabled:opacity-50"
                >
                  {submitting && <Loader2 className="h-3 w-3 animate-spin" />}
                  {submitting ? '正在投稿…' : '确认投稿'}
                </button>
              </div>
            </div>
          )}

          {isAdminAuthed && (
            <button
              type="button"
              onClick={handlePublishToAdmin}
              disabled={state.sandboxBoard.length === 0}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-indigo-500/35 bg-indigo-500/10 px-3 py-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/18 disabled:opacity-40"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              发布到上分阵容（版主快捷入口）
            </button>
          )}

          {/* Optional Official JCC Code Binding */}
          <div className="space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-1">
              <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                绑定游戏阵容码（选填）
              </label>
              {codeIsStale && (
                <span className="inline-flex items-center gap-1 rounded-md bg-[var(--accent-amber-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-amber)]">
                  <AlertTriangle className="h-3 w-3" />
                  原阵容码 · 未包含本次修改
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={state.sandboxMeta.jccCode}
                onChange={(e) =>
                  updateMeta({
                    jccCode: e.target.value,
                    sourceRosterSig: '',
                  })
                }
                placeholder="可粘贴游戏内导出的【阵容码】#...#..."
                className="flex-1 min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[11px] font-mono text-[var(--text-primary)] outline-none focus:border-[var(--accent-blue)]"
              />
              {state.sandboxMeta.jccCode.trim() && (
                <button
                  type="button"
                  onClick={handleCopyJccCode}
                  className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 text-[11px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                  title="复制游戏阵容码"
                >
                  <Copy className="h-3 w-3" />
                  复制
                </button>
              )}
            </div>
          </div>

          {/* Notes */}
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-[var(--text-secondary)]">
              运营备注（选填，将同步到分享口令与一图流）
            </label>
            <textarea
              rows={2}
              value={state.sandboxMeta.notes}
              onChange={(e) => updateMeta({ notes: e.target.value })}
              placeholder="记录搜牌节奏、核心装备优先级、转职变阵思路…"
              className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs leading-relaxed text-[var(--text-primary)] outline-none focus:border-[var(--accent-blue)]"
            />
          </div>
        </div>

        {/* My Submissions Status Tracker */}
        {mySubmissionIds.length > 0 && (
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 shadow-[var(--shadow-card)] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setSubmissionsOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]"
              >
                <Inbox className="h-3.5 w-3.5 text-[var(--accent-blue)]" />
                <span>我的投稿（{mySubmissionIds.length}）</span>
                {submissionsOpen ? (
                  <ChevronUp className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                )}
              </button>
              {submissionsOpen && (
                <button
                  type="button"
                  disabled={loadingSubmissions}
                  onClick={() => void refreshMySubmissions()}
                  className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <RefreshCw className={`h-3 w-3 ${loadingSubmissions ? 'animate-spin' : ''}`} />
                  刷新
                </button>
              )}
            </div>

            {submissionsOpen && (
              <div className="space-y-2 max-h-[240px] overflow-y-auto pr-0.5">
                {loadingSubmissions && !mySubmissions.length ? (
                  <p className="py-3 text-center text-[11px] text-[var(--text-muted)]">正在查询审核状态…</p>
                ) : (
                  mySubmissions.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 p-2.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-bold text-[var(--text-primary)]">
                          {item.name}
                        </span>
                        <span
                          className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                            item.status === '已采纳'
                              ? 'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]'
                              : item.status === '未采纳'
                                ? 'bg-[var(--bg-surface)] text-[var(--text-muted)]'
                                : 'bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                          }`}
                        >
                          {item.status}
                        </span>
                      </div>
                      <div className="text-[10.5px] text-[var(--text-muted)]">
                        署名 {item.author} · {item.unitCount} 弈子 · {dateText(item.created)}
                      </div>
                      {item.reply && (
                        <div className="rounded-lg border border-[var(--accent-blue)]/25 bg-[var(--accent-blue-soft)] px-2 py-1.5 text-[11px] text-[var(--text-primary)]">
                          <span className="font-semibold text-[var(--accent-blue)]">版主回复：</span>
                          {item.reply}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}

        {/* Saved My Comps */}
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 shadow-[var(--shadow-card)] space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
              <Bookmark className="h-3.5 w-3.5 text-[var(--accent-blue)]" />
              我的阵容（{state.savedWorkshopComps.length}）
            </h3>
            <span className="text-[10.5px] text-[var(--text-muted)]">仅保存于本机</span>
          </div>

          {state.savedWorkshopComps.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[var(--border-hairline)] py-4 text-center text-[11px] text-[var(--text-muted)]">
              还没有保存的阵容，配好后点「保存阵容」即可随时查看与复用
            </p>
          ) : (
            <div className="space-y-2 max-h-[320px] overflow-y-auto pr-0.5">
              {state.savedWorkshopComps.map((saved) => {
                const isActive = state.sandboxMeta.editingSavedId === saved.id;
                return (
                  <div
                    key={saved.id}
                    className={`rounded-xl border p-2.5 space-y-2 transition ${
                      isActive
                        ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)]/35'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleLoadSavedComp(saved)}
                        className="min-w-0 text-left group"
                      >
                        <div className="truncate text-xs font-bold text-[var(--text-primary)] group-hover:text-[var(--accent-blue)]">
                          {saved.name}
                        </div>
                        <div className="text-[10px] text-[var(--text-muted)]">
                          {saved.units.length} 弈子 · {saved.level} 级
                          {saved.jccCode ? ' · 含游戏码' : ''}
                        </div>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleLoadSavedComp(saved)}
                          className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1 text-[10.5px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                          title="载入到工坊继续编辑"
                        >
                          <FolderOpen className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopyWorkshopCode(saved)}
                          className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1 text-[10.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                          title="复制铲研所分享口令"
                        >
                          <Share2 className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenShareCard(saved)}
                          className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1 text-[10.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                          title="生成一图流分享图"
                        >
                          <ImageIcon className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDuplicateSavedComp(saved)}
                          className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1 text-[10.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                          title="复制副本"
                        >
                          <Copy className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSavedComp(saved.id, saved.name)}
                          className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1 text-[10.5px] text-[var(--text-muted)] hover:text-rose-500"
                          title="删除"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {saved.units.slice(0, 9).map((su) => {
                        const u = unitsByName[su.name];
                        return u ? (
                          <UnitAvatar key={su.name} unit={u} size="xs" />
                        ) : null;
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Unlock Auto-Tracker */}
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 shadow-[var(--shadow-card)]">
          <button
            type="button"
            onClick={() => setTrackerOpen((v) => !v)}
            className="flex w-full items-center justify-between text-left"
          >
            <span className="text-xs font-bold text-[var(--text-primary)]">
              解锁进度监测（{boardAnalysis.unlocks.filter((u) => u.met).length} 项已达标）
            </span>
            {trackerOpen ? (
              <ChevronUp className="h-4 w-4 text-[var(--text-muted)]" />
            ) : (
              <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" />
            )}
          </button>

          {trackerOpen && (
            <div className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2 max-h-[300px] overflow-y-auto pr-0.5">
              {boardAnalysis.unlocks.map((item) => {
                const u = unitsByName[item.unitName];
                return (
                  <button
                    key={item.unitName}
                    type="button"
                    onClick={() => u && onInspectUnit?.(u.name)}
                    className={`flex items-center justify-between rounded-xl border px-2.5 py-1.5 text-xs text-left ${
                      item.met
                        ? 'border-[var(--accent-emerald)] bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {u && <UnitAvatar unit={u} size="xs" />}
                      <span className="font-semibold truncate">{item.unitName}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0 text-[11px]">
                      <span className={item.met ? 'font-bold' : 'text-[var(--text-muted)]'}>
                        {item.progressText}
                      </span>
                      {item.met && <Check className="h-3.5 w-3.5" />}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <EmblemSheet
        open={emblemOpen}
        onClose={() => setEmblemOpen(false)}
        allEmblems={data.emblems}
        emblems={state.sandboxEmblems}
        showWildcards={false}
        onChangeEmblem={(trait, delta) => {
          setState((s) => {
            const next = Math.max(0, (s.sandboxEmblems[trait] || 0) + delta);
            const copy = { ...s.sandboxEmblems };
            if (next === 0) delete copy[trait];
            else copy[trait] = next;
            return { ...s, sandboxEmblems: copy };
          });
        }}
        onClearAll={() => setState((s) => ({ ...s, sandboxEmblems: {} }))}
      />

      <EnsembleSheet
        open={ensembleOpen}
        onClose={() => setEnsembleOpen(false)}
        ensemble={data.ensemble}
        unitsByName={unitsByName}
        selectedUnits={activeEnsembleUnits}
        onSelect={onSelectEnsemble}
      />

      <ShareCompCardModal
        comp={shareComp}
        data={data}
        onClose={() => setShareComp(null)}
        onToast={props.onToast}
      />
    </div>
  );
};
