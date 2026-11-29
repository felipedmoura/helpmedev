import { fireEvent, screen, waitFor } from '@testing-library/react';

import { mockApi, renderApp } from '_test/render';

beforeEach(() => {
  mockApi(() => undefined);
});

describe('cron explainer', () => {
  it('explains each field and lists the next runs', async () => {
    renderApp('/tools/cron-explainer#expression=0+9+*+*+1-5');

    expect(await screen.findByText('from Monday to Friday')).toBeInTheDocument();
    expect(screen.getByText('at 9')).toBeInTheDocument();
    expect(document.querySelectorAll('main ol.flex-col li').length).toBe(5);
  });

  it('shows an error for an invalid expression', async () => {
    renderApp('/tools/cron-explainer#expression=*+*');

    expect(await screen.findByRole('alert')).toHaveTextContent('exactly 5 fields');
  });
});

describe('text diff', () => {
  it('highlights added and removed lines and can ignore case', async () => {
    renderApp('/tools/text-diff');

    const changed = await screen.findByRole('textbox', { name: 'Changed' });
    fireEvent.change(screen.getByRole('textbox', { name: 'Original' }), { target: { value: 'a\nB' } });
    fireEvent.change(changed, { target: { value: 'a\nb' } });

    expect(screen.getByText('+1')).toBeInTheDocument();
    expect(screen.getByText('−1')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('checkbox', { name: 'Ignore case' }));
    expect(screen.getByText('The texts are identical.')).toBeInTheDocument();
  });
});

describe('converters', () => {
  it('converts a color and checks its contrast', async () => {
    renderApp('/tools/color-converter#color=%23000000');

    expect(await screen.findByLabelText('HEX')).toHaveTextContent('#000000');
    expect(screen.getByLabelText('Contrast ratio')).toHaveTextContent('21.00 : 1');
  });

  it('queries JSON with JSONPath', async () => {
    renderApp('/tools/jsonpath');

    const output = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'Matches' });
    expect(output.value).toContain('Emma');
    expect(output.value).not.toContain('Dune');
  });
});

describe('qr and totp', () => {
  it('renders a QR code preview for the content', async () => {
    renderApp('/tools/qr-code-generator');

    const image = await screen.findByRole('img', { name: 'Generated QR code' });
    expect(image.getAttribute('src')).toMatch(/^data:image\/svg\+xml/);
  });

  it('shows a one-time code for a valid secret and rejects an invalid one', async () => {
    renderApp('/tools/totp-generator');

    const code = await screen.findByLabelText('Current code');
    await waitFor(() => {
      expect(code.textContent).toMatch(/^\d{6}$/);
    });

    fireEvent.change(screen.getByRole('textbox', { name: /Secret/ }), { target: { value: '!!!' } });
    expect(await screen.findByText(/must be Base32/)).toBeInTheDocument();
  });
});
