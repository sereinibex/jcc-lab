import { useEffect, useRef, useState } from 'react';
import { call, type Dashboard, type Command } from '../../engine/operations';
import { fetchLatestCuratedComps } from '../../engine/curatedSync';
import type { CuratedAdminModalProps } from './AdminTypes';
import { useAdmin } from './useAdmin';

export function useConsole(props: CuratedAdminModalProps) {
  const [dash, setDash] = useState<Dashboard>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const seq = useRef(0);
  const model = useAdmin({
    ...props,
    curatedComps: dash?.store.comps ?? props.curatedComps,
    onUpdated: (store) => {
      props.onUpdated(store);
      void reload();
    },
    onTierOverridesUpdated: (v) => {
      props.onTierOverridesUpdated?.(v);
      void reload();
    },
  });
  const { token, authed, open, handleLogout } = model;
  const fail = (e: unknown) => {
    const message = e instanceof Error ? e.message : '请求失败';
    if (message.includes('口令')) handleLogout();
    setError(message);
  };
  async function reload() {
    const request = ++seq.current;
    setError('');
    try {
      const value = await call<Dashboard>(token, { action: 'read' });
      if (request === seq.current) setDash(value);
    } catch (e) {
      if (request === seq.current) fail(e);
    }
  }
  useEffect(() => {
    if (open && authed) void reload();
    if (!authed) setDash(undefined);
    return () => {
      seq.current++;
    };
  }, [token, authed, open]);
  async function run(command: Command, message = '已保存') {
    if (busy) return false;
    setError('');
    setBusy(true);
    try {
      await call(token, command);
      await reload();
      if (['restore', 'batch', 'rollback'].includes(command.action)) {
        const live = await fetchLatestCuratedComps();
        if (live.ok) props.onUpdated(live.store);
      }
      window.dispatchEvent(new Event('jcc:refresh'));
      props.onToast(message);
      return true;
    } catch (e) {
      fail(e);
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { model, dash, busy, error, reload, run, fail };
}
export type Console = ReturnType<typeof useConsole>;
