import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';

import { i18n } from '_i18n';

import { registerIntegrationTranslations } from './index';
import { IntegrationPanel } from './IntegrationPanel';

registerIntegrationTranslations(i18n);

async function open(toolId: string) {
  render(
    <MemoryRouter>
      <IntegrationPanel toolId={toolId} />
    </MemoryRouter>,
  );
  await userEvent.click(screen.getByText('Use it in your system'));
}

describe('IntegrationPanel', () => {
  it('stays closed and renders nothing heavy until opened', () => {
    render(
      <MemoryRouter>
        <IntegrationPanel toolId="dns-lookup" />
      </MemoryRouter>,
    );

    expect(screen.queryByText('POST')).not.toBeInTheDocument();
    expect(screen.getByText('REST API')).toBeInTheDocument();
  });

  it('shows route, method, payload and response of a server tool', async () => {
    await open('dns-lookup');

    expect(screen.getByText('POST')).toBeInTheDocument();
    expect(screen.getByText(/\/api\/v1\/tools\/dns\/lookup$/)).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'cURL' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Laravel' })).toBeInTheDocument();
    expect(screen.getAllByText('hostname').length).toBeGreaterThan(0);
    expect(screen.getByRole('radio', { name: '503' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('radio', { name: 'Python' }));
    expect(screen.getByText(/requests\.post/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('radio', { name: '422' }));
    expect(screen.getByText(/validation_failed/)).toBeInTheDocument();
  });

  it('shows the package, CLI and MCP equivalent of a local tool, with a real result', async () => {
    await open('json-formatter');

    expect(await screen.findByText('json_format')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'CLI' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'MCP' })).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText(/"ok": true/)).toBeInTheDocument();
    });
  });

  it('offers the Laravel package for document tools that have no agent tool', async () => {
    await open('cnpj-validator');

    expect(await screen.findByText(/new Cnpj/)).toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: 'CLI' })).not.toBeInTheDocument();
  });

  it('says plainly that a browser-only tool has no endpoint', async () => {
    await open('circle');

    expect(await screen.findByText(/runs only in your browser/)).toBeInTheDocument();
  });

  it('replaces the plain client call with the e-mail analysis recipe on the e-mail check', async () => {
    await open('email-auth-check');
    await userEvent.click(screen.getByRole('radio', { name: 'Laravel' }));

    expect(screen.getByText(/EmailAuth::analyzeSpf/)).toBeInTheDocument();
  });
});
