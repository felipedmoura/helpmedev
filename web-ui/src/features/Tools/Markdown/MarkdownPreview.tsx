import { Fragment, useDeferredValue, useMemo, useState, type ReactNode } from 'react';

import { HistoryMenu } from '_features/Tools/Kit/HistoryMenu';
import { SendTo } from '_features/Tools/Kit/SendTo';
import { useToolTranslation } from '_features/Tools/tool-context';
import { useInitialInput } from '_hooks/app/useInitialInput';
import { ToolPane, ToolPanes } from '_layout/tool';
import { Alert, Button, CopyButton, TextArea } from '_ui';

import { markdownToHtml } from './html';
import { parseMarkdown, safeImage, type Block, type Inline } from './markdown';

const SAMPLE = `# Markdown preview

Write on the left, read on the right. **Bold**, *italic*, ~~strikethrough~~ and \`inline code\` work, and so do [links](https://example.com).

## Checklist

- [x] Parse the text
- [ ] Never run what was pasted

1. First
2. Second
   - nested item

> Raw HTML such as <script>alert(1)</script> is shown as text, never executed.

| Tool | Runs in |
|:-----|--------:|
| Preview | your browser |

\`\`\`ts
const safe: boolean = true;
\`\`\`
`;

/** A preview of a very large document would freeze the page; past this the rest is cut. */
const MAX_LENGTH = 200_000;

const headingClass = {
  1: 'text-2xl font-bold',
  2: 'text-xl font-bold',
  3: 'text-lg font-semibold',
  4: 'text-base font-semibold',
  5: 'text-sm font-semibold',
  6: 'text-ink-muted text-sm font-semibold',
} as const;

export default function MarkdownPreview() {
  const { t } = useToolTranslation();
  const initial = useInitialInput();
  const [input, setInput] = useState(initial ?? SAMPLE);
  const deferred = useDeferredValue(input);
  const truncated = deferred.length > MAX_LENGTH;
  const blocks = useMemo(() => parseMarkdown(deferred.slice(0, MAX_LENGTH)), [deferred]);
  const html = useMemo(() => markdownToHtml(deferred.slice(0, MAX_LENGTH)), [deferred]);

  return (
    <div className="flex flex-col gap-5">
      <Alert tone="info">{t('safe')}</Alert>

      <ToolPanes>
        <ToolPane
          title={t('input')}
          actions={
            <>
              <HistoryMenu value={input} onRestore={setInput} />
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setInput('');
                }}
                disabled={!input}
              >
                {t('clear')}
              </Button>
            </>
          }
        >
          <TextArea
            aria-label={t('input')}
            value={input}
            onFileText={setInput}
            spellCheck={false}
            className="min-h-96"
            onChange={(event) => {
              setInput(event.target.value);
            }}
          />
        </ToolPane>

        <ToolPane
          title={t('preview')}
          actions={
            <>
              <SendTo text={html} />
              <CopyButton value={html} aria-label={t('copyHtml')} title={t('copyHtml')} />
            </>
          }
        >
          <article
            aria-label={t('preview')}
            className="bg-paper-raised flex min-h-96 flex-col gap-3 rounded-md p-4 text-sm leading-relaxed break-words"
          >
            {blocks.length === 0 ? <p className="text-ink-muted">{t('empty')}</p> : renderBlocks(blocks, t)}
            {truncated && <p className="text-ink-muted text-xs">{t('truncated')}</p>}
          </article>
        </ToolPane>
      </ToolPanes>
    </div>
  );
}

type Translate = ReturnType<typeof useToolTranslation>['t'];

function renderBlocks(blocks: Block[], t: Translate, tight = false): ReactNode {
  return blocks.map((block, index) => {
    switch (block.type) {
      case 'heading': {
        const Tag = `h${block.level}` as const;

        return (
          <Tag key={index} className={headingClass[block.level]}>
            {renderInline(block.children, t)}
          </Tag>
        );
      }
      case 'paragraph':
        return tight ? (
          <Fragment key={index}>{renderInline(block.children, t)}</Fragment>
        ) : (
          <p key={index}>{renderInline(block.children, t)}</p>
        );
      case 'code':
        return (
          <pre key={index} className="bg-paper overflow-x-auto rounded-sm p-3 font-mono text-xs">
            <code>{block.value}</code>
          </pre>
        );
      case 'quote':
        return (
          <blockquote key={index} className="border-line text-ink-muted flex flex-col gap-2 border-l-4 pl-3">
            {renderBlocks(block.blocks, t)}
          </blockquote>
        );
      case 'rule':
        return <hr key={index} className="border-line" />;
      case 'list': {
        const List = block.ordered ? 'ol' : 'ul';

        return (
          <List
            key={index}
            start={block.ordered ? block.start : undefined}
            className={`flex flex-col pl-6 ${block.ordered ? 'list-decimal' : 'list-disc'} ${block.loose ? 'gap-3' : 'gap-1'}`}
          >
            {block.items.map((item, itemIndex) => (
              <li key={itemIndex} className={item.checked === null ? undefined : 'list-none'}>
                {item.checked !== null && (
                  <input
                    type="checkbox"
                    checked={item.checked}
                    readOnly
                    disabled
                    aria-label={t(item.checked ? 'taskDone' : 'taskOpen')}
                    className="mr-2 -ml-6 align-middle"
                  />
                )}
                {renderBlocks(item.blocks, t, !block.loose)}
              </li>
            ))}
          </List>
        );
      }
      case 'table':
        return (
          <div key={index} className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr>
                  {block.head.map((cell, column) => (
                    <th
                      key={column}
                      className="border-line border-b px-2 py-1 font-semibold"
                      style={{ textAlign: block.align[column] ?? undefined }}
                    >
                      {renderInline(cell, t)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row, rowIndex) => (
                  <tr key={rowIndex}>
                    {row.map((cell, column) => (
                      <td
                        key={column}
                        className="border-line border-b px-2 py-1"
                        style={{ textAlign: block.align[column] ?? undefined }}
                      >
                        {renderInline(cell, t)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
    }
  });
}

function renderInline(nodes: Inline[], t: Translate): ReactNode {
  return nodes.map((node, index) => {
    switch (node.type) {
      case 'text':
        return <Fragment key={index}>{node.value}</Fragment>;
      case 'code':
        return (
          <code key={index} className="bg-paper rounded-sm px-1 font-mono text-xs">
            {node.value}
          </code>
        );
      case 'em':
        return <em key={index}>{renderInline(node.children, t)}</em>;
      case 'strong':
        return <strong key={index}>{renderInline(node.children, t)}</strong>;
      case 'del':
        return <del key={index}>{renderInline(node.children, t)}</del>;
      case 'br':
        return <br key={index} />;
      case 'link':
        return (
          <a
            key={index}
            href={node.href}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="text-accent-ink underline underline-offset-2"
          >
            {renderInline(node.children, t)}
          </a>
        );
      case 'image': {
        const src = safeImage(node.src);

        return src ? (
          <img key={index} src={src} alt={node.alt} className="max-w-full" />
        ) : (
          <span key={index} className="bg-paper text-ink-muted rounded-sm px-1 text-xs" title={node.src}>
            {t('imageBlocked', { alt: node.alt || node.src })}
          </span>
        );
      }
    }
  });
}
