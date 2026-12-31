import { SimulationConfig, SimulationResult } from '../types/simulator';
import { runMonteCarloSimulation } from './monteCarlo';

export interface WorkerRequest {
  requestId: number;
  config: SimulationConfig;
}

export type WorkerResponse =
  | { type: 'progress'; requestId: number; pct: number }
  | { type: 'result'; requestId: number; result: SimulationResult }
  | { type: 'error'; requestId: number; message: string };

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const { requestId, config } = event.data;
  try {
    const result = runMonteCarloSimulation(config, {
      onProgress: (pct) => {
        const msg: WorkerResponse = { type: 'progress', requestId, pct };
        self.postMessage(msg);
      },
    });
    const msg: WorkerResponse = { type: 'result', requestId, result };
    self.postMessage(msg);
  } catch (err) {
    const msg: WorkerResponse = {
      type: 'error',
      requestId,
      message: err instanceof Error ? err.message : 'Simulation failed',
    };
    self.postMessage(msg);
  }
};
