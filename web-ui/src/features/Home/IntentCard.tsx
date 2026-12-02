import type { CSSProperties } from 'react';
import { ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import type { IntentInfo } from '_features/Home/intents';

/**
 * One answer to "what do you want to do?". The whole card is a link (the title link is stretched over it), while
 * the shortcut chips sit above it so they stay separate, valid links.
 */
export function IntentCard({ intent, index, count }: { intent: IntentInfo; index: number; count?: number }) {
  const { t } = useTranslation();
  const Art = intent.art;
  const base = `home.intents.${intent.id}`;

  return (
    <li className="reveal" style={{ '--i': index } as CSSProperties}>
      <article className="group bg-paper-raised has-[a:focus-visible]:outline-accent relative flex h-full flex-col overflow-hidden rounded-md transition-[transform,background-color] duration-300 ease-(--ease-snap) hover:-translate-y-1 has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2">
        <div className="bg-paper-sunken h-36 overflow-hidden px-6 pt-3 sm:h-40">
          <Art className="transition-transform duration-500 ease-(--ease-snap) group-hover:scale-105" />
        </div>
        <div className="flex flex-1 flex-col gap-2 p-4">
          <h3 className="text-lg leading-6 font-semibold tracking-tight">
            <Link to={intent.to} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none">
              {t(`${base}.title`)}
            </Link>
          </h3>
          <p className="text-ink-muted text-sm leading-snug">{t(`${base}.body`, { count: count ?? 0 })}</p>
          <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-2">
            {intent.links.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className="bg-paper-sunken text-ink-muted hover:bg-accent-soft hover:text-accent-ink relative z-10 rounded-full px-2.5 py-1 font-mono text-[11px] transition-colors"
              >
                {t(link.label)}
              </Link>
            ))}
            <span className="text-accent-ink ml-auto inline-flex items-center gap-1 font-mono text-xs">
              {t(`${base}.cta`)}
              <ArrowRight
                aria-hidden
                className="size-3.5 transition-transform duration-200 group-hover:translate-x-1"
              />
            </span>
          </div>
        </div>
      </article>
    </li>
  );
}
