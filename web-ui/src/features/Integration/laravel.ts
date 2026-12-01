/**
 * Laravel snippets for the web tools covered by the native package (`packages/laravel`, ADR 0029). Keyed by web
 * tool id. These tools run in the browser, so this is the only way to call them from a Laravel app without Node.
 */

const documents = 'HelpMeDev\\Laravel\\Documents';
const rules = 'HelpMeDev\\Laravel\\Rules';
const dates = 'HelpMeDev\\Laravel\\Dates';
const payments = 'HelpMeDev\\Laravel\\Payments';

function validator(rule: string, example: string): string {
  return [
    `use ${rules}\\${rule};`,
    `use ${documents}\\${rule} as ${rule}Document;`,
    ``,
    `// Form validation`,
    `$request->validate(['document' => ['required', new ${rule}]]);`,
    ``,
    `// Plain check`,
    `${rule}Document::isValid('${example}'); // true or false`,
  ].join('\n');
}

function generator(klass: string, call: string): string {
  return [`use ${documents}\\${klass};`, ``, `${call} // synthetic number, valid but not real: tests only`].join('\n');
}

const businessDays = [
  `use ${dates}\\BusinessDays;`,
  ``,
  `BusinessDays::between(new DateTimeImmutable('2026-04-27'), new DateTimeImmutable('2026-05-01')); // 3`,
  `BusinessDays::add(new DateTimeImmutable('2026-04-30'), 1)->format('Y-m-d'); // '2026-05-04'`,
  `// Pass true as the last argument to also skip carnival and Corpus Christi.`,
].join('\n');

export const laravelSnippets: Readonly<Record<string, string>> = {
  'cpf-validator': validator('Cpf', '529.982.247-25'),
  'cpf-generator': generator('Cpf', "Cpf::generate(formatted: true, uf: 'SP');"),
  'cnpj-validator': validator('Cnpj', '11.222.333/0001-81'),
  'cnpj-generator': generator('Cnpj', 'Cnpj::generate(formatted: true, alphanumeric: true);'),
  'pis-pasep-validator': validator('Pis', '123.45678.90-0'),
  'pis-pasep-generator': generator('Pis', 'Pis::generate(formatted: true);'),
  'cnh-validator': validator('Cnh', '02650306461'),
  'cnh-generator': generator('Cnh', 'Cnh::generate();'),
  'renavam-validator': validator('Renavam', '12345678900'),
  'renavam-generator': generator('Renavam', 'Renavam::generate();'),
  'voter-id-validator': validator('VoterId', '106644440302'),
  'voter-id-generator': generator('VoterId', "VoterId::generate(uf: 'SP');"),
  'cep-generator': generator('Cep', "Cep::generate(formatted: true, uf: 'SP');"),
  'document-mask': [
    `use ${documents}\\DocumentMask;`,
    ``,
    `DocumentMask::format('11222333000181'); // '11.222.333/0001-81'`,
    `DocumentMask::strip('529.982.247-25'); // '52998224725'`,
  ].join('\n'),
  'boleto-validator': [
    `use ${rules}\\Boleto;`,
    `use ${payments}\\Boleto as BoletoParser;`,
    ``,
    `// Form validation`,
    `$request->validate(['line' => ['required', new Boleto]]);`,
    ``,
    `// Bank (47 digits) or utility (48 digits) typeable line`,
    `$info = BoletoParser::parse($line); // null when invalid`,
    `$info?->bank;    // '341'`,
    `$info?->cents;   // 12345`,
    `$info?->dueDate; // DateTimeImmutable|null`,
  ].join('\n'),
  'pix-generator': [
    `use ${payments}\\{Pix, PixPayment};`,
    ``,
    `$code = Pix::build(new PixPayment(`,
    `    key: 'fulano@example.com',`,
    `    name: 'José da Silva',`,
    `    city: 'São Paulo',`,
    `    amount: '12.50',   // null lets the payer choose`,
    `    txid: 'ABC123',`,
    `)); // "copia e cola"; throws InvalidPixException naming the invalid field`,
  ].join('\n'),
  'pix-decoder': [
    `use ${payments}\\Pix;`,
    ``,
    `$info = Pix::parse($code); // null when it is not a BR Code`,
    `$info->crcValid; // false for a corrupted or edited code`,
    `$info->key;      // 'fulano@example.com'`,
    `$info->amount;   // '12.50'`,
    `$info->dynamic;  // true when it points to a payment URL`,
  ].join('\n'),
  'business-days': businessDays,
  'add-business-days': businessDays,
  'brazilian-holidays': [
    `use ${dates}\\BrazilianHolidays;`,
    ``,
    `foreach (BrazilianHolidays::of(2026) as $holiday) {`,
    `    // $holiday->id (HolidayId), ->date (DateTimeImmutable), ->optional (carnival, Corpus Christi)`,
    `}`,
    `BrazilianHolidays::easter(2026)->format('Y-m-d'); // '2026-04-05'`,
  ].join('\n'),
};
