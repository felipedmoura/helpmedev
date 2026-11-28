import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { mockApi, renderApp } from '_test/render';

beforeEach(() => {
  mockApi(() => undefined);
});

describe('list generators', () => {
  it('regenerates valid CPFs and respects the formatting option', async () => {
    const user = userEvent.setup();
    renderApp('/tools/cpf-generator');

    const output = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: '5 results' });
    expect(output.value.split('\n')).toHaveLength(5);
    expect(output.value).toMatch(/^\d{3}\.\d{3}\.\d{3}-\d{2}/);

    await user.click(screen.getByRole('checkbox', { name: 'Formatted' }));
    expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: '5 results' }).value).toMatch(/^\d{11}\n/);
  });

  it('explains impossible number draws', async () => {
    renderApp('/tools/number-draw');

    fireEvent.change(await screen.findByRole('textbox', { name: 'Maximum' }), { target: { value: '3' } });

    expect(await screen.findByRole('alert')).toHaveTextContent('fewer distinct numbers');
  });
});

describe('validators', () => {
  it('validates each line and summarizes the result', async () => {
    renderApp('/tools/cpf-validator');

    const input = await screen.findByRole('textbox', { name: 'Input' });
    fireEvent.change(input, { target: { value: '529.982.247-25\n111.111.111-11\n12345' } });

    const result = screen.getByRole('region', { name: 'Result' });
    expect(within(result).getAllByText('Valid')).toHaveLength(1);
    expect(within(result).getAllByText('Invalid')).toHaveLength(2);
    expect(within(result).getByText('1 valid · 2 invalid')).toBeInTheDocument();
  });

  it('detects the card brand', async () => {
    renderApp('/tools/credit-card-validator');

    fireEvent.change(await screen.findByRole('textbox', { name: 'Input' }), {
      target: { value: '4111 1111 1111 1111' },
    });

    expect(screen.getByText('Brand: Visa')).toBeInTheDocument();
  });
});

describe('text and math tools', () => {
  it('transforms text live', async () => {
    renderApp('/tools/remove-accents');

    fireEvent.change(await screen.findByRole('textbox', { name: 'Input' }), { target: { value: 'Ação' } });

    expect(screen.getByRole('textbox', { name: 'Output' })).toHaveValue('Acao');
  });

  it('writes numbers in words', async () => {
    renderApp('/tools/number-to-words');

    fireEvent.change(await screen.findByRole('textbox', { name: 'Numbers (one per line)' }), {
      target: { value: '21' },
    });

    expect(screen.getByRole('textbox', { name: 'Output' })).toHaveValue('vinte e um');
  });

  it('evaluates expressions without eval and rejects invalid ones', async () => {
    renderApp('/tools/online-calculator');

    const expression = await screen.findByRole('textbox', { name: 'Expression' });
    fireEvent.change(expression, { target: { value: '2 + 3 * 4' } });
    expect(screen.getByLabelText('Result')).toHaveTextContent('14');

    fireEvent.change(expression, { target: { value: 'alert(1)' } });
    expect(screen.getByRole('alert')).toHaveTextContent('Unknown function or constant.');
  });

  it('computes an area with its perimeter', async () => {
    renderApp('/tools/area-rectangle');

    fireEvent.change(await screen.findByRole('textbox', { name: 'Base' }), { target: { value: '3' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Height' }), { target: { value: '4' } });

    expect(screen.getByLabelText('Area')).toHaveTextContent('12');
    expect(screen.getByLabelText('Perimeter')).toHaveTextContent('14');
  });

  it('counts days between dates', async () => {
    renderApp('/tools/days-between-dates');

    fireEvent.change(await screen.findByLabelText('From'), { target: { value: '2024-03-01' } });
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2024-03-31' } });

    expect(screen.getByLabelText('Days')).toHaveTextContent('30');
  });

  it('shifts dates', async () => {
    renderApp('/tools/add-days-to-date');

    fireEvent.change(await screen.findByLabelText('Start date'), { target: { value: '2024-02-27' } });
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Amount' }), { target: { value: '3' } });

    expect(screen.getByLabelText('Resulting date')).toHaveTextContent('2024-03-01');
  });
});
