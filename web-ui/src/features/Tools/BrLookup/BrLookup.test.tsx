import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { mockApi, renderApp } from '_test/render';

const CEP = '/api/v1/tools/br/cep';
const CNPJ = '/api/v1/tools/br/cnpj';

const cep = {
  outcome: 'found',
  cep: '01001000',
  cached: false,
  state: 'SP',
  city: 'São Paulo',
  neighborhood: 'Sé',
  street: 'Praça da Sé',
  ibge_city: '3550308',
  latitude: '-23.5475',
  longitude: '-46.63611',
  source: 'open-cep',
};

const cnpj = {
  outcome: 'found',
  cnpj: '00000000000191',
  cached: true,
  legal_name: 'BANCO DO BRASIL SA',
  trade_name: 'DIRECAO GERAL',
  status: 'ATIVA',
  status_date: '2005-11-03',
  status_reason: null,
  opened_on: '1966-08-01',
  branch: 'MATRIZ',
  legal_nature: 'Sociedade de Economia Mista',
  size: 'DEMAIS',
  share_capital: 1000,
  main_activity: { code: '6422100', description: 'Bancos múltiplos' },
  secondary_activities: [{ code: '6499999', description: 'Outras atividades' }],
  address: {
    street: 'QUADRA SAUN',
    number: 'S/N',
    complement: null,
    district: 'ASA NORTE',
    city: 'BRASILIA',
    state: 'DF',
    cep: '70040912',
  },
  phone: '6134939002',
  email: null,
  simples: false,
  mei: null,
  partners: [{ name: 'FULANO DE TAL', role: 'Diretor', since: '2023-05-17', age_range: null }],
};

describe('CEP lookup', () => {
  it('sends the normalized CEP and shows the address', async () => {
    const fetchMock = mockApi((url) => (url.endsWith(CEP) ? { status: 200, body: { data: cep } } : undefined));
    const user = userEvent.setup();
    renderApp('/tools/cep-lookup');

    await user.type(await screen.findByRole('textbox', { name: 'CEP' }, { timeout: 5000 }), '01001-000');
    await user.click(screen.getByRole('button', { name: 'Look up' }));

    const result = await screen.findByRole('region', { name: '01001-000' }, { timeout: 5000 });
    expect(within(result).getByText('Praça da Sé')).toBeInTheDocument();
    expect(within(result).getByText('-23.5475, -46.63611')).toBeInTheDocument();

    const call = fetchMock.mock.calls.find(([url]) => String(url).endsWith(CEP))!;
    expect(JSON.parse(String(call[1]?.body))).toEqual({ cep: '01001000' });
  });

  it('validates locally and reports unknown CEPs', async () => {
    const fetchMock = mockApi((url) =>
      url.endsWith(CEP)
        ? { status: 200, body: { data: { ...cep, outcome: 'not_found', cep: '99999999' } } }
        : undefined,
    );
    const user = userEvent.setup();
    renderApp('/tools/cep-lookup');

    const input = await screen.findByRole('textbox', { name: 'CEP' });
    await user.type(input, '123');
    await user.click(screen.getByRole('button', { name: 'Look up' }));
    expect(await screen.findByText('Enter a CEP with 8 digits, such as 01001-000.')).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith(CEP))).toBe(false);

    await user.clear(input);
    await user.type(input, '99999999');
    await user.click(screen.getByRole('button', { name: 'Look up' }));
    expect(await screen.findByText('No address was found for CEP 99999-999.')).toBeInTheDocument();
  });
});

describe('CNPJ lookup', () => {
  it('shows the company record, activities and partners', async () => {
    const fetchMock = mockApi((url) => (url.endsWith(CNPJ) ? { status: 200, body: { data: cnpj } } : undefined));
    const user = userEvent.setup();
    renderApp('/tools/cnpj-lookup');

    await user.type(await screen.findByRole('textbox', { name: 'CNPJ' }, { timeout: 5000 }), '00.000.000/0001-91');
    await user.click(screen.getByRole('button', { name: 'Look up' }));

    const result = await screen.findByRole('region', { name: '00.000.000/0001-91' }, { timeout: 5000 });
    expect(within(result).getByRole('heading', { name: 'BANCO DO BRASIL SA' })).toBeInTheDocument();
    expect(within(result).getByText('ATIVA')).toBeInTheDocument();
    expect(result).toHaveTextContent('6422100');
    expect(result).toHaveTextContent('1 partner (QSA)');
    expect(result).toHaveTextContent('Answered from cache.');

    const call = fetchMock.mock.calls.find(([url]) => String(url).endsWith(CNPJ))!;
    expect(JSON.parse(String(call[1]?.body))).toEqual({ cnpj: '00000000000191' });
  });

  it('rejects an invalid CNPJ before calling the API', async () => {
    const fetchMock = mockApi(() => undefined);
    const user = userEvent.setup();
    renderApp('/tools/cnpj-lookup');

    await user.type(await screen.findByRole('textbox', { name: 'CNPJ' }), '11.222.333/0001-82');
    await user.click(screen.getByRole('button', { name: 'Look up' }));

    expect(await screen.findByText(/This CNPJ is not valid/)).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith(CNPJ))).toBe(false);
  });
});
