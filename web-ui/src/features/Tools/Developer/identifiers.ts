export const identifierStyles = ['camel', 'pascal', 'snake', 'constant', 'kebab', 'dot', 'title', 'flat'] as const;
export type IdentifierStyle = (typeof identifierStyles)[number];

/** Splits `fooBar`, `foo_bar`, `FOO-BAR`, `HTTPServer2` and "foo bar" into lowercase words. */
export function splitWords(value: string): string[] {
  return value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/([a-z\d])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((word) => word.toLowerCase());
}

const capitalize = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1);

export function toIdentifier(value: string, style: IdentifierStyle): string {
  const words = splitWords(value);

  switch (style) {
    case 'camel':
      return words.map((word, index) => (index === 0 ? word : capitalize(word))).join('');
    case 'pascal':
      return words.map(capitalize).join('');
    case 'snake':
      return words.join('_');
    case 'constant':
      return words.join('_').toUpperCase();
    case 'kebab':
      return words.join('-');
    case 'dot':
      return words.join('.');
    case 'title':
      return words.map(capitalize).join(' ');
    case 'flat':
      return words.join('');
  }
}

/** Converts each line on its own, so a list of names can be pasted at once. */
export function convertIdentifiers(input: string, style: IdentifierStyle): string {
  return input
    .split(/\r?\n/)
    .map((line) => toIdentifier(line, style))
    .join('\n');
}

export function slugify(value: string, separator = '-'): string {
  return splitWords(value).join(separator);
}
