import { parseFiscalXml } from './fiscalXml';
import { CTE_SAMPLE, NFE_SAMPLE } from './fiscalXml.samples';

describe('parseFiscalXml', () => {
  it('reads an authorized NF-e: header, parties, items, taxes, totals and protocol', () => {
    const result = parseFiscalXml(NFE_SAMPLE);
    if (!result.ok) throw new Error(result.error);
    const doc = result.document;

    expect(doc).toMatchObject({
      kind: 'nfe',
      key: '35261111222333000181550010000012341123456780',
      model: '55',
      number: '1234',
      series: '1',
      operation: 'exit',
      environment: 'homologation',
      issuer: {
        name: 'Loja Exemplo Ltda',
        document: '11.222.333/0001-81',
        address: expect.stringContaining('Sao Paulo/SP · 01001-000') as unknown,
      },
      recipient: { document: '529.982.247-25', email: 'cliente@example.com' },
      payments: [{ method: '17', amount: 394.9 }],
      protocol: { status: 'authorized', number: '135260000012345' },
      signed: false,
    });
    expect(doc.keyInfo).toMatchObject({ uf: 'SP', model: '55', number: 1234 });
    expect(doc.items).toHaveLength(2);
    expect(doc.items[0]).toMatchObject({
      code: 'TEC-01',
      ncm: '84716052',
      cfop: '5102',
      quantity: 2,
      unitPrice: 150,
      total: 300,
      cst: '00',
      icms: 54,
      pis: 4.95,
      cofins: 22.8,
    });
    expect(doc.totals).toEqual([
      ['vProd', 389.9],
      ['vDesc', 10],
      ['vFrete', 15],
      ['vBC', 389.9],
      ['vICMS', 70.18],
      ['vPIS', 6.43],
      ['vCOFINS', 29.63],
      ['vNF', 394.9],
    ]);
    expect(doc.warnings).toEqual([{ code: 'homologation' }]);
  });

  it('reads a CT-e: route, parties, freight components and cargo', () => {
    const result = parseFiscalXml(CTE_SAMPLE);
    if (!result.ok) throw new Error(result.error);

    expect(result.document).toMatchObject({
      kind: 'cte',
      number: '456',
      route: { from: 'Sao Paulo/SP', to: 'Curitiba/PR' },
      components: [
        { name: 'Frete peso', value: 280 },
        { name: 'Pedagio', value: 40 },
      ],
      cargo: { product: 'Pecas automotivas', value: 15000 },
      additionalInfo: 'Entregar em horario comercial.',
    });
    expect(result.document.parties.map((item) => item.role)).toEqual(['sender', 'recipient']);
    expect(result.document.totals).toContainEqual(['vICMS', 38.4]);
  });

  it('flags inconsistencies: unsigned key, mismatched totals, missing protocol', () => {
    const tampered = NFE_SAMPLE.replace('<vProd>89.90</vProd>', '<vProd>99.90</vProd>')
      .replace(/<protNFe[\s\S]*<\/protNFe>/, '')
      .replace(
        'Id="NFe35261111222333000181550010000012341123456780"',
        'Id="NFe35261111222333000181550010000012341123456789"',
      );
    const result = parseFiscalXml(tampered);
    if (!result.ok) throw new Error(result.error);

    expect(result.document.warnings).toEqual([
      { code: 'homologation' },
      { code: 'notAuthorized' },
      { code: 'keyInvalid' },
      { code: 'totalMismatch', items: 399.9, declared: 389.9 },
    ]);
  });

  it('rejects malformed XML and other documents', () => {
    expect(parseFiscalXml('<nfe>')).toEqual({ ok: false, error: 'xml' });
    expect(parseFiscalXml('')).toEqual({ ok: false, error: 'xml' });
    expect(parseFiscalXml('<root><a>1</a></root>')).toEqual({ ok: false, error: 'unknown' });
  });
});
