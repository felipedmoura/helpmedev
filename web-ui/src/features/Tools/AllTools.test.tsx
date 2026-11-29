import { Suspense } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';

import { ToolProcessing } from '_enums/Tool/ToolProcessing';
import { tools } from '_features/Tools/registry';
import { ToolProvider } from '_features/Tools/ToolContext';
import { i18n } from '_i18n';

const clientTools = tools.filter((tool) => tool.processing === ToolProcessing.Client);

describe('every client-side tool', () => {
  it('detects missing translation keys (guards the check below)', () => {
    const missing: string[] = [];
    const onMissing = (_languages: readonly string[], _namespace: string, key: string) => {
      missing.push(key);
    };

    i18n.options.saveMissing = true;
    i18n.on('missingKey', onMissing);
    i18n.t('does.not.exist', { ns: 'tools/cpf-generator' });
    i18n.off('missingKey', onMissing);
    i18n.options.saveMissing = false;

    expect(missing).toEqual(['does.not.exist']);
  });

  it.each(clientTools.map((tool) => [tool.id, tool] as const))(
    '%s mounts, shows no error and has every translation',
    async (_id, tool) => {
      const missing: string[] = [];
      const onMissing = (_languages: readonly string[], _namespace: string, key: string) => {
        missing.push(key);
      };

      i18n.options.saveMissing = true;
      i18n.on('missingKey', onMissing);

      try {
        const Tool = tool.component;
        const { container } = render(
          <MemoryRouter>
            <ToolProvider tool={tool}>
              <Suspense fallback={null}>
                <Tool />
              </Suspense>
            </ToolProvider>
          </MemoryRouter>,
        );

        await waitFor(() => {
          expect(container.firstElementChild).not.toBeNull();
        });

        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
        expect(missing).toEqual([]);
      } finally {
        i18n.off('missingKey', onMissing);
        i18n.options.saveMissing = false;
      }
    },
  );
});
