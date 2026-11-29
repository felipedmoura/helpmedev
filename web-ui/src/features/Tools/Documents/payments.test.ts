import { generateCnpj } from './cnpj';
import { maskDocuments } from './mask';
import {
  accessKeyCheckDigit,
  buildPix,
  crc16,
  dueDateFromFactor,
  generateAccessKey,
  generateBoleto,
  generateCns,
  isValidCns,
  parseAccessKey,
  parseBoleto,
  parsePix,
} from './payments';

describe('Pix BR Code', () => {
  it('computes the CRC16 used by the BR Code', () => {
    expect(crc16('123456789')).toBe('29B1');
  });

  it('builds a static code that parses back with a valid CRC', () => {
    const built = buildPix({
      key: 'fulano@example.com',
      name: 'José da Silva',
      city: 'São Paulo',
      amount: '12,5',
      txid: 'ABC123',
      message: 'Almoço',
    });

    expect(built.ok).toBe(true);

    const info = built.ok ? parsePix(built.code) : null;

    expect(info).toMatchObject({
      crcValid: true,
      dynamic: false,
      key: 'fulano@example.com',
      name: 'JOSE DA SILVA',
      city: 'SAO PAULO',
      amount: '12.50',
      txid: 'ABC123',
      message: 'ALMOCO',
      currency: '986',
    });
  });

  it('detects tampering, dynamic codes and invalid input', () => {
    const built = buildPix({ key: '11999998888', name: 'A', city: 'B' });
    const code = built.ok ? built.code : '';

    expect(parsePix(code.replace('11999998888', '11999998889'))?.crcValid).toBe(false);
    expect(parsePix('not a code')).toBeNull();
    expect(parsePix('000201260')).toBeNull();
    expect(buildPix({ key: '', name: 'A', city: 'B' })).toEqual({ ok: false, error: 'key' });
    expect(buildPix({ key: 'k', name: 'A', city: 'B', amount: '1.234' })).toEqual({ ok: false, error: 'amount' });
    expect(buildPix({ key: 'k', name: 'A', city: 'B', txid: 'a b' })).toEqual({ ok: false, error: 'txid' });
  });
});

/** Independent implementation of the FEBRABAN rules, used to build fixtures. */
function buildBankLine(bank: string, factor: string, cents: string, free25: string): string {
  const mod10 = (digits: string): string => {
    const total = Array.from(digits)
      .reverse()
      .reduce((sum, char, index) => {
        const product = Number(char) * (index % 2 === 0 ? 2 : 1);

        return sum + Math.floor(product / 10) + (product % 10);
      }, 0);

    return String((10 - (total % 10)) % 10);
  };
  const body = `${bank}9${factor}${cents}${free25}`;
  const weighted = Array.from(body)
    .reverse()
    .reduce((sum, char, index) => sum + Number(char) * ((index % 8) + 2), 0);
  const general = 11 - (weighted % 11);
  const dv = general === 0 || general >= 10 ? '1' : String(general);
  const barcode = body.slice(0, 4) + dv + body.slice(4);
  const f1 = barcode.slice(0, 4) + barcode.slice(19, 24);
  const f2 = barcode.slice(24, 34);
  const f3 = barcode.slice(34, 44);

  return `${f1}${mod10(f1)}${f2}${mod10(f2)}${f3}${mod10(f3)}${dv}${barcode.slice(5, 19)}`;
}

function buildUtilityLine(segment: string, value11: string, free29: string): string {
  const mod10 = (digits: string): string => {
    const total = Array.from(digits)
      .reverse()
      .reduce((sum, char, index) => {
        const product = Number(char) * (index % 2 === 0 ? 2 : 1);

        return sum + Math.floor(product / 10) + (product % 10);
      }, 0);

    return String((10 - (total % 10)) % 10);
  };
  const withoutDv = `8${segment}6${value11}${free29}`;
  const barcode = withoutDv.slice(0, 3) + mod10(withoutDv) + withoutDv.slice(3);

  return [0, 11, 22, 33]
    .map((start) => barcode.slice(start, start + 11))
    .map((block) => block + mod10(block))
    .join('');
}

describe('boleto', () => {
  const bank = buildBankLine('341', '9500', '0000012345', '1234567890123456789012345');
  const now = Date.UTC(2026, 10, 28);

  it('validates a bank boleto and extracts bank, amount and due date', () => {
    const info = parseBoleto(bank, now);

    expect(info).toMatchObject({ kind: 'bank', bank: '341', cents: 12345 });
    expect(info?.barcode).toHaveLength(44);
    expect(parseBoleto(`${bank.slice(0, 5)}.${bank.slice(5, 10)} ${bank.slice(10)}`, now)).not.toBeNull();
  });

  it('validates a utility boleto and reads its value', () => {
    const line = buildUtilityLine('2', '00000012345', '12345678901234567890123456789');

    expect(parseBoleto(line, now)).toMatchObject({ kind: 'utility', cents: 12345 });
    expect(parseBoleto(line.slice(0, 11) + String((Number(line[11]) + 1) % 10) + line.slice(12), now)).toBeNull();
  });

  it('generates boletos that validate', () => {
    for (let index = 0; index < 20; index += 1) {
      expect(parseBoleto(generateBoleto(), now)).toMatchObject({ kind: 'bank' });
    }
  });

  it('rejects a wrong check digit or length', () => {
    expect(parseBoleto(`${bank.slice(0, 9)}${(Number(bank[9]) + 1) % 10}${bank.slice(10)}`, now)).toBeNull();
    expect(parseBoleto('123', now)).toBeNull();
    expect(parseBoleto('abc', now)).toBeNull();
  });

  it('picks the due-date cycle closest to today', () => {
    expect(
      dueDateFromFactor(1000, Date.UTC(2025, 2, 1))
        ?.toISOString()
        .slice(0, 10),
    ).toBe('2025-02-22');
    expect(dueDateFromFactor(0)).toBeUndefined();
  });
});

describe('fiscal access key', () => {
  it('generates keys that validate and expose their parts', () => {
    const key = generateAccessKey({ uf: 'RJ', model: '65' });
    const info = parseAccessKey(key);

    expect(key).toHaveLength(44);
    expect(info).toMatchObject({ uf: 'RJ', model: '65', cnpjValid: false });
    expect(String(accessKeyCheckDigit(key.slice(0, 43)))).toBe(key[43]);
  });

  it('rejects a wrong check digit', () => {
    const key = generateAccessKey();
    const broken = key.slice(0, 43) + String((Number(key[43]) + 1) % 10);

    expect(parseAccessKey(broken)).toBeNull();
    expect(parseAccessKey('123')).toBeNull();
  });

  it('accepts keys that embed a valid CNPJ', () => {
    const cnpj = generateCnpj();
    const base = `352603${cnpj}55001000000001100000001`.slice(0, 43);
    const key = base + String(accessKeyCheckDigit(base));

    expect(parseAccessKey(key)?.cnpjValid).toBe(true);
  });
});

describe('CNS', () => {
  it('validates generated definitive and provisional numbers', () => {
    for (let index = 0; index < 20; index += 1) {
      expect(isValidCns(generateCns({ definitive: true }))).toBe(true);
      expect(isValidCns(generateCns({ definitive: false }))).toBe(true);
    }
  });

  it('rejects wrong lengths, prefixes and check digits', () => {
    const cns = generateCns();

    expect(isValidCns(cns.slice(0, 14))).toBe(false);
    expect(isValidCns(`3${cns.slice(1)}`)).toBe(false);
    expect(isValidCns(cns.slice(0, 14) + String((Number(cns[14]) + 1) % 10))).toBe(false);
  });
});

describe('document masks', () => {
  it('formats and strips CPF, CNPJ (also alphanumeric) and CEP, line by line', () => {
    expect(maskDocuments('52998224725\n11222333000181\n01310100\n12ABC34501DE35\nhello', 'format')).toBe(
      '529.982.247-25\n11.222.333/0001-81\n01310-100\n12.ABC.345/01DE-35\nhello',
    );
    expect(maskDocuments('529.982.247-25\n11.222.333/0001-81\n01310-100\n12.ABC.345/01DE-35\n 123 ', 'strip')).toBe(
      '52998224725\n11222333000181\n01310100\n12ABC34501DE35\n123',
    );
  });
});
