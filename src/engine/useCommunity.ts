import { useState, useEffect, useCallback } from 'react';
import { call, type PublicData, count } from './operations';
import { getCompOverrideKey } from './curatedSync';
import type { S19MetaData } from '../types/s19';
import type { AppTab } from '../store/useAppStore';
import { detectAnalyticsPlatform } from './analyticsPing';

const key = 'jcc_public_17';
const empty: PublicData = { config: {}, notices: [], review: [] };
export function useCommunity(tab: AppTab, setTab: (t: AppTab) => void) {
  const [data, set] = useState<PublicData>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) || 'null') || empty;
    } catch {
      return empty;
    }
  });
  const refresh = useCallback(async () => {
    try {
      const value = await call<PublicData>('');
      if (!value.config || !Array.isArray(value.notices) || !Array.isArray(value.review)) return;
      set(value);
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* Keep the last validated offline configuration. */
    }
  }, []);
  useEffect(() => {
    void refresh();
    window.addEventListener('jcc:refresh', refresh);
    const id = setInterval(refresh, Math.max(5, data.config.refresh || 30) * 60000);
    return () => {
      clearInterval(id);
      window.removeEventListener('jcc:refresh', refresh);
    };
  }, [refresh, data.config.refresh]);
  useEffect(() => {
    const c = data.config;
    if (!c.home) return;
    let first = false;
    try {
      first = !localStorage.getItem('jcc_home_applied');
      localStorage.setItem('jcc_home_applied', '1');
    } catch {}
    if ((first && tab === 'smeech') || c.hidden?.includes(tab)) setTab(c.home);
  }, [data.config, tab, setTab]);
  useEffect(() => {
    count('页面', tab);
  }, [tab]);
  return data;
}

export function visibleFeed(meta: S19MetaData, data: PublicData) {
  if (!data.config.reviewNew) return meta.comps;
  const awaiting = new Set(
    meta.meta.audit
      ?.filter(
        (x) =>
          x.changes.includes('新增') &&
          !data.review.some((r) => r.id === x.id && r.signature === x.signature && r.state === 'approved'),
      )
      .map((x) => x.id),
  );
  return meta.comps.filter((c) => !awaiting.has(getCompOverrideKey(c)));
}
export const platform = detectAnalyticsPlatform;
