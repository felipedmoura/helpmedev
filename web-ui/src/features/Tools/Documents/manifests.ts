import {
  Building2,
  Car,
  CreditCard,
  FileBadge,
  FileCheck2,
  Fingerprint,
  IdCard,
  Landmark,
  MapPin,
  ScrollText,
  User,
  Vote,
  BadgeCheck,
  Hash,
  Receipt,
} from 'lucide-react';

import { ToolCategory } from '_enums/Tool/ToolCategory';
import { defineKitTool, lazyNamed } from '_features/Tools/Kit/define';
import { fourLocales } from '_features/Tools/Kit/messages';

import type * as Components from './components';

const load = (name: keyof typeof Components) => lazyNamed(() => import('./components'), name);

const gen = ToolCategory.Generators;
const val = ToolCategory.Validators;

/* ------------------------------------------------------------------ generators */

export const cpfGenerator = defineKitTool({
  id: 'cpf-generator',
  category: gen,
  icon: User,
  tags: ['cpf', 'gerador', 'generator', 'brazil', 'documento', 'tax id'],
  name: fourLocales('CPF Generator', 'Gerador de CPF', 'Generador de CPF', 'Générateur de CPF'),
  description: fourLocales(
    'Generate valid CPF numbers for testing, optionally for a given state.',
    'Gere números de CPF válidos para testes, opcionalmente de um estado.',
    'Genera números de CPF válidos para pruebas, opcionalmente de un estado.',
    'Générez des numéros de CPF valides pour vos tests, éventuellement pour un État.',
  ),
  component: load('CpfGenerator'),
});

export const cnpjGenerator = defineKitTool({
  id: 'cnpj-generator',
  category: gen,
  icon: Building2,
  tags: ['cnpj', 'gerador', 'generator', 'brazil', 'empresa', 'company', 'alphanumeric'],
  name: fourLocales('CNPJ Generator', 'Gerador de CNPJ', 'Generador de CNPJ', 'Générateur de CNPJ'),
  description: fourLocales(
    'Generate valid CNPJ numbers, including the alphanumeric format.',
    'Gere números de CNPJ válidos, inclusive no formato alfanumérico.',
    'Genera números de CNPJ válidos, incluido el formato alfanumérico.',
    'Générez des numéros de CNPJ valides, y compris au format alphanumérique.',
  ),
  extra: fourLocales(
    { alphanumeric: 'Alphanumeric' },
    { alphanumeric: 'Alfanumérico' },
    { alphanumeric: 'Alfanumérico' },
    { alphanumeric: 'Alphanumérique' },
  ),
  component: load('CnpjGenerator'),
});

export const pisGenerator = defineKitTool({
  id: 'pis-pasep-generator',
  category: gen,
  icon: Hash,
  tags: ['pis', 'pasep', 'nis', 'nit', 'gerador', 'generator', 'brazil'],
  name: fourLocales('PIS/PASEP Generator', 'Gerador de PIS/PASEP', 'Generador de PIS/PASEP', 'Générateur de PIS/PASEP'),
  description: fourLocales(
    'Generate valid PIS/PASEP numbers.',
    'Gere números de PIS/PASEP válidos.',
    'Genera números de PIS/PASEP válidos.',
    'Générez des numéros PIS/PASEP valides.',
  ),
  component: load('PisGenerator'),
});

export const renavamGenerator = defineKitTool({
  id: 'renavam-generator',
  category: gen,
  icon: Car,
  tags: ['renavam', 'gerador', 'generator', 'veiculo', 'vehicle', 'brazil'],
  name: fourLocales('RENAVAM Generator', 'Gerador de RENAVAM', 'Generador de RENAVAM', 'Générateur de RENAVAM'),
  description: fourLocales(
    'Generate valid RENAVAM vehicle registration numbers.',
    'Gere números de RENAVAM válidos.',
    'Genera números de RENAVAM válidos.',
    'Générez des numéros RENAVAM valides.',
  ),
  component: load('RenavamGenerator'),
});

export const cnhGenerator = defineKitTool({
  id: 'cnh-generator',
  category: gen,
  icon: IdCard,
  tags: ['cnh', 'carteira', 'habilitacao', 'driver license', 'gerador', 'generator', 'brazil'],
  name: fourLocales('Driver License (CNH) Generator', 'Gerador de CNH', 'Generador de CNH', 'Générateur de CNH'),
  description: fourLocales(
    'Generate valid CNH (Brazilian driver license) numbers.',
    'Gere números de CNH (carteira de habilitação) válidos.',
    'Genera números de CNH (licencia de conducir brasileña) válidos.',
    'Générez des numéros de CNH (permis de conduire brésilien) valides.',
  ),
  component: load('CnhGenerator'),
});

export const voterIdGenerator = defineKitTool({
  id: 'voter-id-generator',
  category: gen,
  icon: Vote,
  tags: ['titulo', 'eleitor', 'voter', 'gerador', 'generator', 'brazil'],
  name: fourLocales(
    'Voter ID Generator',
    'Gerador de Título de Eleitor',
    'Generador de Título de Elector',
    "Générateur de carte d'électeur",
  ),
  description: fourLocales(
    'Generate valid voter registration numbers, optionally for a state.',
    'Gere números de título de eleitor válidos, opcionalmente de um estado.',
    'Genera números de título de elector válidos, opcionalmente de un estado.',
    "Générez des numéros d'électeur valides, éventuellement pour un État.",
  ),
  component: load('VoterIdGenerator'),
});

export const rgGenerator = defineKitTool({
  id: 'rg-generator',
  category: gen,
  icon: IdCard,
  tags: ['rg', 'identidade', 'identity', 'gerador', 'generator', 'brazil'],
  name: fourLocales('RG Generator', 'Gerador de RG', 'Generador de RG', 'Générateur de RG'),
  description: fourLocales(
    'Generate RG numbers (São Paulo format with check digit).',
    'Gere números de RG (formato de São Paulo com dígito verificador).',
    'Genera números de RG (formato de São Paulo con dígito verificador).',
    'Générez des numéros de RG (format de São Paulo avec chiffre de contrôle).',
  ),
  component: load('RgGenerator'),
});

export const cepGenerator = defineKitTool({
  id: 'cep-generator',
  category: gen,
  icon: MapPin,
  tags: ['cep', 'postal code', 'zip', 'gerador', 'generator', 'brazil'],
  name: fourLocales('CEP Generator', 'Gerador de CEP', 'Generador de CEP', 'Générateur de CEP'),
  description: fourLocales(
    'Generate postal codes inside the real range of each Brazilian state.',
    'Gere CEPs dentro da faixa real de cada estado brasileiro.',
    'Genera códigos postales dentro del rango real de cada estado brasileño.',
    'Générez des codes postaux dans la plage réelle de chaque État brésilien.',
  ),
  component: load('CepGenerator'),
});

export const certificateGenerator = defineKitTool({
  id: 'certificate-generator',
  category: gen,
  icon: ScrollText,
  tags: [
    'certidao',
    'certificate',
    'nascimento',
    'casamento',
    'obito',
    'birth',
    'marriage',
    'death',
    'gerador',
    'generator',
  ],
  name: fourLocales(
    'Certificate Generator',
    'Gerador de Certidões',
    'Generador de Certificados',
    "Générateur d'actes civils",
  ),
  description: fourLocales(
    'Generate 32-digit civil registry numbers for birth, marriage and death certificates.',
    'Gere números de matrícula de 32 dígitos para certidões de nascimento, casamento e óbito.',
    'Genera números de matrícula de 32 dígitos para actas de nacimiento, matrimonio y defunción.',
    "Générez des numéros d'état civil à 32 chiffres pour les actes de naissance, mariage et décès.",
  ),
  extra: fourLocales(
    { type: 'Certificate type', birth: 'Birth', marriage: 'Marriage', death: 'Death' },
    { type: 'Tipo de certidão', birth: 'Nascimento', marriage: 'Casamento', death: 'Óbito' },
    { type: 'Tipo de acta', birth: 'Nacimiento', marriage: 'Matrimonio', death: 'Defunción' },
    { type: "Type d'acte", birth: 'Naissance', marriage: 'Mariage', death: 'Décès' },
  ),
  component: load('CertificateGenerator'),
});

export const stateRegistrationGenerator = defineKitTool({
  id: 'state-registration-generator',
  category: gen,
  icon: FileBadge,
  tags: ['inscricao estadual', 'ie', 'icms', 'state registration', 'gerador', 'generator', 'brazil'],
  name: fourLocales(
    'State Registration (IE) Generator',
    'Gerador de Inscrição Estadual',
    'Generador de Inscripción Estatal',
    "Générateur d'inscription d'État (IE)",
  ),
  description: fourLocales(
    'Generate valid ICMS state registration numbers for most Brazilian states.',
    'Gere inscrições estaduais (ICMS) válidas para a maioria dos estados.',
    'Genera inscripciones estatales (ICMS) válidas para la mayoría de los estados.',
    "Générez des inscriptions d'État (ICMS) valides pour la plupart des États.",
  ),
  component: load('StateRegistrationGenerator'),
});

export const creditCardGenerator = defineKitTool({
  id: 'credit-card-generator',
  category: gen,
  icon: CreditCard,
  tags: ['credit card', 'cartao', 'luhn', 'visa', 'mastercard', 'amex', 'elo', 'gerador', 'generator', 'test'],
  name: fourLocales(
    'Credit Card Generator',
    'Gerador de Cartão de Crédito',
    'Generador de Tarjeta de Crédito',
    'Générateur de carte bancaire',
  ),
  description: fourLocales(
    'Generate Luhn-valid card numbers with expiry and CVV for test environments. They are not real accounts.',
    'Gere números de cartão válidos (Luhn) com validade e CVV para ambientes de teste. Não são contas reais.',
    'Genera números de tarjeta válidos (Luhn) con vencimiento y CVV para entornos de prueba. No son cuentas reales.',
    'Générez des numéros de carte valides (Luhn) avec expiration et CVV pour des tests. Ce ne sont pas de vrais comptes.',
  ),
  extra: fourLocales(
    { brand: 'Brand', anyBrand: 'Any brand', spaces: 'Group digits' },
    { brand: 'Bandeira', anyBrand: 'Qualquer bandeira', spaces: 'Agrupar dígitos' },
    { brand: 'Marca', anyBrand: 'Cualquier marca', spaces: 'Agrupar dígitos' },
    { brand: 'Marque', anyBrand: "N'importe quelle marque", spaces: 'Grouper les chiffres' },
  ),
  component: load('CreditCardGenerator'),
});

export const bankAccountGenerator = defineKitTool({
  id: 'bank-account-generator',
  category: gen,
  icon: Landmark,
  tags: ['conta', 'bancaria', 'bank account', 'agencia', 'banco', 'gerador', 'generator', 'brazil'],
  name: fourLocales(
    'Bank Account Generator',
    'Gerador de Conta Bancária',
    'Generador de Cuenta Bancaria',
    'Générateur de compte bancaire',
  ),
  description: fourLocales(
    'Generate agency and account numbers with valid check digits (Banco do Brasil, Bradesco, Itaú).',
    'Gere agência e conta com dígitos verificadores válidos (Banco do Brasil, Bradesco, Itaú).',
    'Genera agencia y cuenta con dígitos verificadores válidos (Banco do Brasil, Bradesco, Itaú).',
    'Générez agence et compte avec des chiffres de contrôle valides (Banco do Brasil, Bradesco, Itaú).',
  ),
  extra: fourLocales({ bank: 'Bank' }, { bank: 'Banco' }, { bank: 'Banco' }, { bank: 'Banque' }),
  component: load('BankAccountGenerator'),
});

/* ------------------------------------------------------------------ validators */

export const cpfValidator = defineKitTool({
  id: 'cpf-validator',
  category: val,
  icon: BadgeCheck,
  tags: ['cpf', 'validador', 'validator', 'brazil', 'check'],
  name: fourLocales('CPF Validator', 'Validador de CPF', 'Validador de CPF', 'Validateur de CPF'),
  description: fourLocales(
    'Check whether CPF numbers are valid (check digits and format).',
    'Verifique se números de CPF são válidos (dígitos verificadores e formato).',
    'Comprueba si los números de CPF son válidos (dígitos verificadores y formato).',
    'Vérifiez si des numéros de CPF sont valides (chiffres de contrôle et format).',
  ),
  component: load('CpfValidator'),
});

export const cnpjValidator = defineKitTool({
  id: 'cnpj-validator',
  category: val,
  icon: BadgeCheck,
  tags: ['cnpj', 'validador', 'validator', 'brazil', 'check', 'alphanumeric'],
  name: fourLocales('CNPJ Validator', 'Validador de CNPJ', 'Validador de CNPJ', 'Validateur de CNPJ'),
  description: fourLocales(
    'Check whether CNPJ numbers are valid, numeric or alphanumeric.',
    'Verifique se números de CNPJ são válidos, numéricos ou alfanuméricos.',
    'Comprueba si los números de CNPJ son válidos, numéricos o alfanuméricos.',
    'Vérifiez si des numéros de CNPJ sont valides, numériques ou alphanumériques.',
  ),
  component: load('CnpjValidator'),
});

export const pisValidator = defineKitTool({
  id: 'pis-pasep-validator',
  category: val,
  icon: BadgeCheck,
  tags: ['pis', 'pasep', 'nis', 'validador', 'validator', 'brazil'],
  name: fourLocales(
    'PIS/PASEP Validator',
    'Validador de PIS/PASEP',
    'Validador de PIS/PASEP',
    'Validateur de PIS/PASEP',
  ),
  description: fourLocales(
    'Check whether PIS/PASEP numbers are valid.',
    'Verifique se números de PIS/PASEP são válidos.',
    'Comprueba si los números de PIS/PASEP son válidos.',
    'Vérifiez si des numéros PIS/PASEP sont valides.',
  ),
  component: load('PisValidator'),
});

export const renavamValidator = defineKitTool({
  id: 'renavam-validator',
  category: val,
  icon: BadgeCheck,
  tags: ['renavam', 'validador', 'validator', 'veiculo', 'vehicle', 'brazil'],
  name: fourLocales('RENAVAM Validator', 'Validador de RENAVAM', 'Validador de RENAVAM', 'Validateur de RENAVAM'),
  description: fourLocales(
    'Check whether RENAVAM numbers are valid (9 or 11 digits).',
    'Verifique se números de RENAVAM são válidos (9 ou 11 dígitos).',
    'Comprueba si los números de RENAVAM son válidos (9 u 11 dígitos).',
    'Vérifiez si des numéros RENAVAM sont valides (9 ou 11 chiffres).',
  ),
  component: load('RenavamValidator'),
});

export const cnhValidator = defineKitTool({
  id: 'cnh-validator',
  category: val,
  icon: BadgeCheck,
  tags: ['cnh', 'carteira', 'habilitacao', 'driver license', 'validador', 'validator', 'brazil'],
  name: fourLocales('Driver License (CNH) Validator', 'Validador de CNH', 'Validador de CNH', 'Validateur de CNH'),
  description: fourLocales(
    'Check whether CNH numbers are valid.',
    'Verifique se números de CNH são válidos.',
    'Comprueba si los números de CNH son válidos.',
    'Vérifiez si des numéros de CNH sont valides.',
  ),
  component: load('CnhValidator'),
});

export const voterIdValidator = defineKitTool({
  id: 'voter-id-validator',
  category: val,
  icon: BadgeCheck,
  tags: ['titulo', 'eleitor', 'voter', 'validador', 'validator', 'brazil'],
  name: fourLocales(
    'Voter ID Validator',
    'Validador de Título de Eleitor',
    'Validador de Título de Elector',
    "Validateur de carte d'électeur",
  ),
  description: fourLocales(
    'Check whether voter registration numbers are valid.',
    'Verifique se números de título de eleitor são válidos.',
    'Comprueba si los números de título de elector son válidos.',
    "Vérifiez si des numéros d'électeur sont valides.",
  ),
  component: load('VoterIdValidator'),
});

export const rgValidator = defineKitTool({
  id: 'rg-validator',
  category: val,
  icon: BadgeCheck,
  tags: ['rg', 'identidade', 'identity', 'validador', 'validator', 'brazil'],
  name: fourLocales('RG Validator', 'Validador de RG', 'Validador de RG', 'Validateur de RG'),
  description: fourLocales(
    'Check RG numbers against the São Paulo check-digit rule (other states have no public rule).',
    'Valide RGs pela regra de dígito verificador de São Paulo (outros estados não têm regra pública).',
    'Valida RG con la regla de dígito verificador de São Paulo (otros estados no tienen regla pública).',
    'Validez des RG avec la règle de São Paulo (les autres États n’ont pas de règle publique).',
  ),
  component: load('RgValidator'),
});

export const certificateValidator = defineKitTool({
  id: 'certificate-validator',
  category: val,
  icon: FileCheck2,
  tags: ['certidao', 'certificate', 'nascimento', 'casamento', 'obito', 'validador', 'validator'],
  name: fourLocales(
    'Certificate Validator',
    'Validador de Certidões',
    'Validador de Certificados',
    "Validateur d'actes civils",
  ),
  description: fourLocales(
    'Check the check digits of 32-digit civil registry numbers.',
    'Verifique os dígitos verificadores de matrículas de certidões de 32 dígitos.',
    'Comprueba los dígitos verificadores de matrículas de 32 dígitos.',
    "Vérifiez les chiffres de contrôle des numéros d'état civil à 32 chiffres.",
  ),
  component: load('CertificateValidator'),
});

export const creditCardValidator = defineKitTool({
  id: 'credit-card-validator',
  category: val,
  icon: CreditCard,
  tags: ['credit card', 'cartao', 'luhn', 'visa', 'mastercard', 'validador', 'validator'],
  name: fourLocales(
    'Credit Card Validator',
    'Validador de Cartão de Crédito',
    'Validador de Tarjeta de Crédito',
    'Validateur de carte bancaire',
  ),
  description: fourLocales(
    'Check the Luhn checksum and length of card numbers and detect the brand. Nothing leaves your browser.',
    'Verifique o checksum Luhn e o tamanho de números de cartão e detecte a bandeira. Nada sai do seu navegador.',
    'Comprueba el checksum Luhn y la longitud de números de tarjeta y detecta la marca. Nada sale de tu navegador.',
    'Vérifiez la somme de contrôle Luhn et la longueur des numéros de carte et détectez la marque. Rien ne quitte votre navigateur.',
  ),
  extra: fourLocales({ brand: 'Brand' }, { brand: 'Bandeira' }, { brand: 'Marca' }, { brand: 'Marque' }),
  component: load('CreditCardValidator'),
});

export const bankAccountValidator = defineKitTool({
  id: 'bank-account-validator',
  category: val,
  icon: Receipt,
  tags: ['conta', 'bancaria', 'bank account', 'agencia', 'banco', 'validador', 'validator'],
  name: fourLocales(
    'Bank Account Validator',
    'Validador de Conta Bancária',
    'Validador de Cuenta Bancaria',
    'Validateur de compte bancaire',
  ),
  description: fourLocales(
    'Check agency and account check digits (Banco do Brasil, Bradesco, Itaú).',
    'Verifique os dígitos de agência e conta (Banco do Brasil, Bradesco, Itaú).',
    'Comprueba los dígitos de agencia y cuenta (Banco do Brasil, Bradesco, Itaú).',
    "Vérifiez les chiffres d'agence et de compte (Banco do Brasil, Bradesco, Itaú).",
  ),
  extra: fourLocales({ bank: 'Bank' }, { bank: 'Banco' }, { bank: 'Banco' }, { bank: 'Banque' }),
  component: load('BankAccountValidator'),
});

export const stateRegistrationValidator = defineKitTool({
  id: 'state-registration-validator',
  category: val,
  icon: Fingerprint,
  tags: ['inscricao estadual', 'ie', 'icms', 'state registration', 'validador', 'validator', 'brazil'],
  name: fourLocales(
    'State Registration (IE) Validator',
    'Validador de Inscrição Estadual',
    'Validador de Inscripción Estatal',
    "Validateur d'inscription d'État (IE)",
  ),
  description: fourLocales(
    'Check ICMS state registration numbers for the selected state.',
    'Verifique inscrições estaduais (ICMS) do estado selecionado.',
    'Comprueba inscripciones estatales (ICMS) del estado seleccionado.',
    "Vérifiez les inscriptions d'État (ICMS) de l'État choisi.",
  ),
  component: load('StateRegistrationValidator'),
});

export const documentTools = [
  cpfGenerator,
  cnpjGenerator,
  rgGenerator,
  cnhGenerator,
  pisGenerator,
  renavamGenerator,
  voterIdGenerator,
  stateRegistrationGenerator,
  certificateGenerator,
  cepGenerator,
  bankAccountGenerator,
  creditCardGenerator,
  cpfValidator,
  cnpjValidator,
  rgValidator,
  cnhValidator,
  pisValidator,
  renavamValidator,
  voterIdValidator,
  stateRegistrationValidator,
  certificateValidator,
  bankAccountValidator,
  creditCardValidator,
];
