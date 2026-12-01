/**
 * Laravel snippets for the web tools covered by the native package (`packages/laravel`, ADR 0029). Keyed by web
 * tool id. These tools run in the browser, so this is the only way to call them from a Laravel app without Node.
 */

const documents = 'HelpMeDev\\Laravel\\Documents';
const rules = 'HelpMeDev\\Laravel\\Rules';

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
};
