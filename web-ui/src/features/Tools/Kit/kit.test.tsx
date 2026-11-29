import { fireEvent, screen, waitFor, within } from '@testing-library/react';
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

describe('permalinks', () => {
  it('restores options and input from the URL fragment', async () => {
    renderApp('/tools/cpf-validator#_i=529.982.247-25%0A111');

    const input = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'Input' });
    expect(input.value).toBe('529.982.247-25\n111');
    expect(screen.getByText('1 valid · 1 invalid')).toBeInTheDocument();
  });

  it('restores generator options and quantity', async () => {
    renderApp('/tools/cpf-generator#formatted=false&_n=3');

    const output = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: '3 results' });
    expect(output.value).toMatch(/^\d{11}(\n\d{11}){2}$/);
  });

  it('copies a link carrying the input only on request', async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText');
    renderApp('/tools/remove-accents');

    fireEvent.change(await screen.findByRole('textbox', { name: 'Input' }), { target: { value: 'Ação' } });
    await user.click(screen.getByRole('button', { name: 'Copy link with input' }));

    expect(writeText).toHaveBeenLastCalledWith(expect.stringMatching(/\/tools\/remove-accents#_i=A%C3%A7%C3%A3o$/));

    await user.click(screen.getByRole('button', { name: 'Copy link' }));
    expect(writeText).toHaveBeenLastCalledWith(expect.not.stringContaining('#'));
  });
});

describe('file input', () => {
  it('loads a dropped text file into the input, and rejects binary ones', async () => {
    renderApp('/tools/remove-accents');

    const input = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'Input' });
    fireEvent.drop(input, { dataTransfer: { files: [new File(['Ação'], 'a.txt')], types: ['Files'] } });
    await waitFor(() => {
      expect(input.value).toBe('Ação');
    });

    fireEvent.drop(input, { dataTransfer: { files: [new File(['a\u0000'], 'a.bin')], types: ['Files'] } });
    expect(await screen.findByRole('alert')).toHaveTextContent('binary');
    expect(input.value).toBe('Ação');
  });

  it('hashes a chosen file and checks it against a known checksum', async () => {
    const user = userEvent.setup();
    const { container } = renderApp('/tools/hash-generator');

    await screen.findByRole('button', { name: 'Choose a file' });
    await user.upload(
      container.querySelector<HTMLInputElement>('input[type="file"]') as HTMLInputElement,
      new File(['abc'], 'abc.txt'),
    );

    expect(await screen.findByText('abc.txt')).toBeInTheDocument();
    await user.type(
      screen.getByRole('textbox', { name: 'Compare with a known hash' }),
      'BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD',
    );

    expect(await screen.findByText('Matches SHA-256')).toBeInTheDocument();
  });
});

describe('shortcuts and examples', () => {
  it('regenerates with Ctrl+Enter', async () => {
    const user = userEvent.setup();
    renderApp('/tools/cpf-generator');

    const output = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: '5 results' });
    const before = output.value;
    await user.keyboard('{Control>}{Enter}{/Control}');

    expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: '5 results' }).value).not.toBe(before);
  });

  it('restores the example text after clearing', async () => {
    const user = userEvent.setup();
    renderApp('/tools/remove-accents');

    const input = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'Input' });
    const example = input.value;
    const main = within(screen.getByRole('main'));
    await user.click(main.getByRole('button', { name: 'Clear' }));
    expect(input.value).toBe('');

    await user.click(main.getByRole('button', { name: 'Use example' }));
    expect(input.value).toBe(example);
  });
});
