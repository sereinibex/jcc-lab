import { RollOddsCalculator } from '../ui/RollOddsCalculator';
import { type WikiModel } from './useWiki';
import { oddsCellTone } from './WikiTypes';

export function WikiRules({ model }: { model: WikiModel }) {
  const {
    data, unlocked,
  } = model;
  return (
    <div className="space-y-4">
      <RollOddsCalculator data={data} unlockedNames={unlocked} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <div className="space-y-4">
        {/* Shop Odds Table */}
        <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 shadow-[var(--shadow-card)] space-y-2.5">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">S19 商店刷卡概率表</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-center text-xs tabular-nums">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] text-[var(--text-muted)]">
                  <th className="py-1.5 font-medium">等级</th>
                  <th className="py-1.5 font-medium">1费</th>
                  <th className="py-1.5 font-medium">2费</th>
                  <th className="py-1.5 font-medium">3费</th>
                  <th className="py-1.5 font-medium">4费</th>
                  <th className="py-1.5 font-medium">5费</th>
                </tr>
              </thead>
              <tbody>
                {(data.reference?.shopRates || []).map((row) => (
                  <tr
                    key={row.level}
                    className="border-b border-[var(--border-hairline)] last:border-none"
                  >
                    <td className="py-1.5 font-semibold text-[var(--text-primary)]">
                      Lv.{row.level}
                    </td>
                    {row.probs.map((p, idx) => (
                      <td key={idx} className={`rounded py-1.5 ${oddsCellTone(p)}`}>
                        {p}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Pool Sizes & Exp */}
        <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 shadow-[var(--shadow-card)] space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">各费卡池总张数</h3>
            <div className="mt-2 grid grid-cols-5 gap-1.5 text-center text-xs tabular-nums">
              {(data.reference?.poolSizes || []).map((cnt, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-2"
                >
                  <div className="text-[10px] text-[var(--text-muted)]">{idx + 1}费卡</div>
                  <div className="mt-0.5 font-bold text-[var(--text-primary)]">{cnt} 张</div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">升级所需经验</h3>
            <div className="mt-2 grid grid-cols-4 gap-1.5 text-center text-xs tabular-nums">
              {(data.reference?.levelExps || []).map((exp, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] py-1.5"
                >
                  <div className="text-[10px] text-[var(--text-muted)]">
                    {idx + 2}→{idx + 3}级
                  </div>
                  <div className="font-semibold text-[var(--text-primary)]">{exp} XP</div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Champion Roles */}
      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 shadow-[var(--shadow-card)] space-y-2.5">
        <h3 className="text-sm font-semibold text-[var(--text-primary)]">
          英雄定位与回蓝机制（{(data.reference?.roles || []).length} 种）
        </h3>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {(data.reference?.roles || []).map((role) => (
            <div
              key={role.key}
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2.5"
            >
              <div className="text-xs font-semibold text-[var(--text-primary)]">{role.name}</div>
              <p className="mt-1 whitespace-pre-line text-[11px] leading-relaxed text-[var(--text-secondary)]">
                {role.desc}
              </p>
            </div>
          ))}
        </div>
      </section>
      </div>
    </div>
  );
}
