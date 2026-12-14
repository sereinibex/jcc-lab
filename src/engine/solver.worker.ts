import data from '../data/s19-data.json';
import type { S19Data } from '../types/s19';
import { buildSolverModel } from './smeechSolver';
import { runSolver, type WorkerRequest } from './runSolver';

const model = buildSolverModel(data as S19Data);
self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  self.postMessage(runSolver(model, event.data));
};
