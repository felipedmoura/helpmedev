/**
 * A small, safe Markdown parser (CommonMark + the GitHub extras people actually paste: tables, task lists,
 * strikethrough, autolinks). It produces a tree, never HTML: the preview renders that tree as React elements, so
 * raw HTML in the input is shown as text and nothing pasted can run code. Unsafe link targets lose their link.
 */

export type Inline =
  | { type: 'text'; value: string }
  | { type: 'code'; value: string }
  | { type: 'em' | 'strong' | 'del'; children: Inline[] }
  | { type: 'link'; href: string; children: Inline[] }
  | { type: 'image'; alt: string; src: string }
  | { type: 'br' };

export type Align = 'left' | 'center' | 'right' | null;

export interface ListItem {
  /** Set for GitHub task list items ("- [ ]" / "- [x]"). */
  checked: boolean | null;
  blocks: Block[];
}

export type Block =
  | { type: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6; children: Inline[] }
  | { type: 'paragraph'; children: Inline[] }
  | { type: 'code'; language: string; value: string }
  | { type: 'quote'; blocks: Block[] }
  | { type: 'list'; ordered: boolean; start: number; loose: boolean; items: ListItem[] }
  | { type: 'rule' }
  | { type: 'table'; align: Align[]; head: Inline[][]; rows: Inline[][][] };

type References = Map<string, string>;

const LINK_SCHEMES = new Set(['http:', 'https:', 'mailto:']);
const DATA_IMAGE = /^data:image\/(?:png|jpe?g|gif|webp);base64,[a-z0-9+/=]+$/i;

/** Returns the target when it is safe to link to (http, https, mailto), otherwise `null`. */
export function safeLink(target: string): string | null {
  // Browsers ignore tabs, newlines and control characters inside a scheme ("java\tscript:"), so strip them first.
  // eslint-disable-next-line no-control-regex
  const cleaned = target.replace(/[\u0000-\u0020\u007f-\u009f]/g, '');

  try {
    const url = new URL(cleaned);

    return LINK_SCHEMES.has(url.protocol) ? cleaned : null;
  } catch {
    return null;
  }
}

/** Only small embedded images are ever displayed; remote ones are not fetched (no tracking pixels). */
export function safeImage(target: string): string | null {
  const cleaned = target.trim();

  return DATA_IMAGE.test(cleaned) ? cleaned : null;
}

export function parseMarkdown(source: string): Block[] {
  const lines = source.replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n');
  const references: References = new Map();
  const body = lines.filter((line) => {
    const match = /^ {0,3}\[([^\]]+)\]:\s*<?([^\s>]+)>?(?:\s+(?:"[^"]*"|'[^']*'|\([^)]*\)))?\s*$/.exec(line);

    if (match?.[1] && match[2]) {
      references.set(match[1].toLowerCase(), match[2]);

      return false;
    }

    return true;
  });

  return parseBlocks(body, references);
}

const FENCE = /^ {0,3}(`{3,}|~{3,})\s*([^`\s]*)[^`]*$/;
const HEADING = /^ {0,3}(#{1,6})(?:\s+(.*?))?(?:\s+#+)?\s*$/;
const RULE = /^ {0,3}([-*_])(?: *\1){2,} *$/;
const QUOTE = /^ {0,3}> ?(.*)$/;
const BULLET = /^( {0,3})([-*+])( +)(.*)$/;
const ORDERED = /^( {0,3})(\d{1,9})([.)])( +)(.*)$/;
const DELIMITER = /^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/;

const isBlank = (line: string) => line.trim() === '';

function startsBlock(line: string, next: string | undefined): boolean {
  return (
    FENCE.test(line) ||
    HEADING.test(line) ||
    RULE.test(line) ||
    QUOTE.test(line) ||
    BULLET.test(line) ||
    ORDERED.test(line) ||
    isTableStart(line, next)
  );
}

function isTableStart(line: string, next: string | undefined): boolean {
  return line.includes('|') && next !== undefined && next.includes('-') && DELIMITER.test(next) && next.includes('|');
}

/** Deeper nesting (quotes inside quotes, lists inside lists…) is kept as plain text, so hostile input cannot overflow the stack. */
const MAX_DEPTH = 12;
/** How far an emphasis opener looks for its closer, which keeps unmatched markers from making parsing quadratic. */
const EMPHASIS_WINDOW = 1000;

function parseBlocks(lines: string[], references: References, depth = 0): Block[] {
  if (depth > MAX_DEPTH) {
    return [{ type: 'paragraph', children: [{ type: 'text', value: lines.join('\n') }] }];
  }

  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i] ?? '';

    if (isBlank(line)) {
      i += 1;
      continue;
    }

    const fence = FENCE.exec(line);

    if (fence?.[1]) {
      const marker = fence[1];
      const indent = /^ */.exec(line)?.[0].length ?? 0;
      const content: string[] = [];

      i += 1;
      while (
        i < lines.length &&
        !new RegExp(`^ {0,3}${marker[0] === '`' ? '`' : '~'}{${marker.length},}\\s*$`).test(lines[i] ?? '')
      ) {
        content.push((lines[i] ?? '').replace(new RegExp(`^ {0,${indent}}`), ''));
        i += 1;
      }
      i += 1; // closing fence (an unclosed fence runs to the end of the document)
      blocks.push({ type: 'code', language: fence[2] ?? '', value: content.join('\n') });
      continue;
    }

    const heading = HEADING.exec(line);

    if (heading?.[1]) {
      blocks.push({
        type: 'heading',
        level: heading[1].length as 1 | 2 | 3 | 4 | 5 | 6,
        children: parseInline(heading[2] ?? '', references),
      });
      i += 1;
      continue;
    }

    if (RULE.test(line)) {
      blocks.push({ type: 'rule' });
      i += 1;
      continue;
    }

    if (QUOTE.test(line)) {
      const inner: string[] = [];

      while (i < lines.length) {
        const current = lines[i] ?? '';
        const match = QUOTE.exec(current);

        if (match) {
          inner.push(match[1] ?? '');
        } else if (isBlank(current) || startsBlock(current, lines[i + 1])) {
          break;
        } else {
          inner.push(current); // lazy continuation of the quoted paragraph
        }
        i += 1;
      }
      blocks.push({ type: 'quote', blocks: parseBlocks(inner, references, depth + 1) });
      continue;
    }

    if (BULLET.test(line) || ORDERED.test(line)) {
      const list = parseList(lines, i, references, depth);

      blocks.push(list.block);
      i = list.next;
      continue;
    }

    if (isTableStart(line, lines[i + 1])) {
      const table = parseTable(lines, i, references);

      blocks.push(table.block);
      i = table.next;
      continue;
    }

    if (/^ {4}/.test(line)) {
      const content: string[] = [];

      while (
        i < lines.length &&
        (/^ {4}/.test(lines[i] ?? '') || (isBlank(lines[i] ?? '') && /^ {4}/.test(lines[i + 1] ?? '')))
      ) {
        content.push((lines[i] ?? '').slice(4));
        i += 1;
      }
      blocks.push({ type: 'code', language: '', value: content.join('\n') });
      continue;
    }

    const paragraph: string[] = [];

    while (i < lines.length && !isBlank(lines[i] ?? '')) {
      const current = lines[i] ?? '';

      if (paragraph.length > 0 && /^ {0,3}(=+|-+) *$/.test(current)) {
        // Setext heading: the paragraph so far is the heading text.
        blocks.push({
          type: 'heading',
          level: current.trim().startsWith('=') ? 1 : 2,
          children: parseInline(paragraph.join('\n'), references),
        });
        paragraph.length = 0;
        i += 1;
        break;
      }
      if (paragraph.length > 0 && startsBlock(current, lines[i + 1])) {
        break;
      }
      paragraph.push(current.replace(/^ +/, ''));
      i += 1;
    }

    if (paragraph.length > 0) {
      blocks.push({ type: 'paragraph', children: parseInline(paragraph.join('\n'), references) });
    }
  }

  return blocks;
}

function parseList(
  lines: string[],
  from: number,
  references: References,
  depth: number,
): { block: Block; next: number } {
  const first = lines[from] ?? '';
  const orderedMatch = ORDERED.exec(first);
  const ordered = orderedMatch !== null;
  const marker = ordered ? (orderedMatch[3] ?? '.') : (BULLET.exec(first)?.[2] ?? '-');
  const items: ListItem[] = [];
  let loose = false;
  let i = from;

  while (i < lines.length) {
    const line = lines[i] ?? '';
    const bullet = BULLET.exec(line);
    const number = ORDERED.exec(line);
    const match = ordered ? number : bullet;
    const sameKind = match !== null && (ordered ? number?.[3] === marker : bullet?.[2] === marker);

    if (!sameKind || RULE.test(line)) {
      break;
    }

    const indent = (match[1] ?? '').length;
    const markerWidth = ordered ? (match[2] ?? '').length + 1 : 1;
    const spaces = ordered ? (match[4] ?? ' ').length : (match[3] ?? ' ').length;
    const contentIndent = indent + markerWidth + (spaces > 4 ? 1 : spaces);
    const content: string[] = [ordered ? (match[5] ?? '') : (match[4] ?? '')];

    i += 1;
    while (i < lines.length) {
      const current = lines[i] ?? '';

      if (isBlank(current)) {
        const following = lines[i + 1];

        if (following !== undefined && !isBlank(following) && leadingSpaces(following) >= contentIndent) {
          content.push('');
          i += 1;
          continue;
        }
        break;
      }
      if (leadingSpaces(current) >= contentIndent) {
        content.push(current.slice(contentIndent));
      } else if (!startsBlock(current, lines[i + 1]) && content[content.length - 1] !== '') {
        content.push(current.trim()); // lazy continuation
      } else {
        break;
      }
      i += 1;
    }

    if (content.includes('') && content.some((entry, index) => entry === '' && index < content.length - 1)) {
      loose = true;
    }

    const task = /^\[([ xX])\]\s+/.exec(content[0] ?? '');

    if (task) {
      content[0] = (content[0] ?? '').slice(task[0].length);
    }
    items.push({ checked: task ? task[1] !== ' ' : null, blocks: parseBlocks(content, references, depth + 1) });

    // A blank line between two items makes the list loose.
    if (isBlank(lines[i] ?? '') && i + 1 < lines.length && (ordered ? ORDERED : BULLET).test(lines[i + 1] ?? '')) {
      loose = true;
      i += 1;
    }
  }

  return {
    block: { type: 'list', ordered, start: ordered ? Number(orderedMatch[2]) : 1, loose, items },
    next: i,
  };
}

const leadingSpaces = (line: string) => /^ */.exec(line)?.[0].length ?? 0;

function splitRow(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  const trimmed = line.trim().replace(/^\|/, '');

  for (let index = 0; index < trimmed.length; index += 1) {
    const char = trimmed[index] ?? '';

    if (char === '\\' && trimmed[index + 1] === '|') {
      current += '|';
      index += 1;
    } else if (char === '|') {
      cells.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }

  if (current.trim() !== '' || !trimmed.endsWith('|')) {
    cells.push(current.trim());
  }

  return cells;
}

function parseTable(lines: string[], from: number, references: References): { block: Block; next: number } {
  const head = splitRow(lines[from] ?? '');
  const align = splitRow(lines[from + 1] ?? '').map((cell): Align => {
    const left = cell.startsWith(':');
    const right = cell.endsWith(':');

    return left && right ? 'center' : right ? 'right' : left ? 'left' : null;
  });
  const rows: Inline[][][] = [];
  let i = from + 2;

  while (i < lines.length && !isBlank(lines[i] ?? '') && !startsBlock(lines[i] ?? '', undefined)) {
    const cells = splitRow(lines[i] ?? '');

    rows.push(head.map((_, index) => parseInline(cells[index] ?? '', references)));
    i += 1;
  }

  return {
    block: {
      type: 'table',
      align: head.map((_, index) => align[index] ?? null),
      head: head.map((cell) => parseInline(cell, references)),
      rows,
    },
    next: i,
  };
}

const ESCAPABLE = '\\`*_{}[]()#+-.!|~<>"\'&/:=^$%@,;?';

export function parseInline(source: string, references: References = new Map(), depth = 0): Inline[] {
  if (depth > MAX_DEPTH) {
    return [{ type: 'text', value: source }];
  }

  const out: Inline[] = [];
  let text = '';
  let i = 0;

  const flush = () => {
    if (text) {
      out.push({ type: 'text', value: text });
      text = '';
    }
  };

  while (i < source.length) {
    const char = source[i] ?? '';
    const rest = source.slice(i);

    if (char === '\\') {
      const next = source[i + 1];

      if (next === '\n') {
        flush();
        out.push({ type: 'br' });
        i += 2;
      } else if (next !== undefined && ESCAPABLE.includes(next)) {
        text += next;
        i += 2;
      } else {
        text += char;
        i += 1;
      }
      continue;
    }

    if (char === '\n') {
      if (/ {2,}$/.test(text)) {
        text = text.replace(/ +$/, '');
        flush();
        out.push({ type: 'br' });
      } else {
        text = text.replace(/ +$/, '') + '\n';
      }
      i += 1;
      continue;
    }

    if (char === '`') {
      const run = /^`+/.exec(rest)?.[0] ?? '`';
      const close = source.indexOf(run, i + run.length);
      // The closing run must be exactly as long as the opening one.
      let end = close;

      while (end !== -1 && source[end + run.length] === '`') {
        end = source.indexOf(run, end + run.length + 1);
      }

      if (end !== -1) {
        flush();
        const raw = source.slice(i + run.length, end).replace(/\n/g, ' ');
        out.push({ type: 'code', value: /^ .* $/.test(raw) && raw.trim() !== '' ? raw.slice(1, -1) : raw });
        i = end + run.length;
        continue;
      }
      text += run;
      i += run.length;
      continue;
    }

    if (char === '!' && source[i + 1] === '[') {
      const link = readLink(source, i + 1, references);

      if (link) {
        flush();
        out.push({ type: 'image', alt: plainText(parseInline(link.label, references, depth + 1)), src: link.target });
        i = link.end;
        continue;
      }
    }

    if (char === '[') {
      const link = readLink(source, i, references);

      if (link) {
        flush();
        const children = parseInline(link.label, references, depth + 1);
        const href = safeLink(link.target);

        // An unsafe target keeps the words but drops the link.
        if (href) {
          out.push({ type: 'link', href, children });
        } else {
          out.push(...children);
        }
        i = link.end;
        continue;
      }
    }

    if (char === '<') {
      const auto = /^<((?:https?:\/\/|mailto:)[^\s<>]+)>/i.exec(rest);

      if (auto?.[1]) {
        flush();
        const href = safeLink(auto[1]);

        out.push(
          href
            ? { type: 'link', href, children: [{ type: 'text', value: auto[1] }] }
            : { type: 'text', value: auto[0] },
        );
        i += auto[0].length;
        continue;
      }
    }

    if (char === 'h' && /^https?:\/\//i.test(rest) && !/[A-Za-z0-9]$/.test(text)) {
      const bare = /^https?:\/\/[^\s<]+/i.exec(rest)?.[0] ?? '';
      const url = bare.replace(/[.,;:!?'")\]*_~]+$/, '');
      const href = safeLink(url);

      if (href) {
        flush();
        out.push({ type: 'link', href, children: [{ type: 'text', value: url }] });
        i += url.length;
        continue;
      }
    }

    const emphasis = readEmphasis(source, i, references, depth);

    if (emphasis) {
      flush();
      out.push(emphasis.node);
      i = emphasis.end;
      continue;
    }

    text += char;
    i += 1;
  }

  flush();

  return out;
}

function readEmphasis(
  source: string,
  at: number,
  references: References,
  depth: number,
): { node: Inline; end: number } | null {
  const delimiters: [string, 'strong' | 'em' | 'del'][] = [
    ['***', 'strong'],
    ['**', 'strong'],
    ['__', 'strong'],
    ['~~', 'del'],
    ['*', 'em'],
    ['_', 'em'],
  ];

  for (const [delimiter, type] of delimiters) {
    if (!source.startsWith(delimiter, at)) {
      continue;
    }

    const underscore = delimiter.startsWith('_');
    const before = source[at - 1] ?? ' ';
    const after = source[at + delimiter.length] ?? ' ';

    // Opening must be followed by non-space; "snake_case_name" must not become emphasis.
    if (/\s/.test(after) || (underscore && /[A-Za-z0-9]/.test(before))) {
      continue;
    }

    let search = at + delimiter.length;
    const limit = at + EMPHASIS_WINDOW;

    while (search < source.length) {
      const close = source.indexOf(delimiter, search);

      if (close === -1 || close > limit) {
        break;
      }

      const beforeClose = source[close - 1] ?? ' ';
      const afterClose = source[close + delimiter.length] ?? ' ';
      const escaped = beforeClose === '\\';
      const longer =
        !underscore && delimiter.length === 1 && (afterClose === delimiter || source[close - 1] === delimiter);

      if (
        close > at + delimiter.length &&
        !/\s/.test(beforeClose) &&
        !escaped &&
        !longer &&
        !(underscore && /[A-Za-z0-9]/.test(afterClose))
      ) {
        const inner = parseInline(source.slice(at + delimiter.length, close), references, depth + 1);
        const node: Inline =
          delimiter === '***'
            ? { type: 'strong', children: [{ type: 'em', children: inner }] }
            : { type, children: inner };

        return { node, end: close + delimiter.length };
      }
      search = close + 1;
    }
  }

  return null;
}

function readLink(
  source: string,
  at: number,
  references: References,
): { label: string; target: string; end: number } | null {
  // Find the matching "]" (nesting allowed, backslash escapes skipped).
  let depth = 0;
  let close = -1;

  for (let index = at; index < source.length; index += 1) {
    const char = source[index];

    if (char === '\\') {
      index += 1;
    } else if (char === '[') {
      depth += 1;
    } else if (char === ']') {
      depth -= 1;
      if (depth === 0) {
        close = index;
        break;
      }
    }
  }

  if (close === -1) {
    return null;
  }

  const label = source.slice(at + 1, close);
  const inline = /^\(\s*(<[^>]*>|[^\s()]*(?:\([^\s()]*\)[^\s()]*)*)(?:\s+(?:"[^"]*"|'[^']*'))?\s*\)/.exec(
    source.slice(close + 1),
  );

  if (inline) {
    return { label, target: (inline[1] ?? '').replace(/^<|>$/g, ''), end: close + 1 + inline[0].length };
  }

  const reference = /^\[([^\]]*)\]/.exec(source.slice(close + 1));
  const key = (reference ? reference[1] || label : label).toLowerCase();
  const target = references.get(key);

  if (target !== undefined) {
    return { label, target, end: close + 1 + (reference?.[0].length ?? 0) };
  }

  return null;
}

export function plainText(nodes: Inline[]): string {
  return nodes
    .map((node) => {
      switch (node.type) {
        case 'text':
        case 'code':
          return node.value;
        case 'image':
          return node.alt;
        case 'br':
          return ' ';
        default:
          return plainText(node.children);
      }
    })
    .join('');
}
