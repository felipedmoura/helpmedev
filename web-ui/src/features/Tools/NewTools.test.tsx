import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { mockApi, renderApp } from '_test/render';
import { bytesToBase64, encodeBase64 } from '_utils/base64';

beforeEach(() => {
  mockApi(() => undefined);
});

describe('JWT decoder', () => {
  it('decodes the sample token and flags its validity', async () => {
    renderApp('/tools/jwt-decoder');

    const payload = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'Payload' });
    expect(payload.value).toContain('"name": "Ada Lovelace"');
    expect(screen.getByText('Within validity')).toBeInTheDocument();
    expect(screen.getByText('alg: HS256')).toBeInTheDocument();
  });

  it('explains malformed tokens', async () => {
    renderApp('/tools/jwt-decoder');

    fireEvent.change(await screen.findByRole('textbox', { name: 'Token' }), { target: { value: 'not-a-jwt' } });

    expect(screen.getByRole('alert')).toHaveTextContent('A JWT has three dot-separated parts.');
  });
});

describe('JWT signature verification', () => {
  const sign = async (secret: string) => {
    const enc = (v: unknown) => encodeBase64(JSON.stringify(v), true);
    const input = `${enc({ alg: 'HS256' })}.${enc({ sub: '1' })}`;
    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign'],
    );
    const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(input)));

    return `${input}.${bytesToBase64(mac).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
  };

  it('tells a valid signature from an invalid one', async () => {
    renderApp('/tools/jwt-decoder');

    fireEvent.change(await screen.findByRole('textbox', { name: 'Token' }), {
      target: { value: await sign('s3cret') },
    });
    const key = await screen.findByRole('textbox', { name: 'Key or secret' });

    fireEvent.change(key, { target: { value: 's3cret' } });
    expect(await screen.findByText('Signature valid')).toBeInTheDocument();

    fireEvent.change(key, { target: { value: 'wrong' } });
    expect(await screen.findByText('Signature invalid')).toBeInTheDocument();
  });
});

describe('Hash generator', () => {
  it('computes every digest of the input', async () => {
    renderApp('/tools/hash-generator');

    fireEvent.change(await screen.findByRole('textbox', { name: 'Text' }), { target: { value: 'abc' } });

    await waitFor(() => {
      expect(screen.getByLabelText('MD5')).toHaveTextContent('900150983cd24fb0d6963f7d28e17f72');
    });
    expect(screen.getByLabelText('SHA-256')).toHaveTextContent(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });
});

describe('URL encoder', () => {
  it('encodes and breaks down URLs', async () => {
    const user = userEvent.setup();
    renderApp('/tools/url-encoder');

    fireEvent.change(await screen.findByRole('textbox', { name: 'Input' }), {
      target: { value: 'https://example.com/a?q=a%20b' },
    });
    expect(screen.getByRole('textbox', { name: 'Output' })).toHaveValue('https%3A%2F%2Fexample.com%2Fa%3Fq%3Da%2520b');

    await user.click(screen.getByRole('radio', { name: 'Decode' }));
    const breakdown = screen.getByRole('region', { name: 'URL breakdown' });
    expect(within(breakdown).getByText('example.com')).toBeInTheDocument();
    expect(within(breakdown).getByText('a b')).toBeInTheDocument();
  });
});

describe('Timestamp converter', () => {
  it('converts Unix seconds', async () => {
    renderApp('/tools/timestamp-converter');

    fireEvent.change(await screen.findByRole('textbox', { name: 'Timestamp or date' }), {
      target: { value: '1709209800' },
    });

    expect(screen.getByLabelText('ISO 8601 (UTC)')).toHaveTextContent('2024-02-29T12:30:00.000Z');
    expect(screen.getByText('Read as Unix seconds.')).toBeInTheDocument();
  });
});

describe('Regex tester', () => {
  it('highlights matches and previews replacements', async () => {
    renderApp('/tools/regex-tester');

    expect(await screen.findByText('2 matches')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: 'Replacement' }), { target: { value: '<$<domain>>' } });

    await waitFor(() => {
      expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Result after replacement' }).value).toContain(
        'Contact: <example.com>, <navy.mil>',
      );
    });
  });

  it('reports invalid patterns', async () => {
    renderApp('/tools/regex-tester');

    fireEvent.change(await screen.findByRole('textbox', { name: 'Pattern' }), { target: { value: '(' } });

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid regular expression:');
  });
});

describe('Markdown preview', () => {
  it('renders markdown and never runs pasted HTML or unsafe links', async () => {
    renderApp('/tools/markdown-preview');

    fireEvent.change(await screen.findByRole('textbox', { name: 'Input' }), {
      target: {
        value:
          '# Hello\n\n<script>alert(1)</script> [bad](javascript:alert(1)) [ok](https://example.com)\n\n![x](https://t.test/p.gif)',
      },
    });

    const preview = screen.getByRole('article', { name: 'Preview' });

    expect(within(preview).getByRole('heading', { name: 'Hello' })).toBeInTheDocument();
    expect(preview.querySelector('script')).toBeNull();
    expect(preview).toHaveTextContent('<script>alert(1)</script>');
    expect(within(preview).getByRole('link', { name: 'ok' })).toHaveAttribute('rel', 'noopener noreferrer nofollow');
    expect(within(preview).queryByRole('link', { name: 'bad' })).toBeNull();
    expect(preview.querySelector('img')).toBeNull();
    expect(preview).toHaveTextContent('Image not loaded: x');
  });
});
