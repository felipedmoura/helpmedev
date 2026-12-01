/**
 * Laravel snippets for the web tools covered by the native package (`packages/laravel`, ADR 0029). Keyed by web
 * tool id. These tools run in the browser, so this is the only way to call them from a Laravel app without Node.
 */

const documents = 'HelpMeDev\\Laravel\\Documents';
const rules = 'HelpMeDev\\Laravel\\Rules';
const dates = 'HelpMeDev\\Laravel\\Dates';
const email = 'HelpMeDev\\Laravel\\Email';
const security = 'HelpMeDev\\Laravel\\Security';
const cards = 'HelpMeDev\\Laravel\\Cards';
const banking = 'HelpMeDev\\Laravel\\Banking';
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
  'cns-validator': validator('Cns', '700000000000005'),
  'cns-generator': generator('Cns', 'Cns::generate(definitive: true);'),
  'nfe-access-key-validator': [
    `use ${rules}\\NfeAccessKey;`,
    `use ${documents}\\NfeAccessKey as NfeAccessKeyDocument;`,
    ``,
    `// Form validation`,
    `$request->validate(['key' => ['required', new NfeAccessKey]]);`,
    ``,
    `// Read the parts of a key (null when invalid)`,
    `$info = NfeAccessKeyDocument::parse($key);`,
    `$info?->uf;        // 'SP'`,
    `$info?->model;     // '55' (NF-e)`,
    `$info?->cnpjValid; // true`,
  ].join('\n'),
  'nfe-access-key-generator': generator('NfeAccessKey', "NfeAccessKey::generate(uf: 'RJ', model: '65');"),
  'credit-card-validator': [
    `use ${rules}\\CreditCard;`,
    `use ${cards}\\CreditCard as Card;`,
    ``,
    `// Form validation: Luhn and the length of the detected brand`,
    `$request->validate(['card' => ['required', new CreditCard]]);`,
    ``,
    `$result = Card::validate('4111 1111 1111 1111');`,
    `$result->valid; // true`,
    `$result->brand; // CardBrand::Visa`,
  ].join('\n'),
  'credit-card-generator': [
    `use ${cards}\\{CardBrand, CreditCard};`,
    ``,
    `$card = CreditCard::generate(CardBrand::Visa); // null picks a brand`,
    `$card->number; $card->expiry; $card->cvv; // passes Luhn, belongs to nobody: tests only`,
  ].join('\n'),
  'bank-account-validator': [
    `use ${rules}\\BankAccount;`,
    `use ${banking}\\Bank;`,
    ``,
    `// "agency[-dv] account-dv"; Banco do Brasil, Bradesco and Itaú`,
    `$request->validate(['account' => ['required', new BankAccount(Bank::Itau)]]);`,
  ].join('\n'),
  'bank-account-generator': [
    `use ${banking}\\{Bank, BankAccount};`,
    ``,
    `BankAccount::generate(Bank::Bradesco)->format(); // '7410-1 / 8975347-3' (tests only)`,
  ].join('\n'),
  'csp-analyzer': [
    `use ${security}\\Csp;`,
    ``,
    `$analysis = Csp::analyze($response->header('Content-Security-Policy')); // null when empty`,
    `$analysis->has('unsafe_inline'); // true when a script directive allows inline code without a nonce`,
    `foreach ($analysis->findings as $finding) {`,
    `    // $finding->code ('no_base_uri'), ->level (Level::Warn), ->params (['directive' => 'script-src'])`,
    `}`,
  ].join('\n'),
  'email-auth-check': [
    `use HelpMeDev\\Laravel\\Facades\\HelpMeDev;`,
    `use ${email}\\EmailAuth;`,
    `use HelpMeDev\\Laravel\\Network\\Enums\\DnsRecordType;`,
    ``,
    `$txt = fn (string $name) => HelpMeDev::dnsLookup($name, [DnsRecordType::Txt])->values(DnsRecordType::Txt);`,
    ``,
    `$spf = EmailAuth::analyzeSpf($txt('example.com'));`,
    `$dmarc = EmailAuth::analyzeDmarc($txt('_dmarc.example.com'));`,
    `$dkim = EmailAuth::analyzeDkim($txt('selector1._domainkey.example.com'));`,
    ``,
    `$spf->has('spf_strict'); // findings carry a stable code, a level and params`,
  ].join('\n'),
};
