import { useMemo, useState } from 'react';
import { CheckCircle2, Copy, Inbox, Send, XCircle } from 'lucide-react';
import { reconcileCompBoard } from '../../engine/boardPositioner';
import { computeUnitsActiveTraits } from '../../engine/compAnalyzer';
import { dateText, type CompSubmission } from '../../engine/operations';
import { sandboxEntriesToMetaUnits, workshopToMetaComp } from '../../engine/workshopStorage';
import type { S19Trait } from '../../types/s19';
import { TraitIcon, UnitAvatar } from './Common';
import { EquipIcon } from './DetailModals';
import { HexBoardView } from './HexBoardView';
import { copyTextToClipboard } from '../../engine/clipboard';
import type { Console } from './useConsole';

const STATUS_FILTERS = ['全部', '待审核', '已采纳', '未采纳'] as const;

function statusPillClass(status: string) {
  if (status === '已采纳') return 'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]';
  if (status === '未采纳') return 'bg-[var(--bg-subtle)] text-[var(--text-muted)]';
  return 'bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]';
}

export function AdminSubmissions({ ctx }: { ctx: Console }) {
  const { dash, model: m, run, busy } = ctx;
  const list = dash?.groups.submission || [];
  const [filter, setFilter] = useState<(typeof STATUS_FILTERS)[number]>('全部');
  const [replies, setReplies] = useState<Record<string, string>>({});

  const traitsByNameRecord = useMemo(() => {
    const rec: Record<string, S19Trait> = {};
    for (const t of m.data.traits) rec[t.name] = t;
    return rec;
  }, [m.data.traits]);

  const filtered = useMemo(
    () => (filter === '全部' ? list : list.filter((s) => s.status === filter)),
    [list, filter]
  );

  const pendingCount = useMemo(
    () => list.filter((s) => s.status === '待审核').length,
    [list]
  );

  const updateStatus = async (sub: CompSubmission, status: '已采纳' | '未采纳') => {
    const defaultReply =
      status === '已采纳'
        ? '已采纳上架至上分阵容，感谢投稿！'
        : '暂未收录（可能与现有上分阵重复或强度待观察），感谢分享！';
    const replyText = (replies[sub.id] ?? sub.reply ?? '').trim() || defaultReply;
    await run(
      {
        action: 'submission',
        id: sub.id,
        revision: sub.revision,
        value: { status, reply: replyText },
      },
      status === '已采纳' ? '已标为已采纳' : '已标为未采纳'
    );
  };

  return (
    <div className="space-y-3">
      {/* Filter Bar */}
      <div className="work-panel flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_FILTERS.map((st) => {
            const count =
              st === '全部' ? list.length : list.filter((s) => s.status === st).length;
            const active = filter === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setFilter(st)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)] font-semibold'
                    : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                {st} ({count})
              </button>
            );
          })}
        </div>
        <span className="text-xs text-[var(--text-muted)]">
          待审核 {pendingCount} 条 · 采纳后将归入「版主推荐」展示
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="work-panel py-10 text-center space-y-2">
          <Inbox className="mx-auto h-6 w-6 text-[var(--text-muted)]" />
          <p className="text-xs text-[var(--text-muted)]">当前筛选下暂无玩家投稿阵容</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((sub) => {
            const metaUnits = sandboxEntriesToMetaUnits(sub.units || []);
            const activeTraits = computeUnitsActiveTraits(
              metaUnits,
              m.unitsByNameRecord,
              traitsByNameRecord,
              m.equipsById
            );
            const previewComp = workshopToMetaComp(
              {
                id: sub.id,
                name: sub.name,
                playstyle: sub.playstyle,
                notes: sub.notes,
                jccCode: sub.jccCode,
                units: sub.units || [],
              },
              m.unitsByNameRecord
            );
            const reconciledBoard = reconcileCompBoard(
              previewComp,
              m.unitsByNameRecord,
              m.equipsById
            );
            const replyVal = replies[sub.id] ?? sub.reply ?? '';

            return (
              <article key={sub.id} className="work-panel space-y-3">
                {/* Header */}
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-[var(--text-primary)]">{sub.name}</h3>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10.5px] font-semibold ${statusPillClass(
                          sub.status
                        )}`}
                      >
                        {sub.status}
                      </span>
                      {sub.playstyle && (
                        <span className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10.5px] text-[var(--text-secondary)]">
                          {sub.playstyle}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      投稿人：<b className="text-[var(--text-secondary)]">{sub.author || '热心铲友'}</b> ·{' '}
                      {sub.units?.length || 0} 弈子 · {sub.level || 9} 级 · {sub.platform || 'web'} ·{' '}
                      {dateText(sub.created)}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => m.loadSubmissionForAdopt(sub)}
                      className="inline-flex items-center gap-1 rounded-xl bg-[var(--accent-solid)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-solid-fg)] hover:opacity-90 disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5" />
                      采纳并去发布
                    </button>
                    {sub.status !== '已采纳' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void updateStatus(sub, '已采纳')}
                        className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/18 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        标为已采纳
                      </button>
                    )}
                    {sub.status !== '未采纳' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void updateStatus(sub, '未采纳')}
                        className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] disabled:opacity-50"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        暂不采纳
                      </button>
                    )}
                  </div>
                </div>

                {/* Active Traits */}
                {activeTraits.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {activeTraits.map(({ trait, displayCount }) => (
                      <span
                        key={trait.id}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-primary)]"
                      >
                        <TraitIcon trait={trait} className="h-3 w-3" />
                        <span>
                          {displayCount} {trait.name}
                        </span>
                      </span>
                    ))}
                  </div>
                )}

                {/* Units + 4x7 Board Preview */}
                <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-3 items-start">
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap gap-1.5">
                      {(sub.units || []).map((su) => {
                        const u = m.unitsByNameRecord[su.name];
                        if (!u) return null;
                        return (
                          <div
                            key={su.name}
                            className="flex flex-col items-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1.5 min-w-[54px]"
                          >
                            <div className="relative">
                              <UnitAvatar unit={u} size="xs" />
                              {su.star >= 3 && (
                                <span className="absolute -top-1 -left-1 rounded bg-amber-500 px-1 text-[8px] font-bold text-white">
                                  3★
                                </span>
                              )}
                            </div>
                            {(su.equipIds?.length || 0) > 0 && (
                              <div className="mt-0.5 flex items-center gap-0.5">
                                {su.equipIds!.map((eid, idx) => {
                                  const eq = m.equipsById.get(eid);
                                  return eq ? <EquipIcon key={`${eid}-${idx}`} equip={eq} size="xs" /> : null;
                                })}
                              </div>
                            )}
                            <span className="mt-0.5 max-w-[56px] truncate text-[10px] font-medium text-[var(--text-primary)]">
                              {su.name}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {sub.notes && (
                      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/70 p-2.5 text-xs leading-relaxed text-[var(--text-secondary)] whitespace-pre-wrap">
                        {sub.notes}
                      </div>
                    )}

                    {sub.jccCode && (
                      <div className="flex items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[11px]">
                        <span className="shrink-0 font-semibold text-[var(--text-secondary)]">游戏码：</span>
                        <span className="truncate font-mono text-[var(--text-primary)] flex-1">
                          {sub.jccCode}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            void copyTextToClipboard(sub.jccCode).then((ok) => {
                              m.onToast(ok ? '已复制投稿附带的游戏阵容码' : `游戏码：${sub.jccCode}`);
                            });
                          }}
                          className="inline-flex shrink-0 items-center gap-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] text-[var(--text-primary)]"
                        >
                          <Copy className="h-3 w-3" />
                          复制
                        </button>
                      </div>
                    )}
                  </div>

                  {reconciledBoard.units.length > 0 && (
                    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 p-2">
                      <HexBoardView
                        compact
                        units={reconciledBoard.units}
                        unitsByName={m.unitsByNameRecord}
                        equipsById={m.equipsById}
                      />
                    </div>
                  )}
                </div>

                {/* Reply Input */}
                <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-hairline)] pt-2.5">
                  <input
                    type="text"
                    value={replyVal}
                    onChange={(e) => setReplies((prev) => ({ ...prev, [sub.id]: e.target.value }))}
                    placeholder="选填审核回复（玩家将在「我的投稿」里看到）"
                    maxLength={400}
                    className="flex-1 min-w-[200px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-blue)]"
                  />
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
