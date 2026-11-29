export const escapeFormats = ['html', 'javascript', 'json', 'unicode', 'regex', 'sql', 'csv', 'shell'] as const;
export type EscapeFormat = (typeof escapeFormats)[number];

export type EscapeResult = { ok: true; output: string } | { ok: false; error: string };

const htmlEntities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

const codeUnit = (char: string): string => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`;

function escapeHtml(input: string): string {
  return input.replace(/[&<>"']/g, (char) => htmlEntities[char] ?? char);
}

function unescapeHtml(input: string): string {
  const named: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' };

  return input.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, body: string) => {
    if (body.startsWith('#')) {
      const code = body.charAt(1).toLowerCase() === 'x' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);

      return Number.isInteger(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    }

    return named[body.toLowerCase()] ?? match;
  });
}

function escapeJavascript(input: string): string {
  return input.replace(/[\\'"`\n\r\t\b\f\v\u2028\u2029]|[^\x20-\x7e]/g, (char) => {
    const simple: Record<string, string> = {
      '\\': '\\\\',
      "'": "\\'",
      '"': '\\"',
      '`': '\\`',
      '\n': '\\n',
      '\r': '\\r',
      '\t': '\\t',
      '\b': '\\b',
      '\f': '\\f',
      '\v': '\\v',
    };

    return simple[char] ?? codeUnit(char);
  });
}

function unescapeJavascript(input: string): string {
  return input.replace(
    /\\(u\{([0-9a-f]+)\}|u([0-9a-f]{4})|x([0-9a-f]{2})|[\s\S])/gi,
    (_all, body: string, braced?: string, unit?: string, hex?: string) => {
      if (braced) {
        return String.fromCodePoint(parseInt(braced, 16));
      }
      if (unit) {
        return String.fromCharCode(parseInt(unit, 16));
      }
      if (hex) {
        return String.fromCharCode(parseInt(hex, 16));
      }

      const simple: Record<string, string> = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', v: '\v', '0': '\0' };

      return simple[body] ?? body;
    },
  );
}

function escapeUnicode(input: string): string {
  let output = '';

  for (let index = 0; index < input.length; index += 1) {
    const char = input.charAt(index);
    const code = input.charCodeAt(index);

    output += code > 0x7e || code < 0x20 ? codeUnit(char) : char;
  }

  return output;
}

const escapeRegex = (input: string): string => input.replace(/[.*+?^${}()|[\]\\/-]/g, '\\$&');
const unescapeRegex = (input: string): string => input.replace(/\\([.*+?^${}()|[\]\\/-])/g, '$1');

export function escapeText(input: string, format: EscapeFormat, direction: 'escape' | 'unescape'): EscapeResult {
  const escape = direction === 'escape';

  try {
    switch (format) {
      case 'html':
        return { ok: true, output: escape ? escapeHtml(input) : unescapeHtml(input) };
      case 'javascript':
        return { ok: true, output: escape ? escapeJavascript(input) : unescapeJavascript(input) };
      case 'unicode':
        return { ok: true, output: escape ? escapeUnicode(input) : unescapeJavascript(input) };
      case 'json':
        return {
          ok: true,
          output: escape
            ? JSON.stringify(input).slice(1, -1)
            : (JSON.parse(`"${input.replace(/\r?\n/g, '\\n')}"`) as string),
        };
      case 'regex':
        return { ok: true, output: escape ? escapeRegex(input) : unescapeRegex(input) };
      case 'sql':
        return { ok: true, output: escape ? input.replace(/'/g, "''") : input.replace(/''/g, "'") };
      case 'csv':
        return {
          ok: true,
          output: escape ? `"${input.replace(/"/g, '""')}"` : input.replace(/^"([\s\S]*)"$/, '$1').replace(/""/g, '"'),
        };
      case 'shell':
        return {
          ok: true,
          output: escape
            ? `'${input.replace(/'/g, `'\\''`)}'`
            : input.replace(/^'([\s\S]*)'$/, '$1').replace(/'\\''/g, "'"),
        };
    }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}
