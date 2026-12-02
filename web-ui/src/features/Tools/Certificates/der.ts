/**
 * Minimal, strict DER reader and writer. Input is untrusted (users upload arbitrary files), so the reader is
 * bounds-checked everywhere, rejects indefinite lengths and non-minimal encodings, and caps depth and node count.
 */

export type DerErrorCode = 'truncated' | 'indefinite' | 'badLength' | 'tooDeep' | 'tooLarge' | 'trailing' | 'invalid';

export class DerError extends Error {
  constructor(readonly code: DerErrorCode) {
    super(code);
    this.name = 'DerError';
  }
}

export const MAX_DEPTH = 24;
export const MAX_NODES = 20_000;

export enum TagClass {
  Universal = 0,
  Application = 1,
  ContextSpecific = 2,
  Private = 3,
}

export const Tag = {
  Boolean: 1,
  Integer: 2,
  BitString: 3,
  OctetString: 4,
  Null: 5,
  Oid: 6,
  Utf8String: 12,
  Sequence: 16,
  Set: 17,
  NumericString: 18,
  PrintableString: 19,
  T61String: 20,
  Ia5String: 22,
  UtcTime: 23,
  GeneralizedTime: 24,
  VisibleString: 26,
  UniversalString: 28,
  BmpString: 30,
} as const;

export interface Asn1Node {
  tagClass: TagClass;
  constructed: boolean;
  tag: number;
  /** Offset of the first header byte in the parsed buffer. */
  offset: number;
  headerLength: number;
  /** Value bytes. */
  content: Uint8Array;
  /** Header and value bytes, i.e. the exact encoding of this node. */
  raw: Uint8Array;
  /** Parsed children of constructed nodes (empty for primitives). */
  children: Asn1Node[];
}

interface ParseState {
  nodes: number;
}

export function parseDer(bytes: Uint8Array): Asn1Node {
  const state: ParseState = { nodes: 0 };
  const node = readNode(bytes, 0, bytes.length, 0, state);

  if (node.offset + node.headerLength + node.content.length !== bytes.length) {
    throw new DerError('trailing');
  }

  return node;
}

/** Parses consecutive nodes until the buffer is consumed, as found inside constructed values. */
export function parseSequenceOf(bytes: Uint8Array): Asn1Node[] {
  const state: ParseState = { nodes: 0 };

  return readChildren(bytes, 0, bytes.length, 0, state);
}

function readChildren(bytes: Uint8Array, start: number, end: number, depth: number, state: ParseState): Asn1Node[] {
  const children: Asn1Node[] = [];
  let cursor = start;

  while (cursor < end) {
    const child = readNode(bytes, cursor, end, depth, state);

    children.push(child);
    cursor += child.headerLength + child.content.length;
  }

  return children;
}

function readNode(bytes: Uint8Array, offset: number, end: number, depth: number, state: ParseState): Asn1Node {
  if (depth > MAX_DEPTH) {
    throw new DerError('tooDeep');
  }

  if (++state.nodes > MAX_NODES) {
    throw new DerError('tooLarge');
  }

  let cursor = offset;
  const first = byteAt(bytes, cursor++, end);
  const tagClass =
    [TagClass.Universal, TagClass.Application, TagClass.ContextSpecific, TagClass.Private][first >> 6] ??
    TagClass.Universal;
  const constructed = (first & 0x20) !== 0;
  let tag = first & 0x1f;

  if (tag === 0x1f) {
    tag = 0;

    for (let i = 0; ; i++) {
      const next = byteAt(bytes, cursor++, end);

      // Up to 4 bytes of 7 bits keeps the tag inside a safe integer; a leading 0x80 is a non-minimal encoding.
      if (i === 4 || (i === 0 && next === 0x80)) {
        throw new DerError('badLength');
      }

      tag = tag * 128 + (next & 0x7f);

      if ((next & 0x80) === 0) {
        break;
      }
    }
  }

  const lengthByte = byteAt(bytes, cursor++, end);
  let length: number;

  if (lengthByte < 0x80) {
    length = lengthByte;
  } else if (lengthByte === 0x80) {
    throw new DerError('indefinite');
  } else {
    const count = lengthByte & 0x7f;

    // Four length bytes (4 GiB) is far beyond anything we accept, and 0xff is reserved.
    if (count > 4 || lengthByte === 0xff) {
      throw new DerError('badLength');
    }

    length = 0;

    for (let i = 0; i < count; i++) {
      const next = byteAt(bytes, cursor++, end);

      if (i === 0 && next === 0) {
        throw new DerError('badLength');
      }

      length = length * 256 + next;
    }

    if (length < 0x80) {
      throw new DerError('badLength');
    }
  }

  const contentStart = cursor;

  if (length > end - contentStart) {
    throw new DerError('truncated');
  }

  const content = bytes.subarray(contentStart, contentStart + length);
  const node: Asn1Node = {
    tagClass,
    constructed,
    tag,
    offset,
    headerLength: contentStart - offset,
    content,
    raw: bytes.subarray(offset, contentStart + length),
    children: [],
  };

  if (constructed) {
    node.children = readChildren(bytes, contentStart, contentStart + length, depth + 1, state);
  }

  return node;
}

function byteAt(bytes: Uint8Array, index: number, end: number): number {
  const value = index < end ? bytes[index] : undefined;

  if (value === undefined) {
    throw new DerError('truncated');
  }

  return value;
}

export function isUniversal(node: Asn1Node, tag: number): boolean {
  return node.tagClass === TagClass.Universal && node.tag === tag;
}

export function isContext(node: Asn1Node, tag: number): boolean {
  return node.tagClass === TagClass.ContextSpecific && node.tag === tag;
}

/** Decodes an OBJECT IDENTIFIER into dotted form. */
export function decodeOid(content: Uint8Array): string {
  if (content.length === 0) {
    throw new DerError('invalid');
  }

  const parts: string[] = [];
  let value = 0n;

  for (const [index, byte] of content.entries()) {
    value = (value << 7n) | BigInt(byte & 0x7f);

    if ((byte & 0x80) === 0) {
      if (parts.length === 0) {
        const first = value < 40n ? 0n : value < 80n ? 1n : 2n;

        parts.push(String(first), String(value - first * 40n));
      } else {
        parts.push(String(value));
      }

      value = 0n;
    } else if (index === content.length - 1) {
      throw new DerError('truncated');
    }
  }

  return parts.join('.');
}

/** Unsigned magnitude of an INTEGER, with the sign-padding zero removed. */
export function integerBytes(content: Uint8Array): Uint8Array {
  return content.length > 1 && content[0] === 0 ? content.subarray(1) : content;
}

export function integerToBigInt(content: Uint8Array): bigint {
  let value = 0n;

  for (const byte of content) {
    value = (value << 8n) | BigInt(byte);
  }

  // Two's complement: a set high bit means negative.
  if (content.length > 0 && ((content[0] ?? 0) & 0x80) !== 0) {
    value -= 1n << BigInt(content.length * 8);
  }

  return value;
}

export function bitLength(unsigned: Uint8Array): number {
  const bytes = integerBytes(unsigned);
  const first = bytes[0];

  if (first === undefined || first === 0) {
    return 0;
  }

  return (bytes.length - 1) * 8 + (32 - Math.clz32(first));
}

/** BIT STRING value without its unused-bits byte. Only whole-byte strings are accepted (keys, signatures). */
export function bitStringBytes(content: Uint8Array): Uint8Array {
  if (content.length === 0 || content[0] !== 0) {
    throw new DerError('invalid');
  }

  return content.subarray(1);
}

/** Named bits of a BIT STRING (key usage), index 0 being the most significant bit of the first byte. */
export function bitStringFlags(content: Uint8Array): boolean[] {
  const unused = content[0] ?? 0;

  if (content.length === 0 || unused > 7) {
    throw new DerError('invalid');
  }

  const flags: boolean[] = [];

  for (const byte of content.subarray(1)) {
    for (let bit = 7; bit >= 0; bit--) {
      flags.push(((byte >> bit) & 1) === 1);
    }
  }

  return flags.slice(0, Math.max(0, flags.length - unused));
}

const latin1 = new TextDecoder('latin1');
const utf8 = new TextDecoder('utf-8', { fatal: false });

/** Decodes the character string types used in certificates. Control characters are dropped so values are safe to show. */
export function decodeString(node: Asn1Node): string {
  let text: string;

  switch (node.tag) {
    case Tag.BmpString: {
      const chars: string[] = [];

      for (let i = 0; i + 1 < node.content.length; i += 2) {
        chars.push(String.fromCharCode(((node.content[i] ?? 0) << 8) | (node.content[i + 1] ?? 0)));
      }

      text = chars.join('');

      break;
    }
    case Tag.UniversalString: {
      const chars: string[] = [];

      for (let i = 0; i + 3 < node.content.length; i += 4) {
        const point =
          ((node.content[i] ?? 0) << 24) |
          ((node.content[i + 1] ?? 0) << 16) |
          ((node.content[i + 2] ?? 0) << 8) |
          (node.content[i + 3] ?? 0);

        chars.push(point >= 0 && point <= 0x10ffff ? String.fromCodePoint(point) : '�');
      }

      text = chars.join('');

      break;
    }
    case Tag.T61String:
    case Tag.Ia5String:
    case Tag.PrintableString:
    case Tag.NumericString:
    case Tag.VisibleString:
      text = latin1.decode(node.content);

      break;
    default:
      text = utf8.decode(node.content);
  }

  // eslint-disable-next-line no-control-regex
  return text.replace(/[\u0000-\u001f\u007f-\u009f]/g, '');
}

export function isStringNode(node: Asn1Node): boolean {
  return (
    node.tagClass === TagClass.Universal &&
    [
      Tag.Utf8String,
      Tag.NumericString,
      Tag.PrintableString,
      Tag.T61String,
      Tag.Ia5String,
      Tag.VisibleString,
      Tag.UniversalString,
      Tag.BmpString,
    ].includes(node.tag as never)
  );
}

/** UTCTime (YYMMDDHHMMSSZ, 1950–2049) and GeneralizedTime (YYYYMMDDHHMMSSZ). Returns null when malformed. */
export function decodeTime(node: Asn1Node): Date | null {
  const text = latin1.decode(node.content);
  const match =
    node.tag === Tag.UtcTime
      ? /^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?Z$/.exec(text)
      : node.tag === Tag.GeneralizedTime
        ? /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(?:\.\d+)?Z$/.exec(text)
        : null;

  if (!match) {
    return null;
  }

  const [, yy = '', mo = '', dd = '', hh = '', mi = '', ss = '0'] = match;
  let year = Number(yy);

  if (node.tag === Tag.UtcTime) {
    year += year >= 50 ? 1900 : 2000;
  }

  const date = new Date(Date.UTC(year, Number(mo) - 1, Number(dd), Number(hh), Number(mi), Number(ss)));

  // Date.UTC rolls invalid fields over (month 13, day 40); reject them instead.
  return date.getUTCMonth() === Number(mo) - 1 && date.getUTCDate() === Number(dd) ? date : null;
}

// ---- Writer (used to rebuild SubjectPublicKeyInfo from private keys) ----

function encodeLength(length: number): number[] {
  if (length < 0x80) {
    return [length];
  }

  const bytes: number[] = [];

  for (let value = length; value > 0; value = Math.floor(value / 256)) {
    bytes.unshift(value % 256);
  }

  return [0x80 | bytes.length, ...bytes];
}

export function encodeTlv(tag: number, content: Uint8Array | readonly number[]): Uint8Array {
  const body = content instanceof Uint8Array ? content : Uint8Array.from(content);
  const header = [tag, ...encodeLength(body.length)];
  const out = new Uint8Array(header.length + body.length);

  out.set(header, 0);
  out.set(body, header.length);

  return out;
}

export function concatBytes(...parts: readonly Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;

  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }

  return out;
}

export function encodeOid(oid: string): Uint8Array {
  const arcs = oid.split('.').map((arc) => BigInt(arc));
  const [first = 0n, second = 0n, ...rest] = arcs;
  const out: number[] = [];

  for (const arc of [first * 40n + second, ...rest]) {
    const chunk: number[] = [Number(arc & 0x7fn)];

    for (let value = arc >> 7n; value > 0n; value >>= 7n) {
      chunk.unshift(Number(value & 0x7fn) | 0x80);
    }

    out.push(...chunk);
  }

  return encodeTlv(0x06, out);
}

export function encodeUnsignedInteger(unsigned: Uint8Array): Uint8Array {
  const magnitude = integerBytes(unsigned);
  const needsPad = ((magnitude[0] ?? 0) & 0x80) !== 0;

  return encodeTlv(0x02, needsPad ? concatBytes(Uint8Array.of(0), magnitude) : magnitude);
}
