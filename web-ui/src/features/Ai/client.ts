import type Anthropic from '@anthropic-ai/sdk';

/**
 * Claude from the browser with the person's own key (ADR 0025). The SDK is loaded on first use, so pages that never
 * touch AI features never download it. `dangerouslyAllowBrowser` is the documented switch for exactly this case:
 * the key belongs to the person using the page, not to the site.
 */
export async function createClaudeClient(apiKey: string): Promise<Anthropic> {
  const { default: AnthropicClient } = await import('@anthropic-ai/sdk');

  return new AnthropicClient({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 2 });
}

export type ClaudeErrorKind =
  'auth' | 'permission' | 'billing' | 'not_found' | 'rate_limit' | 'overloaded' | 'bad_request' | 'network' | 'other';

/** Maps SDK errors to messages the UI can translate, without string matching. */
export async function classifyClaudeError(error: unknown): Promise<ClaudeErrorKind> {
  const { default: AnthropicClient } = await import('@anthropic-ai/sdk');

  if (error instanceof AnthropicClient.AuthenticationError) {
    return 'auth';
  }

  if (error instanceof AnthropicClient.PermissionDeniedError) {
    return 'permission';
  }

  if (error instanceof AnthropicClient.PaymentRequiredError) {
    return 'billing';
  }

  if (error instanceof AnthropicClient.NotFoundError) {
    return 'not_found';
  }

  if (error instanceof AnthropicClient.RateLimitError) {
    return 'rate_limit';
  }

  if (error instanceof AnthropicClient.BadRequestError) {
    return 'bad_request';
  }

  if (error instanceof AnthropicClient.APIConnectionError) {
    return 'network';
  }

  if (error instanceof AnthropicClient.OverloadedError || error instanceof AnthropicClient.ServiceUnavailableError) {
    return 'overloaded';
  }

  return 'other';
}

/** Exact input tokens of `text` as one user message, with the free token-counting endpoint. */
export async function countTokensExact(apiKey: string, model: string, text: string): Promise<number> {
  const client = await createClaudeClient(apiKey);
  const result = await client.messages.countTokens({ model, messages: [{ role: 'user', content: text }] });

  return result.input_tokens;
}
