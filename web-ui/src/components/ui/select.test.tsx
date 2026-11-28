import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { Select } from '_ui';

const options = [
  { value: 'apple', label: 'Apple' },
  { value: 'banana', label: 'Banana' },
  { value: 'cherry', label: 'Cherry' },
] as const;

type Fruit = (typeof options)[number]['value'];

function Harness({ disabled = false, onChange }: { disabled?: boolean; onChange?: (value: Fruit) => void }) {
  const [value, setValue] = useState<Fruit>('apple');

  return (
    <Select
      aria-label="Fruit"
      value={value}
      options={options}
      disabled={disabled}
      onValueChange={(next) => {
        setValue(next);
        onChange?.(next);
      }}
    />
  );
}

const trigger = () => screen.getByRole('combobox', { name: 'Fruit' });

describe('Select', () => {
  it('shows the selected label and opens a listbox on click', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    expect(trigger()).toHaveTextContent('Apple');
    expect(trigger()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();

    await user.click(trigger());

    expect(trigger()).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getAllByRole('option')).toHaveLength(3);
    expect(screen.getByRole('option', { name: 'Apple' })).toHaveAttribute('aria-selected', 'true');
  });

  it('chooses an option with the mouse and closes', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);

    await user.click(trigger());
    await user.click(screen.getByRole('option', { name: 'Cherry' }));

    expect(onChange).toHaveBeenCalledWith('cherry');
    expect(trigger()).toHaveTextContent('Cherry');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('moves with arrow keys, commits with Enter and keeps focus on the trigger', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);

    trigger().focus();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('listbox')).toBeInTheDocument();

    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(trigger()).toHaveAttribute('aria-activedescendant', screen.getByRole('option', { name: 'Cherry' }).id);

    await user.keyboard('{Enter}');
    expect(onChange).toHaveBeenCalledWith('cherry');
    expect(trigger()).toHaveFocus();
  });

  it('closes with Escape without changing the value', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);

    await user.click(trigger());
    await user.keyboard('{ArrowDown}{Escape}');

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
    expect(trigger()).toHaveTextContent('Apple');
  });

  it('jumps to an option by typing its first letters', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    trigger().focus();
    await user.keyboard('{ArrowDown}c');

    expect(trigger()).toHaveAttribute('aria-activedescendant', screen.getByRole('option', { name: 'Cherry' }).id);
  });

  it('closes when focus leaves', async () => {
    const user = userEvent.setup();
    render(
      <>
        <Harness />
        <button type="button">Other</button>
      </>,
    );

    await user.click(trigger());
    await user.click(screen.getByRole('button', { name: 'Other' }));

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('does not open when disabled', async () => {
    const user = userEvent.setup();
    render(<Harness disabled />);

    await user.click(trigger());

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });
});
