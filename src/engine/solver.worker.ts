import s19DataRaw from '../data/s19-data.json';
import type { S19Data } from '../types/s19';
import {
  buildSolverModel,
  recommend,
  solvePivot,
  type PivotOutput,
  type PivotQuery,
  type RecommendOutput,
  type SolveQuery,
} from './smeechSolver';

const s19Data = s19DataRaw as S19Data;
const model = buildSolverModel(s19Data);

export type WorkerRequest =
  | {
      id: number;
      mode: 'add';
      query: SolveQuery;
    }
  | {
      id: number;
      mode: 'pivot';
      query: PivotQuery;
    };

export type WorkerResponse =
  | {
      id: number;
      mode: 'add';
      ms: number;
      result: RecommendOutput;
    }
  | {
      id: number;
      mode: 'pivot';
      ms: number;
      result: PivotOutput;
    };

self.onmessage = (ev: MessageEvent<WorkerRequest>) => {
  const msg = ev.data;
  if (!msg) return;
  const t0 = Date.now();
  if (msg.mode === 'pivot') {
    const result = solvePivot(model, msg.query);
    const resp: WorkerResponse = { id: msg.id, mode: 'pivot', ms: Date.now() - t0, result };
    self.postMessage(resp);
    return;
  }
  const result = recommend(model, msg.query);
  const resp: WorkerResponse = { id: msg.id, mode: 'add', ms: Date.now() - t0, result };
  self.postMessage(resp);
};
