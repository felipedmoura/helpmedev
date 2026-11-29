import { screen } from '@testing-library/react';

import { mockApi, renderApp } from '_test/render';

import { parsePix } from './payments';

beforeEach(() => {
  mockApi(() => undefined);
});

describe('Pix generator', () => {
  it('builds the copy-and-paste code and draws it as a QR code', async () => {
    renderApp('/tools/pix-generator#key=ana%40example.com&amount=9%2C90');

    const code = (await screen.findByLabelText('Pix copy and paste')).textContent;
    expect(parsePix(code)?.crcValid).toBe(true);

    const image = await screen.findByRole('img', { name: 'QR code of the Pix payment' });
    expect(image.getAttribute('src')).toMatch(/^data:image\/svg\+xml/);
    expect(screen.getByRole('button', { name: 'PNG' })).toBeEnabled();
  });

  it('asks for a key first and explains invalid input', async () => {
    renderApp('/tools/pix-generator');

    expect(await screen.findByText('Enter a Pix key to build the code.')).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: 'QR code of the Pix payment' })).not.toBeInTheDocument();
  });
});
