import { useEffect, useMemo, useRef, useState } from 'react';
import type { S19Data, S19MetaData } from '../types/s19';
import {
  buildSolverModel,
  buildStrengthContext,
  recommend,
  solvePivot,
  type PivotOutput,
  type PivotQuery,
  type RecommendOutput,
  type SolveQuery,
  type SolverModel,
} from './smeechSolver';
import type { WorkerRequest, WorkerResponse } from './solver.worker';

export interface UseSolverWorkerState {
  solving: boolean;
  elapsedMs: number;
  addResult: RecommendOutput | null;
  pivotResult: PivotOutput | null;
}

export function useSolverWorker(
  data: S19Data,
  metaData: S19MetaData,
  mode: 'add' | 'pivot',
  query: SolveQuery | PivotQuery
): UseSolverWorkerState {
  const [state, setState] = useState<UseSolverWorkerState>({
    solving: true,
    elapsedMs: 0,
    addResult: null,
    pivotResult: null,
  });

  const workerRef = useRef<Worker | null>(null);
  const fallbackModelRef = useRef<SolverModel | null>(null);
  const reqIdRef = useRef(0);

  const strengthContext = useMemo(() => buildStrengthContext(metaData), [metaData]);

  useEffect(() => {
    let worker: Worker | null = null;
    try {
      worker = new Worker(new URL('./solver.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (ev: MessageEvent<WorkerResponse>) => {
        const msg = ev.data;
        if (!msg || msg.id !== reqIdRef.current) return;
        if (msg.mode === 'pivot') {
          setState({ solving: false, elapsedMs: msg.ms, addResult: null, pivotResult: msg.result });
        } else {
          setState({ solving: false, elapsedMs: msg.ms, addResult: msg.result, pivotResult: null });
        }
      };
      worker.onerror = () => {
        worker?.terminate();
        workerRef.current = null;
      };
      workerRef.current = worker;
    } catch {
      workerRef.current = null;
    }
    return () => {
      worker?.terminate();
      workerRef.current = null;
    };
  }, []);

  // Push live meta updates into the running worker
  useEffect(() => {
    if (workerRef.current) {
      workerRef.current.postMessage({ type: 'updateMeta', meta: metaData } as WorkerRequest);
    }
  }, [metaData]);

  const queryKey = JSON.stringify({ mode, query, updatedAt: metaData.meta.updatedAt });

  useEffect(() => {
    const reqId = ++reqIdRef.current;
    setState((prev) => ({ ...prev, solving: true }));

    const timer = window.setTimeout(() => {
      if (workerRef.current) {
        const payload: WorkerRequest =
          mode === 'pivot'
            ? { id: reqId, mode: 'pivot', query: query as PivotQuery }
            : { id: reqId, mode: 'add', query: query as SolveQuery };
        workerRef.current.postMessage(payload);
      } else {
        if (!fallbackModelRef.current) {
          fallbackModelRef.current = buildSolverModel(data);
        }
        const t0 = Date.now();
        if (mode === 'pivot') {
          const result = solvePivot(fallbackModelRef.current, {
            ...(query as PivotQuery),
            strengthContext,
          });
          if (reqId === reqIdRef.current) {
            setState({ solving: false, elapsedMs: Date.now() - t0, addResult: null, pivotResult: result });
          }
        } else {
          const result = recommend(fallbackModelRef.current, {
            ...(query as SolveQuery),
            strengthContext,
          });
          if (reqId === reqIdRef.current) {
            setState({ solving: false, elapsedMs: Date.now() - t0, addResult: result, pivotResult: null });
          }
        }
      }
    }, 140);

    return () => {
      window.clearTimeout(timer);
    };
  }, [data, strengthContext, mode, queryKey]);

  return state;
}
