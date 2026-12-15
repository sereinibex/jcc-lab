import { useState } from 'react';
import {Download,ImagePlus,Loader2,Pin,Sparkles,Upload} from 'lucide-react';
import { extractNameFromJccCode } from '../../engine/curatedSync';
import { AdminBoardEditor } from './AdminBoardEditor';
import { PLAYSTYLE_PRESETS, TIERS, adminTierBtnClass } from './AdminTypes';
import type {AdminModel} from './useAdmin';
import {iso,localDate} from '../../engine/operations';

function EditorOptions({model:m}:{model:AdminModel}){
  const {options:o,setOptions:set}=m;
  return <div className="grid gap-3">
    <div className="fields">
      <label>定时发布（留空立即）<input type="datetime-local" value={localDate(o.publishAt)} onChange={e=>set({...o,publishAt:iso(e.target.value)})}/></label>
      <label>置顶截止时间<input type="datetime-local" value={localDate(o.pinUntil)} onChange={e=>set({...o,pinUntil:iso(e.target.value)})}/></label>
      <label>标签<input value={o.tags||''} onChange={e=>set({...o,tags:e.target.value})} placeholder="冷门、上分"/></label>
    </div>
    <label><input type="checkbox" checked={!!o.locked} onChange={e=>set({...o,locked:e.target.checked})}/>锁定，禁止 DataJ 快速覆盖</label>
    <details><summary>发布预览</summary>
      <div className="work-panel"><b>{m.tier} · {m.name||'未命名'}</b><p>{m.playstyle} {o.tags}</p>
      <div className="work-row">{m.selectedUnits.map(u=><img key={u.name} width="40" alt={u.name} src={m.unitsByName.get(u.name)?.icon}/>)}</div>
      {m.imageUrl&&<img src={m.imageUrl} className="max-w-full" alt="一图流"/>}<p className="whitespace-pre-wrap">{m.notes}</p></div>
    </details>
    <button type="button" disabled={m.saving||m.uploadingImage||m.aiParsing} className="action" onClick={()=>void m.handleSubmit(undefined,true)}>保存草稿{m.editingId?'（已发布内容将下架）':''}</button>
  </div>
}

export function AdminEditor({model}:{model:AdminModel}){
  const {aiParsing, author, autoAiParse, avgRank, editingId, fileInputRef, handleImageBlob, handleSubmit, imageId, imageUrl, importWorkshopCode, jccCode, name, notes, pinned, playstyle, runAiParse, saving, setAuthor, setAutoAiParse, setImageId, setImageUrl, setJccCode, setName, setNotes, setPinned, setPlaystyle, setTier, sourceRef, tier, top1Rate, top4Rate, uploadingImage}=model;
  const [wsImportOpen, setWsImportOpen] = useState(false);
  const [wsImportText, setWsImportText] = useState('');
  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 px-3 py-2 text-xs">
        <span className="text-[var(--text-secondary)]">
          支持直接粘贴玩家/工坊生成的 <b className="text-[var(--text-primary)]">【铲研所】</b> 口令一键导入站位与装备
        </span>
        <button
          type="button"
          onClick={() => setWsImportOpen((v) => !v)}
          className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
        >
          <Download className="h-3 w-3" />
          {wsImportOpen ? '收起口令导入' : '导入铲研所口令'}
        </button>
      </div>
      {wsImportOpen && (
        <div className="rounded-xl border border-[var(--accent-blue)]/35 bg-[var(--bg-subtle)] p-2.5 space-y-2">
          <textarea
            rows={2}
            value={wsImportText}
            onChange={(e) => setWsImportText(e.target.value)}
            placeholder="粘贴【铲研所】#阵容名#... 口令"
            className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)] outline-none focus:border-[var(--accent-blue)]"
          />
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => {
                setWsImportText('');
                setWsImportOpen(false);
              }}
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs text-[var(--text-secondary)]"
            >
              取消
            </button>
            <button
              type="button"
              onClick={() => {
                if (importWorkshopCode(wsImportText)) {
                  setWsImportText('');
                  setWsImportOpen(false);
                }
              }}
              className="rounded-lg bg-[var(--accent-solid)] px-3 py-1 text-xs font-semibold text-[var(--accent-solid-fg)]"
            >
              一键填充表单
            </button>
          </div>
        </div>
      )}
      {(sourceRef || avgRank != null) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-500/30 bg-indigo-500/8 px-3 py-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-2 text-indigo-600 dark:text-indigo-400">
            <span className="font-semibold">
              {sourceRef.startsWith('dataj:')
                ? `已从 DataJ 精确导入（#${sourceRef.slice(6)}）`
                : sourceRef.startsWith('submission:')
                  ? '来自玩家投稿（正式发布后将自动标为已采纳）'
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
      <AdminBoardEditor model={model} />

      <EditorOptions model={model} />
      <button
        type="submit"
        disabled={saving || uploadingImage || aiParsing}
        className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-solid)] py-2.5 text-sm font-semibold text-[var(--accent-solid-fg)] disabled:opacity-50"
      >
        {saving && <Loader2 className="h-4 w-4 animate-spin" />}
        {model.options.publishAt?'保存发布计划':editingId?'保存并发布':'立即发布'}
      </button>
    </form>
  );
}
