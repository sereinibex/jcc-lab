import type { WorkerRequest, WorkerResponse } from './runSolver';

// Each immutable season snapshot gets its own bounded cache, shared across views.
const seasons = new WeakMap<object, Map<string, WorkerResponse>>();
export function solverKey(request: WorkerRequest) {
  return JSON.stringify(request);
}

export function cachedSolution(season: object, key: string) {
  const cache = seasons.get(season);
  const hit = cache?.get(key);
  if (!hit || !cache) return;
  cache.delete(key);
  cache.set(key, hit);
  return { ...hit, ms: 0 };
}

export function rememberSolution(season: object, key: string, response: WorkerResponse) {
  // A partial search should be retried, never treated as a definitive answer.
  if (response.mode === 'pivot' ? response.result.timedOut : response.result.result.timedOut) return;
  const cache = seasons.get(season) ?? new Map<string, WorkerResponse>();
  seasons.set(season, cache);
  cache.delete(key);
  cache.set(key, response);
  if (cache.size > 32) cache.delete(cache.keys().next().value!);
}
