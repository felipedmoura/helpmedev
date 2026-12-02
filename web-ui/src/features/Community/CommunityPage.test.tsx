import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderApp } from '_test/render';

describe('community page', () => {
  it('credits the founder with a LinkedIn link', async () => {
    renderApp('/community');
    expect(await screen.findByText('Felipe Moura')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Felipe Moura, LinkedIn/ })).toHaveAttribute(
      'href',
      'https://www.linkedin.com/in/felipedmoura/',
    );
    expect(screen.getByRole('link', { name: /Felipe Moura, GitHub/ })).toHaveAttribute(
      'href',
      'https://github.com/felipedmoura',
    );
  });
});
