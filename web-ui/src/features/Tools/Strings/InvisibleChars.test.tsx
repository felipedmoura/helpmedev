import { fireEvent, screen, within } from '@testing-library/react';

import { mockApi, renderApp } from '_test/render';

beforeEach(() => {
  mockApi(() => undefined);
});

describe('invisible character detector', () => {
  it('lists hidden characters, highlights them and offers a cleaned copy', async () => {
    renderApp('/tools/invisible-characters');

    const input = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'Input' });
    fireEvent.change(input, { target: { value: 'ad​min pаss' } });

    const findings = screen.getByRole('region', { name: 'Findings' });
    expect(within(findings).getByText('Zero-width: 1')).toBeInTheDocument();
    expect(within(findings).getByText('Unusual space: 1')).toBeInTheDocument();
    expect(within(findings).getByText('Look-alike letter: 1')).toBeInTheDocument();
    expect(within(findings).getByRole('table')).toHaveTextContent('ZERO WIDTH SPACE');

    expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Cleaned text' }).value).toBe('admin pass');

    fireEvent.click(screen.getByRole('checkbox', { name: 'Replace look-alike letters' }));
    expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Cleaned text' }).value).toBe('admin pаss');
  });

  it('says so when the text is clean', async () => {
    renderApp('/tools/invisible-characters');

    fireEvent.change(await screen.findByRole('textbox', { name: 'Input' }), { target: { value: 'plain text' } });

    expect(screen.getByText('No hidden characters found')).toBeInTheDocument();
  });
});

describe('invisible character detector table', () => {
  it('labels its columns', async () => {
    mockApi(() => undefined);
    renderApp('/tools/invisible-characters');

    expect(await screen.findByRole('columnheader', { name: 'Name' })).toBeInTheDocument();
  });
});
