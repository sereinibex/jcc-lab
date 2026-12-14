import {
  Search,
  X
} from 'lucide-react';
import React from 'react';
import { useWiki } from './useWiki';
import { WikiAugments } from './WikiAugments';
import { WikiEquips } from './WikiEquips';
import { WikiRewards } from './WikiRewards';
import { WikiRules } from './WikiRules';
import { WikiTraits } from './WikiTraits';
import { WikiTabProps } from './WikiTypes';
import { WikiUnits } from './WikiUnits';

export const WikiTab: React.FC<WikiTabProps> = (props) => {
  const model = useWiki(props);
  const {
    search, setSearch, setSubTab, subTab, subTabs,
  } = model;
  return (
    <div className="space-y-3 pb-6">
      {/* Sub-navigation + Search Bar */}
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {subTabs.map((t) => {
            const on = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setSubTab(t.id);
                  setSearch('');
                }}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  on
                    ? 'bg-[var(--accent-solid)] text-[var(--accent-solid-fg)] shadow-xs'
                    : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {subTab !== 'rules' && (
          <div className="relative w-full lg:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                  subTab === 'units'
                  ? '搜棋子 / 羁绊 / 装备 (如 收集者、羊刀)'
                  : subTab === 'traits'
                    ? '搜羁绊名 / 效果 / 棋子'
                    : subTab === 'rewards'
                      ? '搜羁绊 / 符文 / 具体奖励物 (如 高能流行、金铲铲)'
                      : subTab === 'equips'
                        ? '搜装备名 / 俗称 (如 羊刀、青龙刀)'
                        : '搜强化符文名称或效果'
              }
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] py-2 pl-9 pr-8 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-blue)] focus:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[var(--text-muted)]"
                aria-label="清除搜索"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* 1. UNITS WIKI */}
      {subTab === 'units' && (
        <WikiUnits model={model} />
      )}

      {/* 2. TRAITS WIKI */}
      {subTab === 'traits' && (
        <WikiTraits model={model} />
      )}

      {/* 2.5 REWARD TABLES WIKI */}
      {subTab === 'rewards' && (
        <WikiRewards model={model} />
      )}

      {/* 3. EQUIPS & RECIPE COMBINER */}
      {subTab === 'equips' && (
        <WikiEquips model={model} />
      )}

      {/* 4. AUGMENTS WIKI */}
      {subTab === 'augments' && (
        <WikiAugments model={model} />
      )}

      {/* 5. D-ROLL CALCULATOR, SHOP ODDS, POOL SIZES & ROLES */}
      {subTab === 'rules' && (
        <WikiRules model={model} />
      )}
    </div>
  );
};
