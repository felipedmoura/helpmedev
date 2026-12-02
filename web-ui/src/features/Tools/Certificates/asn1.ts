import {
  bitStringBytes,
  decodeOid,
  decodeString,
  decodeTime,
  integerToBigInt,
  isStringNode,
  parseDer,
  Tag,
  TagClass,
  type Asn1Node,
} from './der';
import { describeOid } from './oids';
import { toHex } from './pem';

const tagNames: Record<number, string> = {
  [Tag.Boolean]: 'BOOLEAN',
  [Tag.Integer]: 'INTEGER',
  [Tag.BitString]: 'BIT STRING',
  [Tag.OctetString]: 'OCTET STRING',
  [Tag.Null]: 'NULL',
  [Tag.Oid]: 'OBJECT IDENTIFIER',
  [Tag.Utf8String]: 'UTF8String',
  [Tag.Sequence]: 'SEQUENCE',
  [Tag.Set]: 'SET',
  [Tag.NumericString]: 'NumericString',
  [Tag.PrintableString]: 'PrintableString',
  [Tag.T61String]: 'T61String',
  [Tag.Ia5String]: 'IA5String',
  [Tag.UtcTime]: 'UTCTime',
  [Tag.GeneralizedTime]: 'GeneralizedTime',
  [Tag.VisibleString]: 'VisibleString',
  [Tag.UniversalString]: 'UniversalString',
  [Tag.BmpString]: 'BMPString',
  10: 'ENUMERATED',
};

const MAX_LINES = 5000;
const HEX_PREVIEW = 24;

export function tagLabel(node: Asn1Node): string {
  switch (node.tagClass) {
    case TagClass.Universal:
      return tagNames[node.tag] ?? `UNIVERSAL ${String(node.tag)}`;
    case TagClass.Application:
      return `[APPLICATION ${String(node.tag)}]`;
    case TagClass.ContextSpecific:
      return `[${String(node.tag)}]`;
    default:
      return `[PRIVATE ${String(node.tag)}]`;
  }
}

function hexPreview(bytes: Uint8Array): string {
  return bytes.length <= HEX_PREVIEW
    ? toHex(bytes)
    : `${toHex(bytes.subarray(0, HEX_PREVIEW))}… (${String(bytes.length)} bytes)`;
}

/** An OCTET STRING or BIT STRING that holds a complete DER structure is shown expanded, like `openssl asn1parse -strparse`. */
function embedded(node: Asn1Node): Asn1Node | null {
  let inner: Uint8Array;

  try {
    inner = node.tag === Tag.BitString ? bitStringBytes(node.content) : node.content;

    if ((inner[0] ?? 0) !== 0x30 || inner.length < 2) {
      return null;
    }

    return parseDer(inner);
  } catch {
    return null;
  }
}

function describeValue(node: Asn1Node): string {
  if (node.tagClass !== TagClass.Universal) {
    return node.constructed ? '' : hexPreview(node.content);
  }

  switch (node.tag) {
    case Tag.Boolean:
      return (node.content[0] ?? 0) === 0 ? 'FALSE' : 'TRUE';
    case Tag.Integer:
    case 10:
      return node.content.length <= 8 ? integerToBigInt(node.content).toString() : `0x${hexPreview(node.content)}`;
    case Tag.Oid:
      return describeOid(decodeOid(node.content));
    case Tag.UtcTime:
    case Tag.GeneralizedTime:
      return decodeTime(node)?.toISOString() ?? hexPreview(node.content);
    case Tag.Null:
      return '';
    default:
      if (isStringNode(node)) {
        return JSON.stringify(decodeString(node));
      }

      return node.constructed ? '' : hexPreview(node.content);
  }
}

/** Indented, human-readable tree of a DER structure. Output is plain text, bounded in size. */
export function dumpAsn1(root: Asn1Node): string {
  const lines: string[] = [];

  const visit = (node: Asn1Node, depth: number): void => {
    if (lines.length >= MAX_LINES) {
      return;
    }

    const nested = node.constructed ? null : embedded(node);
    const value = nested ? '' : describeValue(node);
    const length = String(node.content.length).padStart(4, ' ');

    lines.push(`${'  '.repeat(depth)}${tagLabel(node)}${value ? ` ${value}` : ''}  (${length} B)`);

    for (const child of nested ? [nested] : node.children) {
      visit(child, depth + 1);
    }
  };

  visit(root, 0);

  if (lines.length >= MAX_LINES) {
    lines.push('…');
  }

  return lines.join('\n');
}
