import { useEffect, useMemo, useState } from 'react';
import type { S19Data, S19MetaData } from '../types/s19';
import { buildSolverModel, buildStrengthContext, type PivotQuery, type SolveQuery } from './smeechSolver';
import { runSolver, type WorkerRequest, type WorkerResponse } from './runSolver';
import { cachedSolution, rememberSolution, solverKey } from './solverCache';

export function useSolverWorker(
  data: S19Data,
  metaData: S19MetaData,
  mode: 'add' | 'pivot',
  query: SolveQuery | PivotQuery,
  enabled = true
) {
  const strengthContext = useMemo(() => enabled ? buildStrengthContext(metaData) : undefined,
    [enabled, metaData]);
  const key = useMemo(() => enabled ? solverKey({
    mode, query: { strengthContext, ...query },
  } as WorkerRequest) : '', [enabled, mode, query, strengthContext]);
  const [completed, setCompleted] = useState<{
    key: string; response?: WorkerResponse; error?: string;
  }>();

  useEffect(() => {
    if (!key) return;
    const hit = cachedSolution(data, key);
    if (hit) {
      setCompleted({ key, response: hit });
      return;
    }

    let worker: Worker | undefined;
    let settled = false;
    let deadline: number | undefined;
    const stop = () => {
      settled = true;
      window.clearTimeout(deadline);
      worker?.terminate();
    };
    const finish = (response: WorkerResponse) => {
      if (settled) return;
      stop();
      rememberSolution(data, key, response);
      setCompleted({ key, response });
    };
    const fail = () => {
      if (settled) return;
      stop();
      setCompleted({ key, error: '求解失败，请调整条件后重试' });
    };
    const timer = window.setTimeout(() => {
      const request: WorkerRequest = JSON.parse(key);
      if (typeof Worker === 'undefined') {
        try {
          finish(runSolver(buildSolverModel(data), request));
        } catch { fail(); }
        return;
      }
      try {
        worker = new Worker(new URL('./solver.worker.ts', import.meta.url), { type: 'module' });
        worker.onmessage = (event: MessageEvent<WorkerResponse>) => finish(event.data);
        worker.onerror = worker.onmessageerror = fail;
        deadline = window.setTimeout(fail, (query.timeBudgetMs || 4000) + 5000);
        worker.postMessage(request);
      } catch { fail(); }
    }, 140);
    // A synchronous search can't process a cancel message while running.
    return () => {
      window.clearTimeout(timer);
      stop();
    };
  }, [data, key, query.timeBudgetMs]);

  const current = completed?.key === key ? completed : undefined;
  const result = current?.response;
  return {
    solving: enabled && !current,
    error: current?.error,
    elapsedMs: result?.ms ?? 0,
    addResult: result?.mode === 'add' ? result.result : null,
    pivotResult: result?.mode === 'pivot' ? result.result : null,
  };
}
