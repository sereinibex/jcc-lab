import s19DataRaw from '../data/s19-data.json';
import s19MetaRaw from '../data/s19-meta.json';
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
} from './smeechSolver';

const s19Data = s19DataRaw as S19Data;
const model = buildSolverModel(s19Data);
let strengthContext = buildStrengthContext(s19MetaRaw as S19MetaData);

export type WorkerRequest =
  | {
      type: 'updateMeta';
      meta: S19MetaData;
    }
  | {
      type?: 'solve';
      id: number;
      mode: 'add';
      query: SolveQuery;
    }
  | {
      type?: 'solve';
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
  if (msg.type === 'updateMeta') {
    strengthContext = buildStrengthContext(msg.meta);
    return;
  }
  const t0 = Date.now();
  if (msg.mode === 'pivot') {
    const result = solvePivot(model, {
      ...msg.query,
      strengthContext: msg.query.strengthContext || strengthContext,
    });
    const resp: WorkerResponse = { id: msg.id, mode: 'pivot', ms: Date.now() - t0, result };
    self.postMessage(resp);
    return;
  }
  const result = recommend(model, {
    ...msg.query,
    strengthContext: msg.query.strengthContext || strengthContext,
  });
  const resp: WorkerResponse = { id: msg.id, mode: 'add', ms: Date.now() - t0, result };
  self.postMessage(resp);
};
