import { decodeJwt } from '_features/Tools/JwtDecoder/jwt';
import { decodeBase64Bytes } from '_utils/base64';

export type LayerKind = 'url' | 'base64' | 'hex' | 'gzip' | 'deflate' | 'jwt' | 'jsonString' | 'json';

export interface Layer {
  kind: LayerKind;
  /** Text after this layer (binary data is shown as hex). */
  output: string;
}

export interface Decoded {
  layers: Layer[];
  final: string;
  /** The last layer produced bytes that are not UTF-8 text. */
  binary: boolean;
}

export const MAX_LAYERS = 8;
const MAX_OUTPUT = 5_000_000;

const utf8 = new TextDecoder('utf-8', { fatal: true });

function toText(bytes: Uint8Array): string | null {
  try {
    const text = utf8.decode(bytes);

    // Control characters (other than whitespace) mean this is not really text.
    return Array.from(text).some((char) => {
      const code = char.charCodeAt(0);

      return code < 9 || (code > 13 && code < 32);
    })
      ? null
      : text;
  } catch {
    return null;
  }
}

export function hexDump(bytes: Uint8Array, limit = 256): string {
  const shown = Array.from(bytes.slice(0, limit), (byte) => byte.toString(16).padStart(2, '0'));
  const lines: string[] = [];

  for (let index = 0; index < shown.length; index += 16) {
    lines.push(shown.slice(index, index + 16).join(' '));
  }

  return lines.join('\n') + (bytes.length > limit ? `\n… (${String(bytes.length)} bytes)` : '');
}

async function inflate(bytes: Uint8Array, format: 'gzip' | 'deflate'): Promise<Uint8Array | null> {
  if (typeof DecompressionStream === 'undefined') {
    return null;
  }

  try {
    const stream = new DecompressionStream(format);
    const writer = stream.writable.getWriter();
    const reader = stream.readable.getReader();

    void writer.write(bytes as Uint8Array<ArrayBuffer>).catch(() => undefined);
    void writer.close().catch(() => undefined);

    const chunks: Uint8Array[] = [];
    let size = 0;

    for (;;) {
      const { done, value } = await reader.read();

      if (done) {
        break;
      }

      chunks.push(value);
      size += (value as Uint8Array).length;

      if (size > MAX_OUTPUT) {
        return null;
      }
    }

    const output = new Uint8Array(size);
    let offset = 0;

    for (const chunk of chunks) {
      output.set(chunk, offset);
      offset += chunk.length;
    }

    return output;
  } catch {
    return null;
  }
}

const isGzip = (bytes: Uint8Array): boolean => bytes[0] === 0x1f && bytes[1] === 0x8b;
/** zlib header: CMF 0x78 and a header checksum divisible by 31. */
const isZlib = (bytes: Uint8Array): boolean =>
  bytes[0] === 0x78 && bytes.length > 2 && ((bytes[0] << 8) | (bytes[1] ?? 0)) % 31 === 0;

function hexBytes(text: string): Uint8Array | null {
  const clean = text.replace(/^0x/i, '').replace(/[\s:]/g, '');

  if (clean.length < 8 || clean.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(clean)) {
    return null;
  }

  return Uint8Array.from(clean.match(/../g) ?? [], (pair) => parseInt(pair, 16));
}

function base64Bytes(text: string): Uint8Array | null {
  // Base64 may be wrapped on several lines, but never contains spaces; plain words would otherwise look like Base64.
  if (/[ \t]/.test(text.trim())) {
    return null;
  }

  const clean = text.replace(/\s+/g, '');
  const looksEncoded = /\d/.test(clean) || /[+/=_-]/.test(clean) || (/[a-z]/.test(clean) && /[A-Z]/.test(clean));
  const shapeOk = /^[A-Za-z0-9+/_-]+={0,2}$/.test(clean) && !/^[0-9a-f]+$/i.test(clean) && !/^\d+$/.test(clean);

  if (clean.length < 8 || !looksEncoded || !shapeOk) {
    return null;
  }

  const decoded = decodeBase64Bytes(clean);

  return decoded.ok && decoded.bytes.length > 0 ? decoded.bytes : null;
}

type Step = { kind: LayerKind; text?: string; bytes?: Uint8Array; done?: boolean };

/** One decoding step on text, or null when nothing applies. Order matters: the most specific formats come first. */
function stepText(text: string): Step | null {
  const trimmed = text.trim();

  if (/^[[{"]/.test(trimmed)) {
    try {
      const value: unknown = JSON.parse(trimmed);

      if (typeof value === 'string') {
        return { kind: 'jsonString', text: value };
      }

      return { kind: 'json', text: JSON.stringify(value, null, 2), done: true };
    } catch {
      // Not JSON: try the other decoders.
    }
  }

  const jwt = /^eyJ[\w-]+\.eyJ[\w-]+\.[\w-]*$/.test(trimmed) ? decodeJwt(trimmed) : null;

  if (jwt?.ok) {
    return { kind: 'jwt', text: JSON.stringify({ header: jwt.header, payload: jwt.payload }, null, 2), done: true };
  }

  if (/%[0-9A-Fa-f]{2}/.test(trimmed)) {
    try {
      const decoded = decodeURIComponent(trimmed.replace(/\+/g, ' '));

      if (decoded !== trimmed) {
        return { kind: 'url', text: decoded };
      }
    } catch {
      // Malformed escapes: leave it to the next decoders.
    }
  }

  const hex = hexBytes(trimmed);

  if (hex) {
    return { kind: 'hex', bytes: hex };
  }

  const base64 = base64Bytes(trimmed);

  return base64 ? { kind: 'base64', bytes: base64 } : null;
}

/** Peels encodings off `input` until nothing more applies (or MAX_LAYERS), recording every step. */
export async function decodeLayers(input: string): Promise<Decoded> {
  const layers: Layer[] = [];
  let current = input;

  while (layers.length < MAX_LAYERS) {
    const step = stepText(current);

    if (!step) {
      break;
    }

    if (step.text !== undefined) {
      layers.push({ kind: step.kind, output: step.text });
      current = step.text;

      if (step.done) {
        break;
      }
      continue;
    }

    let bytes = step.bytes ?? new Uint8Array();
    let kind = step.kind;

    // Compressed payloads are almost always wrapped in Base64 or hex: unwrap them in the same step chain.
    for (let guard = 0; guard < 3 && (isGzip(bytes) || isZlib(bytes)); guard += 1) {
      layers.push({ kind, output: hexDump(bytes) });
      const format = isGzip(bytes) ? 'gzip' : 'deflate';
      const inflated = await inflate(bytes, format);

      if (!inflated) {
        return { layers, final: hexDump(bytes), binary: true };
      }
      bytes = inflated;
      kind = format;
    }

    const text = toText(bytes);

    if (text === null) {
      layers.push({ kind, output: hexDump(bytes) });

      return { layers, final: hexDump(bytes), binary: true };
    }

    layers.push({ kind, output: text });
    current = text;
  }

  return { layers, final: current, binary: false };
}
