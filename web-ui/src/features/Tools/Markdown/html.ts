import { parseMarkdown, safeImage, safeLink, type Block, type Inline } from './markdown';

const escapeMap: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export const escapeHtml = (value: string): string => value.replace(/[&<>"']/g, (char) => escapeMap[char] ?? char);

/** Image sources allowed in the exported HTML: embedded images and plain http(s) URLs (no scripts, no other schemes). */
function exportableImage(target: string): string | null {
  return safeImage(target) ?? (/^https?:\/\//i.test(target.trim()) ? safeLink(target) : null);
}

function inline(nodes: Inline[]): string {
  return nodes
    .map((node) => {
      switch (node.type) {
        case 'text':
          return escapeHtml(node.value);
        case 'code':
          return `<code>${escapeHtml(node.value)}</code>`;
        case 'em':
        case 'strong':
        case 'del': {
          const tag = node.type;

          return `<${tag}>${inline(node.children)}</${tag}>`;
        }
        case 'br':
          return '<br>';
        case 'link':
          return `<a href="${escapeHtml(node.href)}" rel="noopener noreferrer nofollow">${inline(node.children)}</a>`;
        case 'image': {
          const src = exportableImage(node.src);

          return src ? `<img src="${escapeHtml(src)}" alt="${escapeHtml(node.alt)}">` : escapeHtml(node.alt);
        }
      }
    })
    .join('');
}

function blocks(nodes: Block[], tight = false): string {
  return nodes
    .map((block) => {
      switch (block.type) {
        case 'heading':
          return `<h${String(block.level)}>${inline(block.children)}</h${String(block.level)}>`;
        case 'paragraph':
          return tight ? inline(block.children) : `<p>${inline(block.children)}</p>`;
        case 'code': {
          const language = /^[\w+#.-]{1,30}$/.test(block.language) ? ` class="language-${block.language}"` : '';

          return `<pre><code${language}>${escapeHtml(block.value)}</code></pre>`;
        }
        case 'quote':
          return `<blockquote>\n${blocks(block.blocks)}\n</blockquote>`;
        case 'rule':
          return '<hr>';
        case 'list': {
          const tag = block.ordered ? 'ol' : 'ul';
          const start = block.ordered && block.start !== 1 ? ` start="${String(block.start)}"` : '';
          const items = block.items
            .map((item) => {
              const box =
                item.checked === null ? '' : `<input type="checkbox" disabled${item.checked ? ' checked' : ''}> `;

              return `<li>${box}${blocks(item.blocks, !block.loose)}</li>`;
            })
            .join('\n');

          return `<${tag}${start}>\n${items}\n</${tag}>`;
        }
        case 'table': {
          const cell = (tag: 'th' | 'td', content: Inline[], column: number) => {
            const align = block.align[column];

            return `<${tag}${align ? ` style="text-align:${align}"` : ''}>${inline(content)}</${tag}>`;
          };
          const head = block.head.map((content, column) => cell('th', content, column)).join('');
          const rows = block.rows
            .map((row) => `<tr>${row.map((content, column) => cell('td', content, column)).join('')}</tr>`)
            .join('\n');

          return `<table>\n<thead><tr>${head}</tr></thead>\n<tbody>\n${rows}\n</tbody>\n</table>`;
        }
      }
    })
    .join('\n');
}

/**
 * Renders Markdown as an HTML fragment that is safe to paste into a page: every piece of text is escaped, raw HTML in
 * the input stays text, and only http, https and mailto links (and http(s) or embedded images) are emitted.
 */
export function markdownToHtml(source: string): string {
  return blocks(parseMarkdown(source));
}
