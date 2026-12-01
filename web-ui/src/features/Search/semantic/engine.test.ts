import { SemanticEngine } from './engine';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('SemanticEngine', () => {
  it('refuses to start outside a secure context and says why', () => {
    vi.stubGlobal('isSecureContext', false);

    const engine = new SemanticEngine();

    engine.start();
    expect(engine.getState()).toEqual({ status: 'error', reason: 'insecure' });
  });

  it('reports lacking Workers or Cache Storage as unsupported', () => {
    vi.stubGlobal('isSecureContext', true);
    vi.stubGlobal('Worker', undefined);

    const engine = new SemanticEngine();

    engine.start();
    expect(engine.getState()).toEqual({ status: 'error', reason: 'unsupported' });
  });

  it('rejects embedding while the model is not ready, and starts off', async () => {
    const engine = new SemanticEngine();

    expect(engine.getState()).toEqual({ status: 'off' });
    await expect(engine.embed('x')).rejects.toThrow('not ready');
  });
});
