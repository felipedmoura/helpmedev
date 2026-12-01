import type { WorkerRequest, WorkerResponse } from './semantic.worker';

export type SemanticState =
  | { status: 'off' }
  | { status: 'starting'; loaded: number; total: number }
  | { status: 'ready' }
  | { status: 'error'; reason: 'unavailable' | 'network' | 'integrity' | 'unsupported' | 'insecure' };

const OFF: SemanticState = { status: 'off' };

/**
 * Owns the worker that runs the search model. One instance per page: components subscribe to its state, start it
 * when the person turns semantic search on, and ask it for query vectors. Nothing starts by itself.
 */
export class SemanticEngine {
  private worker: Worker | null = null;
  private state: SemanticState = OFF;
  private readonly listeners = new Set<() => void>();
  private readonly pending = new Map<
    number,
    { resolve: (vector: Float32Array) => void; reject: (error: Error) => void }
  >();
  private nextId = 1;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  };

  readonly getState = (): SemanticState => this.state;

  private set(state: SemanticState): void {
    this.state = state;
    this.listeners.forEach((listener) => {
      listener();
    });
  }

  /** Downloads (once) and loads the model. Calling it while it runs does nothing. */
  start(): void {
    // Cache Storage and Web Crypto exist only in secure contexts (HTTPS or localhost): say so instead of "unsupported".
    if (typeof window !== 'undefined' && !window.isSecureContext) {
      this.set({ status: 'error', reason: 'insecure' });

      return;
    }

    if (this.worker || typeof Worker === 'undefined' || typeof caches === 'undefined') {
      if (!this.worker) {
        this.set({ status: 'error', reason: 'unsupported' });
      }

      return;
    }

    this.set({ status: 'starting', loaded: 0, total: 0 });
    this.worker = new Worker(new URL('./semantic.worker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const message = event.data;

      switch (message.type) {
        case 'progress':
          this.set({ status: 'starting', loaded: message.loaded, total: message.total });
          break;
        case 'ready':
          this.set({ status: 'ready' });
          break;
        case 'error':
          this.terminate();
          this.set({ status: 'error', reason: message.reason });
          break;
        case 'vector':
          this.pending.get(message.id)?.resolve(message.vector);
          this.pending.delete(message.id);
          break;
        case 'failed':
          this.pending.get(message.id)?.reject(new Error('The model could not embed the query.'));
          this.pending.delete(message.id);
          break;
      }
    };
    this.worker.onerror = () => {
      this.terminate();
      this.set({ status: 'error', reason: 'unsupported' });
    };
    this.post({ type: 'start' });
  }

  /** Stops the worker and frees its memory. Downloaded files stay in Cache Storage. */
  stop(): void {
    this.terminate();
    this.set(OFF);
  }

  /** The normalized vector of a query, or a rejection when the model is not ready. */
  embed(text: string): Promise<Float32Array> {
    if (this.state.status !== 'ready' || !this.worker) {
      return Promise.reject(new Error('The model is not ready.'));
    }

    const id = this.nextId++;

    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.post({ type: 'embed', id, text });
    });
  }

  private post(message: WorkerRequest): void {
    this.worker?.postMessage(message);
  }

  private terminate(): void {
    this.worker?.terminate();
    this.worker = null;
    this.pending.forEach(({ reject }) => {
      reject(new Error('The model stopped.'));
    });
    this.pending.clear();
  }
}

export const semanticEngine = new SemanticEngine();
