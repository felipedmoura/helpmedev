import { format as formatSqlText, type SqlLanguage } from 'sql-formatter';

export type MarkupResult = { ok: true; output: string } | { ok: false; error: string };

export const sqlDialects = ['sql', 'mysql', 'postgresql', 'sqlite', 'mariadb', 'transactsql', 'plsql'] as const;
export type SqlDialect = (typeof sqlDialects)[number];

export function formatSql(input: string, dialect: SqlDialect, uppercase: boolean, indent = 2): MarkupResult {
  if (!input.trim()) {
    return { ok: true, output: '' };
  }

  try {
    return {
      ok: true,
      output: formatSqlText(input, {
        language: dialect as SqlLanguage,
        keywordCase: uppercase ? 'upper' : 'preserve',
        tabWidth: indent,
      }),
    };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}

const VOID_NO_CHILDREN = /^\s*$/;

function serialize(node: Node, depth: number, indent: string, lines: string[]): void {
  const pad = indent.repeat(depth);

  switch (node.nodeType) {
    case 1: {
      const element = node as Element;
      const attributes = Array.from(
        element.attributes,
        (attribute) =>
          ` ${attribute.name}="${attribute.value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')}"`,
      ).join('');
      const children = Array.from(element.childNodes).filter(
        (child) => child.nodeType !== 3 || !VOID_NO_CHILDREN.test(child.textContent ?? ''),
      );
      const onlyText = children.length === 1 && children[0]?.nodeType === 3;

      if (children.length === 0) {
        lines.push(`${pad}<${element.tagName}${attributes} />`);
      } else if (onlyText) {
        lines.push(
          `${pad}<${element.tagName}${attributes}>${escapeText(children[0]?.textContent?.trim() ?? '')}</${element.tagName}>`,
        );
      } else {
        lines.push(`${pad}<${element.tagName}${attributes}>`);
        children.forEach((child) => {
          serialize(child, depth + 1, indent, lines);
        });
        lines.push(`${pad}</${element.tagName}>`);
      }
      break;
    }
    case 3: {
      const text = (node.textContent ?? '').trim();

      if (text) {
        lines.push(pad + escapeText(text));
      }
      break;
    }
    case 4:
      lines.push(`${pad}<![CDATA[${node.textContent ?? ''}]]>`);
      break;
    case 8:
      lines.push(`${pad}<!--${node.textContent ?? ''}-->`);
      break;
  }
}

const escapeText = (value: string): string => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Pretty-prints (or minifies) XML using the browser's own parser; reports the parser's error otherwise. */
export function formatXml(input: string, mode: 'pretty' | 'minify', indentSize = 2): MarkupResult {
  if (!input.trim()) {
    return { ok: true, output: '' };
  }

  const document = new DOMParser().parseFromString(input, 'application/xml');
  const problem = document.getElementsByTagName('parsererror')[0];

  if (problem) {
    return { ok: false, error: problem.textContent.trim().split('\n').join(' ') };
  }

  const lines: string[] = [];
  const declaration = /^\s*(<\?xml[^>]*\?>)/.exec(input)?.[1];

  if (declaration) {
    lines.push(declaration);
  }

  Array.from(document.childNodes).forEach((node) => {
    serialize(node, 0, mode === 'pretty' ? ' '.repeat(indentSize) : '', lines);
  });

  return { ok: true, output: mode === 'pretty' ? lines.join('\n') : lines.map((line) => line.trim()).join('') };
}
