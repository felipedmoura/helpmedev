import { fireEvent, screen, waitFor } from '@testing-library/react';

import { mockApi, renderApp } from '_test/render';

// Built from parts so secret scanners do not mistake this fake key for a real one.
const KEY = ['sk', 'ant', 'test-0123456789abcdefghij'].join('-');
const countTokens = vi.fn();

// The SDK is loaded on demand; the tests replace it so nothing reaches the network.
vi.mock('@anthropic-ai/sdk', () => {
  class AnthropicError extends Error {}
  class AuthenticationError extends AnthropicError {}

  class Anthropic {
    static AuthenticationError = AuthenticationError;
    static PermissionDeniedError = class extends AnthropicError {};
    static PaymentRequiredError = class extends AnthropicError {};
    static NotFoundError = class extends AnthropicError {};
    static RateLimitError = class extends AnthropicError {};
    static BadRequestError = class extends AnthropicError {};
    static APIConnectionError = class extends AnthropicError {};
    static OverloadedError = class extends AnthropicError {};
    static ServiceUnavailableError = class extends AnthropicError {};
    static options: unknown;

    messages = { countTokens };

    constructor(options: unknown) {
      Anthropic.options = options;
    }
  }

  return { default: Anthropic };
});

beforeEach(() => {
  mockApi(() => undefined);
  localStorage.clear();
  sessionStorage.clear();
  countTokens.mockReset();
});

describe('token counter', () => {
  it('estimates tokens and prices every model without any request', async () => {
    renderApp('/tools/llm-token-counter');

    expect(await screen.findByText(/≈ \d+ tokens/u)).toBeInTheDocument();
    expect(screen.getByRole('table', { name: /Estimated cost per model/u })).toBeInTheDocument();
    expect(countTokens).not.toHaveBeenCalled();
  });

  it('keeps the key for this tab only unless asked to remember it', async () => {
    renderApp('/tools/llm-token-counter');

    fireEvent.change(await screen.findByLabelText('Anthropic API key'), { target: { value: 'not a key' } });
    expect(screen.getByRole('alert')).toHaveTextContent('does not look like an Anthropic API key');
    expect(screen.getByRole('button', { name: 'Use this key' })).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Anthropic API key'), { target: { value: KEY } });
    fireEvent.click(screen.getByRole('button', { name: 'Use this key' }));

    expect(await screen.findByText(/Anthropic key set \(this tab only\)/u)).toBeInTheDocument();
    expect(sessionStorage.getItem('helpmedev.ai.key')).toBe(KEY);
    expect(localStorage.getItem('helpmedev.ai.key')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Forget key' }));
    expect(sessionStorage.getItem('helpmedev.ai.key')).toBeNull();
  });

  it('remembers the key on this device only when chosen', async () => {
    renderApp('/tools/llm-token-counter');

    fireEvent.change(await screen.findByLabelText('Anthropic API key'), { target: { value: KEY } });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Remember on this device' }));
    fireEvent.click(screen.getByRole('button', { name: 'Use this key' }));

    await screen.findByText(/remembered on this device/u);
    expect(localStorage.getItem('helpmedev.ai.key')).toBe(KEY);
    expect(sessionStorage.getItem('helpmedev.ai.key')).toBeNull();
  });

  it('counts exactly only when the button is pressed, with the person’s key', async () => {
    countTokens.mockResolvedValue({ input_tokens: 42 });
    sessionStorage.setItem('helpmedev.ai.key', KEY);
    renderApp('/tools/llm-token-counter');

    const button = await screen.findByRole('button', { name: 'Count exactly' });

    expect(countTokens).not.toHaveBeenCalled();
    expect(screen.getByText('Sends to Anthropic')).toBeInTheDocument();

    fireEvent.click(button);

    expect(await screen.findByText(/42 input tokens on claude-opus-5-5/u)).toBeInTheDocument();
    expect(countTokens).toHaveBeenCalledTimes(1);

    const { default: Anthropic } = (await import('@anthropic-ai/sdk')) as unknown as {
      default: { options: Record<string, unknown> };
    };

    expect(Anthropic.options).toMatchObject({ apiKey: KEY, dangerouslyAllowBrowser: true });
  });

  it('shows a translated message when Anthropic rejects the key', async () => {
    const { default: Anthropic } = await import('@anthropic-ai/sdk');

    // The mocked SDK takes only a message; the real constructor's extra arguments do not matter here.
    const AuthError = Anthropic.AuthenticationError as unknown as new (message: string) => Error;

    countTokens.mockRejectedValue(new AuthError('nope'));
    sessionStorage.setItem('helpmedev.ai.key', KEY);
    renderApp('/tools/llm-token-counter');

    fireEvent.click(await screen.findByRole('button', { name: 'Count exactly' }));

    expect(await screen.findByText('Anthropic rejected the key. Check it or create a new one.')).toBeInTheDocument();
  });

  it('clearing stored data also forgets a session key', async () => {
    sessionStorage.setItem('helpmedev.ai.key', KEY);
    renderApp('/privacy');

    fireEvent.click(await screen.findByRole('button', { name: /Clear/u }));

    await waitFor(() => {
      expect(sessionStorage.getItem('helpmedev.ai.key')).toBeNull();
    });
  });
});

describe('tool definition converter', () => {
  it('converts to the chosen format and lints the definition', async () => {
    renderApp('/tools/llm-tool-definitions');

    const output = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'Output' });

    expect(output.value).toContain('"type": "function"');
    expect(screen.getByText(/Very short description/u)).toBeInTheDocument();
    expect(screen.getByText(/Argument without a description/u)).toBeInTheDocument();
  });
});

describe('structured output validator', () => {
  it('flags an enum violation and a fenced answer', async () => {
    renderApp('/tools/llm-structured-output');

    expect(await screen.findByText('Invalid')).toBeInTheDocument();
    expect(screen.getByText('JSON inside a code fence')).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Errors' })).toHaveTextContent('$.sentiment');
  });
});

describe('prompt injection scanner', () => {
  it('reports high risk, decodes hidden text and delimits the sanitized text', async () => {
    renderApp('/tools/prompt-injection-scanner');

    expect(await screen.findByText('High risk')).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Findings' })).toHaveTextContent('Instruction override');

    const delimited = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Delimited as data' });

    expect(delimited.value).toMatch(/^<untrusted_data id="[0-9a-f]{12}">/u);
  });
});
