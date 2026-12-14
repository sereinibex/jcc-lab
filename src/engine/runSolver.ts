import { recommend, solvePivot, type PivotOutput, type PivotQuery, type RecommendOutput,
  type SolveQuery, type SolverModel } from './smeechSolver';

export type WorkerRequest =
  | { mode: 'add'; query: SolveQuery }
  | { mode: 'pivot'; query: PivotQuery };

export type WorkerResponse =
  | { mode: 'add'; ms: number; result: RecommendOutput }
  | { mode: 'pivot'; ms: number; result: PivotOutput };

export function runSolver(model: SolverModel, request: WorkerRequest): WorkerResponse {
  const start = Date.now();
  if (request.mode === 'pivot') {
    const result = solvePivot(model, request.query);
    return { mode: 'pivot', result, ms: Date.now() - start };
  }
  const result = recommend(model, request.query);
  return { mode: 'add', result, ms: Date.now() - start };
}
