export type WordsLanguage = 'pt' | 'en';

const ptUnits = [
  'zero',
  'um',
  'dois',
  'três',
  'quatro',
  'cinco',
  'seis',
  'sete',
  'oito',
  'nove',
  'dez',
  'onze',
  'doze',
  'treze',
  'quatorze',
  'quinze',
  'dezesseis',
  'dezessete',
  'dezoito',
  'dezenove',
];
const ptTens = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
const ptHundreds = [
  '',
  'cento',
  'duzentos',
  'trezentos',
  'quatrocentos',
  'quinhentos',
  'seiscentos',
  'setecentos',
  'oitocentos',
  'novecentos',
];
const ptScales: [string, string][] = [
  ['', ''],
  ['mil', 'mil'],
  ['milhão', 'milhões'],
  ['bilhão', 'bilhões'],
  ['trilhão', 'trilhões'],
  ['quatrilhão', 'quatrilhões'],
];

function ptBelowThousand(n: number): string {
  if (n === 100) {
    return 'cem';
  }

  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  const parts: string[] = [];

  if (hundreds > 0) {
    parts.push(ptHundreds[hundreds] ?? '');
  }

  if (rest > 0) {
    parts.push(
      rest < 20
        ? (ptUnits[rest] ?? '')
        : `${ptTens[Math.floor(rest / 10)] ?? ''}${rest % 10 > 0 ? ` e ${ptUnits[rest % 10] ?? ''}` : ''}`,
    );
  }

  return parts.join(' e ');
}

const enUnits = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
  'thirteen',
  'fourteen',
  'fifteen',
  'sixteen',
  'seventeen',
  'eighteen',
  'nineteen',
];
const enTens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const enScales = ['', 'thousand', 'million', 'billion', 'trillion', 'quadrillion'];

function enBelowThousand(n: number): string {
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  const parts: string[] = [];

  if (hundreds > 0) {
    parts.push(`${enUnits[hundreds] ?? ''} hundred`);
  }

  if (rest > 0) {
    parts.push(
      rest < 20
        ? (enUnits[rest] ?? '')
        : `${enTens[Math.floor(rest / 10)] ?? ''}${rest % 10 > 0 ? `-${enUnits[rest % 10] ?? ''}` : ''}`,
    );
  }

  return parts.join(' ');
}

export const MAX_WORDS_VALUE = 999_999_999_999_999_999n;

/** Cardinal number in words. Accepts negative values; the magnitude is capped by MAX_WORDS_VALUE. */
export function integerToWords(value: bigint, language: WordsLanguage): string {
  if (value === 0n) {
    return 'zero';
  }

  const negative = value < 0n;
  let rest = negative ? -value : value;
  const groups: number[] = [];

  while (rest > 0n) {
    groups.push(Number(rest % 1000n));
    rest /= 1000n;
  }

  const parts: string[] = [];

  if (language === 'en') {
    for (let index = groups.length - 1; index >= 0; index--) {
      const group = groups[index] ?? 0;

      if (group > 0) {
        parts.push(`${enBelowThousand(group)}${index > 0 ? ` ${enScales[index] ?? ''}` : ''}`);
      }
    }

    return `${negative ? 'minus ' : ''}${parts.join(' ')}`;
  }

  const present = groups.map((group, index) => ({ group, index })).filter(({ group }) => group > 0);

  present.reverse().forEach(({ group, index }) => {
    const [singular, plural] = ptScales[index] ?? ['', ''];

    if (index === 1) {
      parts.push(group === 1 ? 'mil' : `${ptBelowThousand(group)} mil`);
    } else if (index === 0) {
      parts.push(ptBelowThousand(group));
    } else {
      parts.push(`${ptBelowThousand(group)} ${group === 1 ? singular : plural}`);
    }
  });

  // Portuguese puts "e" before the lowest group when it is below 100 or a round hundred ("mil e cem", "dois milhões e quinhentos mil").
  const lowest = present.at(-1)?.group ?? 0;
  const useAnd = parts.length > 1 && (lowest < 100 || lowest % 100 === 0);
  const text = useAnd ? `${parts.slice(0, -1).join(' ')} e ${parts.at(-1) ?? ''}` : parts.join(' ');

  return `${negative ? 'menos ' : ''}${text}`;
}

export type NumberToWordsMode = 'number' | 'currency';

export type WordsResult = { ok: true; text: string } | { ok: false; error: 'invalid' | 'tooBig' };

const currencies = {
  pt: { major: ['real', 'reais'], minor: ['centavo', 'centavos'], and: ' e ' },
  en: { major: ['dollar', 'dollars'], minor: ['cent', 'cents'], and: ' and ' },
} as const;

/** Accepts "1234", "1.234,56" (pt-BR) or "1,234.56" (en); at most two decimals for currency. */
export function parseDecimal(input: string): { integer: bigint; fraction: string; negative: boolean } | null {
  const raw = input.trim().replace(/\s/g, '');
  const match = /^(-)?(\d[\d.,]*)$/.exec(raw);

  if (!match) {
    return null;
  }

  let digits = match[2] ?? '';
  const lastDot = digits.lastIndexOf('.');
  const lastComma = digits.lastIndexOf(',');
  const separator = Math.max(lastDot, lastComma);
  let fraction = '';

  if (separator >= 0 && (digits.length - separator - 1 !== 3 || (lastDot >= 0 && lastComma >= 0))) {
    fraction = digits.slice(separator + 1);
    digits = digits.slice(0, separator);
  }

  const integerDigits = digits.replace(/[.,]/g, '');

  if (!/^\d+$/.test(integerDigits) || (fraction !== '' && !/^\d+$/.test(fraction))) {
    return null;
  }

  return { integer: BigInt(integerDigits), fraction, negative: match[1] === '-' };
}

export function numberToWords(input: string, language: WordsLanguage, mode: NumberToWordsMode): WordsResult {
  const parsed = parseDecimal(input);

  if (!parsed) {
    return { ok: false, error: 'invalid' };
  }

  if (parsed.integer > MAX_WORDS_VALUE) {
    return { ok: false, error: 'tooBig' };
  }

  const { integer, negative } = parsed;
  const sign =
    negative && (integer > 0n || parsed.fraction.replace(/0/g, '') !== '')
      ? language === 'pt'
        ? 'menos '
        : 'minus '
      : '';

  if (mode === 'currency') {
    const config = currencies[language];
    const cents = Number(`${parsed.fraction}00`.slice(0, 2));
    const majorWords = (value: bigint) =>
      `${integerToWords(value, language)} ${value === 1n ? config.major[0] : config.major[1]}`;
    const parts: string[] = [];
    // "de reais" after round millions in Portuguese.
    const needsDe = language === 'pt' && integer > 0n && integer % 1_000_000n === 0n;

    if (integer > 0n || cents === 0) {
      parts.push(
        needsDe ? `${integerToWords(integer, language)} ${integer === 1n ? 'real' : 'de reais'}` : majorWords(integer),
      );
    }

    if (cents > 0) {
      parts.push(`${integerToWords(BigInt(cents), language)} ${cents === 1 ? config.minor[0] : config.minor[1]}`);
    }

    return { ok: true, text: `${sign}${parts.join(config.and)}` };
  }

  const whole = integerToWords(integer, language);

  if (parsed.fraction === '') {
    return { ok: true, text: `${sign}${whole}` };
  }

  const point = language === 'pt' ? ' vírgula ' : ' point ';
  const digits = Array.from(parsed.fraction)
    .map((digit) => integerToWords(BigInt(digit), language))
    .join(' ');

  return { ok: true, text: `${sign}${whole}${point}${digits}` };
}
