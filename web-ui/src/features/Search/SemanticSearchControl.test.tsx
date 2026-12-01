import { act, fireEvent, screen, waitFor } from '@testing-library/react';

import { mockApi, renderApp } from '_test/render';

import type { SemanticState } from './semantic/engine';
import { decodeLanguage, type ToolVectors } from './semantic/vectors';
import vectorsFile from './semantic/tool-vectors.json';

const engine = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  const store = { state: { status: 'off' } as SemanticState };

  return {
    store,
    listeners,
    start: vi.fn(),
    stop: vi.fn(),
    embed: vi.fn(),
    set(next: SemanticState) {
      store.state = next;
      listeners.forEach((listener) => {
        listener();
      });
    },
  };
});

vi.mock('./semantic/engine', () => ({
  semanticEngine: {
    subscribe: (listener: () => void) => {
      engine.listeners.add(listener);

      return () => engine.listeners.delete(listener);
    },
    getState: () => engine.store.state,
    start: engine.start,
    stop: engine.stop,
    embed: engine.embed,
  },
}));

const config = vi.hoisted(() => ({ available: true }));

vi.mock('_config', async (original) => ({
  ...(await original<object>()),
  get semanticSearchAvailable() {
    return config.available;
  },
}));

const file = vectorsFile as unknown as ToolVectors;
const deleted: string[] = [];

beforeEach(() => {
  mockApi(() => undefined);
  localStorage.clear();
  engine.store.state = { status: 'off' };
  engine.start.mockReset();
  engine.stop.mockReset();
  engine.embed.mockReset();
  deleted.length = 0;
  config.available = true;
  vi.stubGlobal('caches', {
    delete: (name: string) => Promise.resolve(deleted.push(name) > 0),
    open: vi.fn(),
    match: vi.fn(),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('smart search control', () => {
  it('is off by default, says what it costs and starts nothing', async () => {
    renderApp('/');

    const toggle = await screen.findByRole('checkbox', { name: /Smart search \(downloads about \d+ MB once\)/u });

    expect(toggle).not.toBeChecked();
    expect(screen.getByText(/your searches never leave it/u)).toBeInTheDocument();
    expect(engine.start).not.toHaveBeenCalled();
    expect(localStorage.getItem('helpmedev.search.v1')).toBeNull();
  });

  it('starts the model when turned on, shows progress, then the ready state', async () => {
    renderApp('/');

    fireEvent.click(await screen.findByRole('checkbox', { name: /Smart search/u }));
    expect(localStorage.getItem('helpmedev.search.v1')).toBe('{"semantic":true}');
    await waitFor(() => {
      expect(engine.start).toHaveBeenCalled();
    });

    act(() => {
      engine.set({ status: 'starting', loaded: 75_000_000, total: 150_000_000 });
    });
    expect(
      await screen.findByRole('progressbar', { name: /Downloading the search model, 50 percent/u }),
    ).toHaveAttribute('aria-valuenow', '50');
    expect(screen.getByText(/75 of 150 MB · 50%/u)).toBeInTheDocument();
    expect(screen.getByText('Language model')).toBeInTheDocument();
    expect(screen.getByText('Vocabulary')).toBeInTheDocument();
    expect(screen.getByText('WebAssembly engine')).toBeInTheDocument();

    act(() => {
      engine.set({ status: 'ready' });
    });
    expect(await screen.findByText('On')).toBeInTheDocument();
    expect(screen.getByText(/What was downloaded \(\d+ MB\)/u)).toBeInTheDocument();
    expect(screen.getByText(/onnx\/model_quantized\.onnx/u)).toBeInTheDocument();
    expect(screen.getByText(/your searches are not sent anywhere/u)).toBeInTheDocument();
  });

  it('explains a failed download and retries', async () => {
    localStorage.setItem('helpmedev.search.v1', '{"semantic":true}');
    renderApp('/');

    act(() => {
      engine.set({ status: 'error', reason: 'integrity' });
    });
    expect(await screen.findByText(/did not match the expected one, so it was discarded/u)).toBeInTheDocument();

    engine.start.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(engine.stop).toHaveBeenCalled();
    expect(engine.start).toHaveBeenCalled();
  });

  it('turns off and removes the download', async () => {
    localStorage.setItem('helpmedev.search.v1', '{"semantic":true}');
    renderApp('/');

    act(() => {
      engine.set({ status: 'ready' });
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Turn off and remove the download' }));

    await waitFor(() => {
      expect(deleted).toEqual(['semantic-search-model']);
    });
    expect(localStorage.getItem('helpmedev.search.v1')).toBe('{"semantic":false}');
    expect(engine.stop).toHaveBeenCalled();
  });

  it('is hidden when the deployment has no model', async () => {
    config.available = false;
    renderApp('/');

    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('checkbox', { name: /Smart search/u })).not.toBeInTheDocument();
  });
});

describe('semantic results', () => {
  it('rank tools by meaning when the model is ready, even if no keyword matches', async () => {
    const english = decodeLanguage(file, 'en');
    const jwt = english[file.ids.indexOf('jwt-decoder')]!;

    localStorage.setItem('helpmedev.search.v1', '{"semantic":true}');
    engine.store.state = { status: 'ready' };
    engine.embed.mockResolvedValue(Float32Array.from(jwt));
    renderApp('/?q=qzxvwk');

    // Keyword search finds nothing for this word, so the first answer is the empty state…
    // …and once the vector arrives, the fused ranking puts the nearest tool first.
    const cards = await screen.findAllByRole('link', { name: /JWT/u }, { timeout: 3000 });

    expect(cards.length).toBeGreaterThan(0);
    expect(engine.embed).toHaveBeenCalledWith('qzxvwk');
    expect(screen.getByRole('heading', { level: 2, name: '12 tools' })).toBeInTheDocument();
  });

  it('keep keyword results while the model is not ready', async () => {
    localStorage.setItem('helpmedev.search.v1', '{"semantic":true}');
    engine.store.state = { status: 'starting', loaded: 1, total: 2 };
    renderApp('/?q=json minify');

    expect((await screen.findAllByRole('link', { name: /JSON Formatter/u })).length).toBeGreaterThan(0);
    expect(engine.embed).not.toHaveBeenCalled();
  });
});

describe('insecure contexts', () => {
  it('names the real reason when the page is not served over HTTPS', async () => {
    localStorage.setItem('helpmedev.search.v1', '{"semantic":true}');
    renderApp('/');

    act(() => {
      engine.set({ status: 'error', reason: 'insecure' });
    });
    expect(await screen.findByText(/needs a secure connection: open this site over HTTPS/u)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
  });
});
