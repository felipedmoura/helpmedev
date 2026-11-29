import { fireEvent, screen, within } from '@testing-library/react';

import { mockApi, renderApp } from '_test/render';

beforeEach(() => {
  mockApi(() => undefined);
});

describe('Pix tools', () => {
  it('generates a copy-and-paste code that the decoder reads back', async () => {
    renderApp('/tools/pix-generator#key=maria%40example.com&amount=25%2C90');

    const code = (await screen.findByLabelText('Pix copy and paste')).textContent;
    expect(code).toMatch(/^000201.*6304[0-9A-F]{4}$/);

    renderApp('/tools/pix-decoder');
    const input = await screen.findAllByRole('textbox', { name: 'Pix code' });
    fireEvent.change(input[input.length - 1] as HTMLElement, { target: { value: code } });

    const output = screen
      .getAllByRole<HTMLTextAreaElement>('textbox', { name: 'Details' })
      .at(-1) as HTMLTextAreaElement;
    expect(output.value).toContain('CRC16: valid');
    expect(output.value).toContain('maria@example.com');
    expect(output.value).toContain('R$ 25.90');
  });
});

describe('boleto validator', () => {
  it('accepts its generated example and rejects an altered one', async () => {
    renderApp('/tools/boleto-validator');

    const input = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'Input' });
    const result = screen.getByRole('region', { name: 'Result' });
    expect(within(result).getByText('Valid')).toBeInTheDocument();

    const altered = `${input.value.slice(0, 9)}${(Number(input.value[9]) + 1) % 10}${input.value.slice(10)}`;
    fireEvent.change(input, { target: { value: altered } });
    expect(within(result).getByText('Invalid')).toBeInTheDocument();
  });
});

describe('NF-e / CT-e XML viewer', () => {
  it('shows the sample NF-e and switches to the CT-e sample', async () => {
    renderApp('/tools/nfe-xml-viewer');

    const summary = await screen.findByRole('region', { name: 'Summary' });
    expect(summary).toHaveTextContent('NF-e no. 1234 · series 1');
    expect(within(summary).getByText('Authorized')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: '2 items' })).toHaveTextContent('Teclado mecanico');
    expect(screen.getByRole('region', { name: 'Totals' })).toHaveTextContent('R$394.90');

    fireEvent.click(screen.getByRole('button', { name: 'CT-e example' }));
    expect(await screen.findByRole('region', { name: 'Freight' })).toHaveTextContent('Pedagio');
    expect(screen.getByRole('region', { name: 'General' })).toHaveTextContent('Sao Paulo/SP → Curitiba/PR');
  });

  it('explains what is wrong with the input', async () => {
    renderApp('/tools/nfe-xml-viewer');

    fireEvent.change(await screen.findByRole('textbox', { name: 'XML' }), { target: { value: '<root/>' } });
    expect(screen.getByText(/No NF-e, NFC-e or CT-e found/)).toBeInTheDocument();
  });
});
