import { expect, it } from 'vitest';
import { cachedSolution, rememberSolution, solverKey } from '../src/engine/solverCache';
import { buildStrengthContext } from '../src/engine/smeechSolver';
import meta from '../src/data/s19-meta.json';

const response = { mode: 'add', ms: 100, result: { result: { timedOut: false }, picks: [] } };
it('shares repeated requests, isolating seasons, mode, board and scores', () => {
  const season = {};
  const request = {mode:'add', query:{ owned:[{ name:'安妮', star:1 }], strengthContext:buildStrengthContext(meta) }};
  const key = solverKey(request);
  rememberSolution(season, key, response);
  const times = [];
  for (let i=0; i<100; i++) {
    const start = performance.now();
    const hit = cachedSolution(season, solverKey(request));
    times.push(performance.now() - start);
    expect(hit.result).toBe(response.result);
  }
  const p95 = times.sort((a,b) => a-b)[94];
  console.log('solver key + LRU p95 (ms)', p95);
  expect(p95).toBeLessThan(50);
  expect(cachedSolution({}, key)).toBeUndefined();
  expect(cachedSolution(season, solverKey({...request, mode:'pivot'}))).toBeUndefined();
  request.query.owned[0].star++;
  expect(cachedSolution(season, solverKey(request))).toBeUndefined();
  request.query.owned[0].star--;
  request.query.strengthContext.unitStrength['安妮'] = 999;
  expect(cachedSolution(season, solverKey(request))).toBeUndefined();
});

it('evicts least recently used entries and skips incomplete searches', () => {
  const season = {};
  for (let i=0; i<32; i++) rememberSolution(season, String(i), response);
  cachedSolution(season,'0');
  rememberSolution(season,'32',response);
  expect(cachedSolution(season,'0')).toBeDefined();
  expect(cachedSolution(season,'1')).toBeUndefined();
  rememberSolution(season,'a',{mode:'pivot',result:{timedOut:true}});
  expect(cachedSolution(season,'a')).toBeUndefined();
});
