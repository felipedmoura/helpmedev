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
