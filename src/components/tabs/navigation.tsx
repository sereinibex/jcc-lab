import { WandSparkles, FlaskConical, Library, Sparkles, Trophy, BookOpen } from 'lucide-react';
import type { AppTab } from '../../store/useAppStore';
export const tabs: { id: AppTab; label: string; desktopLabel: string; icon: React.ReactNode }[] = [
  { id: 'comps', label: '上分阵容', desktopLabel: '上分阵容', icon: <Trophy className="h-4 w-4" /> },
  { id: 'smeech', label: '史密奇', desktopLabel: '史密奇求解', icon: <Sparkles className="h-4 w-4" /> },
  { id: 'advisor', label: '助手', desktopLabel: '智能对局助手', icon: <WandSparkles size={16} /> },
  { id: 'wiki', label: '图鉴', desktopLabel: '资料图鉴', icon: <Library className="h-4 w-4" /> },
  { id: 'unlocks', label: '解锁', desktopLabel: '解锁速查', icon: <BookOpen className="h-4 w-4" /> },
  { id: 'sandbox', label: '试算器', desktopLabel: '羁绊试算器', icon: <FlaskConical className="h-4 w-4" /> },
];

interface NavigationProps {
  current: AppTab;
  visibleTabs: typeof tabs;
  setTab: (tab: AppTab) => void;
}

export function mobileEntries(visibleTabs: typeof tabs) {
  return visibleTabs.some((t) => t.id === 'wiki') ? visibleTabs.filter((t) => t.id !== 'unlocks') : visibleTabs;
}

export function MobileNavigation({ current, visibleTabs, setTab }: NavigationProps) {
  const entries = mobileEntries(visibleTabs);
  return (
    <nav
      aria-label="主导航"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--border-hairline)] bg-[var(--bg-glass)] backdrop-blur-md safe-bottom"
    >
      <div
        style={{ gridTemplateColumns: `repeat(${entries.length},minmax(0,1fr))` }}
        className="mx-auto grid max-w-3xl gap-1 px-2 pt-1.5"
      >
        {entries.map((t) => {
          const active = current === t.id || (current === 'unlocks' && t.id === 'wiki');
          return (
            <button
              key={t.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => setTab(t.id)}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition active:scale-95 ${
                active
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs border border-[var(--border-hairline)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

export function MobileLibrarySwitch({ current, visibleTabs, setTab }: NavigationProps) {
  if (current !== 'wiki' && current !== 'unlocks') return null;
  const choices = visibleTabs.filter((t) => t.id === 'wiki' || t.id === 'unlocks');
  if (choices.length < 2) return null;
  return (
    <div
      role="group"
      aria-label="图鉴分类"
      className="lg:hidden grid grid-cols-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-1 mb-3"
    >
      {choices.map((t) => (
        <button
          key={t.id}
          type="button"
          aria-pressed={current === t.id}
          onClick={() => setTab(t.id)}
          className="flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-semibold text-[var(--text-secondary)] aria-pressed:bg-[var(--bg-surface)] aria-pressed:text-[var(--accent-blue)] aria-pressed:shadow-sm"
        >
          {t.icon}
          {t.desktopLabel}
        </button>
      ))}
    </div>
  );
}
