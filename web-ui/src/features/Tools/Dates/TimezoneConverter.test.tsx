import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { mockApi, renderApp } from '_test/render';

beforeEach(() => {
  mockApi(() => undefined);
});

describe('time zone converter', () => {
  it('shows the same moment in every zone, with day changes and DST', async () => {
    renderApp(
      '/tools/timezone-converter#date=2026-07-01&time=22%3A30&from=America%2FSao_Paulo&zones=Asia%2FTokyo%2CAmerica%2FNew_York',
    );

    const table = await screen.findByRole('table', { name: 'The same moment in each time zone' });
    const tokyo = within(table).getByRole('row', { name: /Asia\/Tokyo/ });
    const newYork = within(table).getByRole('row', { name: /America\/New York/ });

    expect(within(tokyo).getByText('10:30')).toBeInTheDocument();
    expect(within(tokyo).getByText('next day')).toBeInTheDocument();
    expect(within(tokyo).getByText('+12 h')).toBeInTheDocument();
    expect(within(newYork).getByText('21:30')).toBeInTheDocument();
    expect(within(newYork).getByText('DST')).toBeInTheDocument();
  });

  it('adds and removes zones, and reports invalid input', async () => {
    const user = userEvent.setup();
    renderApp('/tools/timezone-converter#date=2026-01-15&time=12%3A00&from=UTC&zones=Asia%2FTokyo');

    await user.type(await screen.findByRole('combobox', { name: 'Add a time zone' }), 'Asia/Kolkata');
    await user.click(screen.getByRole('button', { name: 'Add' }));
    expect(within(screen.getByRole('row', { name: /Asia\/Kolkata/ })).getByText('17:30')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Remove Asia/Tokyo' }));
    expect(screen.queryByRole('row', { name: /Asia\/Tokyo/ })).not.toBeInTheDocument();

    fireEvent.change(screen.getByRole('combobox', { name: 'In time zone' }), { target: { value: 'Mars/Base' } });
    expect(screen.getByText('Check the date, the time (HH:mm) and the time zone.')).toBeInTheDocument();
  });
});
