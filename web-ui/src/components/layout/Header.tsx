import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { CategoryNav } from '_features/Catalog/CategoryNav';
import { SearchField } from '_features/Catalog/SearchField';
import { LocaleSwitcher } from '_features/Common/LocaleSwitcher';
import { ThemeToggle } from '_features/Common/ThemeToggle';
import { homePath } from '_hooks/app/links';
import { Container } from '_layout/page';

export function Header() {
  const { t } = useTranslation();

  return (
    <header className="border-line-strong bg-paper/90 sticky top-0 z-20 border-b-[1.5px] backdrop-blur">
      <Container className="flex flex-col gap-2 py-3">
        <div className="flex items-center gap-3 sm:gap-6">
          <Link to={homePath} aria-label={t('app.home')} className="group flex shrink-0 items-center gap-2">
            <span
              aria-hidden
              className="bg-ink text-paper group-hover:bg-accent group-hover:text-on-accent flex size-8 items-center justify-center rounded-sm font-mono text-sm font-semibold transition-colors"
            >
              ›_
            </span>
            <span className="hidden text-lg font-extrabold tracking-[-0.03em] sm:inline">
              help<span className="text-accent-ink">me</span>dev
            </span>
          </Link>
          <div className="max-w-md flex-1">
            <SearchField />
          </div>
          <div className="ml-auto flex items-center gap-1">
            <LocaleSwitcher />
            <ThemeToggle />
          </div>
        </div>
        <CategoryNav />
      </Container>
    </header>
  );
}
