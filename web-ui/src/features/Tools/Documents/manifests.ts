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
  QrCode,
  ScanBarcode,
  FileText,
  HeartPulse,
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

/* ------------------------------------------------------------------ Pix, boleto, fiscal key, CNS */

export const pixGenerator = defineKitTool({
  id: 'pix-generator',
  category: gen,
  icon: QrCode,
  tags: ['pix', 'br code', 'copia e cola', 'qr', 'pagamento', 'payment', 'brcode', 'bacen', 'emv'],
  name: fourLocales(
    'Pix "Copia e Cola" Generator',
    'Gerador de Pix Copia e Cola',
    'Generador de Pix Copia y Pega',
    'Générateur Pix « copier-coller »',
  ),
  description: fourLocales(
    'Build a static Pix BR Code (copy and paste) with a valid CRC16 from a key, name, city and optional amount.',
    'Monte um BR Code Pix estático (copia e cola) com CRC16 válido a partir de chave, nome, cidade e valor opcional.',
    'Crea un BR Code Pix estático (copia y pega) con CRC16 válido a partir de clave, nombre, ciudad y valor opcional.',
    'Construisez un BR Code Pix statique (copier-coller) avec un CRC16 valide à partir de la clé, du nom, de la ville et d’un montant facultatif.',
  ),
  extra: fourLocales(
    {
      pixKey: 'Pix key',
      qrCode: 'QR code',
      qrAlt: 'QR code of the Pix payment',
      qrHint: 'Scan it with any banking app. Check the receiver and amount before paying.',
      fillValues: 'Enter a Pix key to build the code.',
      receiverName: 'Receiver name',
      city: 'City',
      amountOptional: 'Amount (optional)',
      txid: 'Transaction id (optional)',
      message: 'Message (optional)',
      brCode: 'Pix copy and paste',
      staticNote:
        'Static code: the payer can reuse it. Name and city are converted to uppercase ASCII, as the Pix spec requires.',
      error_key: 'Enter a Pix key (up to 77 characters).',
      error_name: 'Enter the receiver name.',
      error_city: 'Enter the city.',
      error_amount: 'Use an amount like 12.50 (at most 2 decimals).',
      error_txid: 'The transaction id accepts only letters and digits (up to 25).',
      error_size: 'The key and message together are too long.',
    },
    {
      pixKey: 'Chave Pix',
      qrCode: 'QR code',
      qrAlt: 'QR code do pagamento Pix',
      qrHint: 'Escaneie com qualquer app de banco. Confira recebedor e valor antes de pagar.',
      fillValues: 'Informe uma chave Pix para montar o código.',
      receiverName: 'Nome do recebedor',
      city: 'Cidade',
      amountOptional: 'Valor (opcional)',
      txid: 'Identificador da transação (opcional)',
      message: 'Mensagem (opcional)',
      brCode: 'Pix copia e cola',
      staticNote:
        'Código estático: o pagador pode reutilizá-lo. Nome e cidade são convertidos para ASCII maiúsculo, como exige a especificação do Pix.',
      error_key: 'Informe a chave Pix (até 77 caracteres).',
      error_name: 'Informe o nome do recebedor.',
      error_city: 'Informe a cidade.',
      error_amount: 'Use um valor como 12,50 (no máximo 2 casas decimais).',
      error_txid: 'O identificador aceita apenas letras e dígitos (até 25).',
      error_size: 'A chave e a mensagem juntas são longas demais.',
    },
    {
      pixKey: 'Clave Pix',
      qrCode: 'Código QR',
      qrAlt: 'Código QR del pago Pix',
      qrHint: 'Escanéalo con cualquier app bancaria. Comprueba receptor e importe antes de pagar.',
      fillValues: 'Introduce una clave Pix para crear el código.',
      receiverName: 'Nombre del receptor',
      city: 'Ciudad',
      amountOptional: 'Importe (opcional)',
      txid: 'Identificador de transacción (opcional)',
      message: 'Mensaje (opcional)',
      brCode: 'Pix copia y pega',
      staticNote:
        'Código estático: el pagador puede reutilizarlo. Nombre y ciudad se convierten a ASCII en mayúsculas, como exige la especificación de Pix.',
      error_key: 'Introduce la clave Pix (hasta 77 caracteres).',
      error_name: 'Introduce el nombre del receptor.',
      error_city: 'Introduce la ciudad.',
      error_amount: 'Usa un importe como 12,50 (máximo 2 decimales).',
      error_txid: 'El identificador solo admite letras y dígitos (hasta 25).',
      error_size: 'La clave y el mensaje juntos son demasiado largos.',
    },
    {
      pixKey: 'Clé Pix',
      qrCode: 'QR code',
      qrAlt: 'QR code du paiement Pix',
      qrHint: 'Scannez-le avec n’importe quelle appli bancaire. Vérifiez bénéficiaire et montant avant de payer.',
      fillValues: 'Saisissez une clé Pix pour générer le code.',
      receiverName: 'Nom du bénéficiaire',
      city: 'Ville',
      amountOptional: 'Montant (facultatif)',
      txid: 'Identifiant de transaction (facultatif)',
      message: 'Message (facultatif)',
      brCode: 'Pix copier-coller',
      staticNote:
        'Code statique : le payeur peut le réutiliser. Le nom et la ville sont convertis en ASCII majuscules, comme l’exige la spécification Pix.',
      error_key: 'Saisissez la clé Pix (77 caractères maximum).',
      error_name: 'Saisissez le nom du bénéficiaire.',
      error_city: 'Saisissez la ville.',
      error_amount: 'Utilisez un montant comme 12,50 (2 décimales maximum).',
      error_txid: 'L’identifiant n’accepte que des lettres et chiffres (25 maximum).',
      error_size: 'La clé et le message réunis sont trop longs.',
    },
  ),
  references: [{ label: 'Manual do BR Code (Bacen)', url: 'https://www.bcb.gov.br/estabilidadefinanceira/pix' }],
  component: lazyNamed(() => import('./PixGenerator'), 'PixGenerator'),
});

export const pixDecoder = defineKitTool({
  id: 'pix-decoder',
  category: val,
  icon: QrCode,
  tags: ['pix', 'br code', 'copia e cola', 'decode', 'decodificar', 'crc16', 'validator', 'emv'],
  name: fourLocales(
    'Pix BR Code Decoder',
    'Decodificador de Pix Copia e Cola',
    'Decodificador de Pix Copia y Pega',
    'Décodeur de BR Code Pix',
  ),
  description: fourLocales(
    'Read a Pix copy-and-paste code: key, receiver, city, amount, TXID, CRC16 check and the raw EMV fields.',
    'Leia um Pix copia e cola: chave, recebedor, cidade, valor, TXID, verificação do CRC16 e os campos EMV brutos.',
    'Lee un Pix copia y pega: clave, receptor, ciudad, importe, TXID, verificación del CRC16 y los campos EMV en bruto.',
    'Lisez un code Pix copier-coller : clé, bénéficiaire, ville, montant, TXID, contrôle CRC16 et champs EMV bruts.',
  ),
  extra: fourLocales(
    {
      brCode: 'Pix code',
      details: 'Details',
      invalidCode: 'This is not a valid BR Code (the EMV fields do not add up).',
      crc: 'CRC16',
      crcOk: 'valid',
      crcBad: 'does not match (the code was altered or truncated)',
      kind: 'Type',
      dynamic: 'dynamic (points to a URL)',
      static: 'static',
      pixKey: 'Pix key',
      receiverName: 'Receiver',
      city: 'City',
      amount: 'Amount',
      message: 'Message',
      rawFields: 'EMV fields:',
    },
    {
      brCode: 'Código Pix',
      details: 'Detalhes',
      invalidCode: 'Este não é um BR Code válido (os campos EMV não fecham).',
      crc: 'CRC16',
      crcOk: 'válido',
      crcBad: 'não confere (o código foi alterado ou truncado)',
      kind: 'Tipo',
      dynamic: 'dinâmico (aponta para uma URL)',
      static: 'estático',
      pixKey: 'Chave Pix',
      receiverName: 'Recebedor',
      city: 'Cidade',
      amount: 'Valor',
      message: 'Mensagem',
      rawFields: 'Campos EMV:',
    },
    {
      brCode: 'Código Pix',
      details: 'Detalles',
      invalidCode: 'Este no es un BR Code válido (los campos EMV no cuadran).',
      crc: 'CRC16',
      crcOk: 'válido',
      crcBad: 'no coincide (el código fue alterado o truncado)',
      kind: 'Tipo',
      dynamic: 'dinámico (apunta a una URL)',
      static: 'estático',
      pixKey: 'Clave Pix',
      receiverName: 'Receptor',
      city: 'Ciudad',
      amount: 'Importe',
      message: 'Mensaje',
      rawFields: 'Campos EMV:',
    },
    {
      brCode: 'Code Pix',
      details: 'Détails',
      invalidCode: 'Ce n’est pas un BR Code valide (les champs EMV ne concordent pas).',
      crc: 'CRC16',
      crcOk: 'valide',
      crcBad: 'incorrect (le code a été modifié ou tronqué)',
      kind: 'Type',
      dynamic: 'dynamique (pointe vers une URL)',
      static: 'statique',
      pixKey: 'Clé Pix',
      receiverName: 'Bénéficiaire',
      city: 'Ville',
      amount: 'Montant',
      message: 'Message',
      rawFields: 'Champs EMV :',
    },
  ),
  component: load('PixDecoder'),
});

export const boletoValidator = defineKitTool({
  id: 'boleto-validator',
  category: val,
  icon: ScanBarcode,
  tags: ['boleto', 'linha digitavel', 'codigo de barras', 'febraban', 'bancario', 'convenio', 'validator'],
  name: fourLocales('Boleto Validator', 'Validador de Boleto', 'Validador de Boleto', 'Validateur de boleto'),
  description: fourLocales(
    'Validate the check digits of a boleto (bank 47 digits or utility 48 digits) and read its bank, amount and due date.',
    'Valide os dígitos verificadores de um boleto (bancário de 47 dígitos ou de convênio de 48) e leia banco, valor e vencimento.',
    'Valida los dígitos verificadores de un boleto (bancario de 47 dígitos o de convenio de 48) y lee banco, importe y vencimiento.',
    'Validez les chiffres de contrôle d’un boleto (bancaire de 47 chiffres ou de convention de 48) et lisez banque, montant et échéance.',
  ),
  extra: fourLocales(
    { bank: 'Bank', utility: 'Utility / tax collection', dueDate: 'due' },
    { bank: 'Banco', utility: 'Convênio / arrecadação', dueDate: 'venc.' },
    { bank: 'Banco', utility: 'Convenio / recaudación', dueDate: 'venc.' },
    { bank: 'Banque', utility: 'Convention / recouvrement', dueDate: 'éch.' },
  ),
  component: load('BoletoValidator'),
});

const fiscalExtra = fourLocales(
  { model: 'Model', series: 'Series', cnpjInvalid: 'CNPJ check digits do not match' },
  { model: 'Modelo', series: 'Série', cnpjInvalid: 'dígitos do CNPJ não conferem' },
  { model: 'Modelo', series: 'Serie', cnpjInvalid: 'los dígitos del CNPJ no coinciden' },
  { model: 'Modèle', series: 'Série', cnpjInvalid: 'les chiffres du CNPJ ne correspondent pas' },
);

export const accessKeyValidator = defineKitTool({
  id: 'nfe-access-key-validator',
  category: val,
  icon: FileText,
  tags: ['nfe', 'nf-e', 'nfce', 'cte', 'mdfe', 'chave de acesso', 'access key', 'danfe', 'fiscal', 'validator'],
  name: fourLocales(
    'NF-e / CT-e Access Key Validator',
    'Validador de Chave de Acesso NF-e/CT-e',
    'Validador de Clave de Acceso NF-e/CT-e',
    'Validateur de clé d’accès NF-e/CT-e',
  ),
  description: fourLocales(
    'Validate the 44-character access key of NF-e, NFC-e, CT-e and MDF-e and break it into state, month, CNPJ, series and number.',
    'Valide a chave de acesso de 44 caracteres de NF-e, NFC-e, CT-e e MDF-e e separe UF, mês, CNPJ, série e número.',
    'Valida la clave de acceso de 44 caracteres de NF-e, NFC-e, CT-e y MDF-e y sepárala en estado, mes, CNPJ, serie y número.',
    'Validez la clé d’accès de 44 caractères des NF-e, NFC-e, CT-e et MDF-e et décomposez-la en état, mois, CNPJ, série et numéro.',
  ),
  extra: fiscalExtra,
  component: load('AccessKeyValidator'),
});

export const accessKeyGenerator = defineKitTool({
  id: 'nfe-access-key-generator',
  category: gen,
  icon: FileText,
  tags: ['nfe', 'nf-e', 'nfce', 'cte', 'chave de acesso', 'access key', 'fiscal', 'gerador', 'test data'],
  name: fourLocales(
    'NF-e Access Key Generator',
    'Gerador de Chave de Acesso NF-e',
    'Generador de Clave de Acceso NF-e',
    'Générateur de clé d’accès NF-e',
  ),
  description: fourLocales(
    'Generate 44-digit access keys with a valid check digit for tests (not real documents).',
    'Gere chaves de acesso de 44 dígitos com dígito verificador válido para testes (não são documentos reais).',
    'Genera claves de acceso de 44 dígitos con dígito verificador válido para pruebas (no son documentos reales).',
    'Générez des clés d’accès de 44 chiffres avec chiffre de contrôle valide pour des tests (documents fictifs).',
  ),
  extra: fourLocales({ model: 'Model' }, { model: 'Modelo' }, { model: 'Modelo' }, { model: 'Modèle' }),
  component: load('AccessKeyGenerator'),
});

export const cnsValidator = defineKitTool({
  id: 'cns-validator',
  category: val,
  icon: HeartPulse,
  tags: ['cns', 'cartao sus', 'cartao nacional de saude', 'sus', 'validator', 'validador'],
  name: fourLocales(
    'CNS (SUS Card) Validator',
    'Validador de CNS (Cartão SUS)',
    'Validador de CNS (Tarjeta SUS)',
    'Validateur de CNS (carte SUS)',
  ),
  description: fourLocales(
    'Check whether Brazilian National Health Card (CNS) numbers are valid, definitive or provisional.',
    'Verifique se números do Cartão Nacional de Saúde (CNS) são válidos, definitivos ou provisórios.',
    'Comprueba si los números de la Tarjeta Nacional de Salud (CNS) son válidos, definitivos o provisionales.',
    'Vérifiez si les numéros de la carte nationale de santé (CNS) sont valides, définitifs ou provisoires.',
  ),
  component: load('CnsValidator'),
});

export const cnsGenerator = defineKitTool({
  id: 'cns-generator',
  category: gen,
  icon: HeartPulse,
  tags: ['cns', 'cartao sus', 'cartao nacional de saude', 'sus', 'gerador', 'generator', 'test data'],
  name: fourLocales(
    'CNS (SUS Card) Generator',
    'Gerador de CNS (Cartão SUS)',
    'Generador de CNS (Tarjeta SUS)',
    'Générateur de CNS (carte SUS)',
  ),
  description: fourLocales(
    'Generate valid definitive or provisional CNS numbers for tests.',
    'Gere números de CNS válidos, definitivos ou provisórios, para testes.',
    'Genera números de CNS válidos, definitivos o provisionales, para pruebas.',
    'Générez des numéros CNS valides, définitifs ou provisoires, pour des tests.',
  ),
  extra: fourLocales(
    { definitive: 'Definitive (starts with 1 or 2)' },
    { definitive: 'Definitivo (começa com 1 ou 2)' },
    { definitive: 'Definitivo (empieza por 1 o 2)' },
    { definitive: 'Définitif (commence par 1 ou 2)' },
  ),
  component: load('CnsGenerator'),
});

export const documentMask = defineKitTool({
  id: 'document-mask',
  category: ToolCategory.Text,
  icon: Hash,
  tags: ['cpf', 'cnpj', 'cep', 'mask', 'mascara', 'format', 'formatar', 'remover pontuacao', 'strip', 'lote', 'batch'],
  name: fourLocales(
    'CPF / CNPJ / CEP Mask',
    'Máscara de CPF / CNPJ / CEP',
    'Máscara de CPF / CNPJ / CEP',
    'Masque CPF / CNPJ / CEP',
  ),
  description: fourLocales(
    'Add or remove the punctuation of many CPF, CNPJ (including alphanumeric) and CEP numbers at once, one per line.',
    'Adicione ou remova a pontuação de vários CPF, CNPJ (inclusive alfanumérico) e CEP de uma vez, um por linha.',
    'Añade o quita la puntuación de muchos CPF, CNPJ (incluido alfanumérico) y CEP a la vez, uno por línea.',
    'Ajoutez ou retirez la ponctuation de nombreux CPF, CNPJ (y compris alphanumériques) et CEP d’un coup, un par ligne.',
  ),
  extra: fourLocales(
    { mode: 'Action', modeFormat: 'Add punctuation', modeStrip: 'Remove punctuation' },
    { mode: 'Ação', modeFormat: 'Adicionar pontuação', modeStrip: 'Remover pontuação' },
    { mode: 'Acción', modeFormat: 'Añadir puntuación', modeStrip: 'Quitar puntuación' },
    { mode: 'Action', modeFormat: 'Ajouter la ponctuation', modeStrip: 'Retirer la ponctuation' },
  ),
  component: load('DocumentMask'),
});

export const documentTools = [
  documentMask,
  pixGenerator,
  pixDecoder,
  boletoValidator,
  accessKeyValidator,
  accessKeyGenerator,
  cnsValidator,
  cnsGenerator,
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
