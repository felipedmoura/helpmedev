import { Code, ExternalLink } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { contributors, founder, repositoryUrl, type Person } from '_config';
import { useDocumentTitle } from '_hooks/app/useDocumentTitle';
import { Container } from '_layout/page';
import { Eyebrow, Heading, Text } from '_ui';

function PersonItem({ person, role }: { person: Person; role?: string }) {
  return (
    <li className="flex items-baseline justify-between gap-4 px-4 py-3">
      <span className="flex flex-col">
        <span className="text-ink text-sm">{person.name}</span>
        {role && <span className="text-ink-muted text-xs">{role}</span>}
      </span>
      <span className="flex items-center gap-4">
        {[
          { label: 'LinkedIn', href: person.linkedin },
          { label: 'GitHub', href: person.github },
        ].map(
          ({ label, href }) =>
            href && (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${person.name}, ${label}`}
                className="text-ink-muted hover:text-ink inline-flex items-center gap-1 text-xs underline underline-offset-4"
              >
                {label}
                <ExternalLink aria-hidden className="size-3" />
              </a>
            ),
        )}
      </span>
    </li>
  );
}

export function CommunityPage() {
  const { t } = useTranslation();

  useDocumentTitle(t('community.title'));

  return (
    <Container className="flex flex-col gap-8 py-8 sm:py-12">
      <header className="flex flex-col gap-3">
        <Eyebrow>{t('community.eyebrow')}</Eyebrow>
        <Heading level={1}>{t('community.title')}</Heading>
        <Text muted className="max-w-2xl">
          {t('community.summary')}
        </Text>
        <p>
          <a
            href={repositoryUrl}
            rel="noopener noreferrer"
            className="text-ink-muted hover:text-ink inline-flex items-center gap-1.5 text-sm underline underline-offset-4"
          >
            <Code aria-hidden className="size-4" />
            {t('community.repository')}
          </a>
        </p>
      </header>

      <section aria-labelledby="community-start" className="flex max-w-3xl flex-col gap-3">
        <Heading level={2} id="community-start">
          {t('community.startedTitle')}
        </Heading>
        <ul className="bg-paper-raised divide-line divide-y rounded-md">
          <PersonItem person={founder} role={t('community.founderRole')} />
        </ul>
      </section>

      <section aria-labelledby="community-contributors" className="flex max-w-3xl flex-col gap-3">
        <Heading level={2} id="community-contributors">
          {t('community.contributorsTitle')}
        </Heading>
        {contributors.length > 0 ? (
          <ul className="bg-paper-raised divide-line divide-y rounded-md">
            {contributors.map((person) => (
              <PersonItem key={person.linkedin} person={person} />
            ))}
          </ul>
        ) : (
          <Text muted>{t('community.empty')}</Text>
        )}
        <Text muted>
          {t('community.join')}{' '}
          {repositoryUrl && (
            <a
              href={`${repositoryUrl}/blob/main/CONTRIBUTING.md`}
              rel="noopener noreferrer"
              className="hover:text-ink underline underline-offset-4"
            >
              {t('community.joinLink')}
            </a>
          )}
        </Text>
      </section>
    </Container>
  );
}
