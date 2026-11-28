import { loremWords } from '_features/Tools/Identity/data';
import { pick, randomBetween, times } from '_features/Tools/Kit/random';

export type LoremUnit = 'paragraphs' | 'sentences' | 'words';

const capitalize = (value: string): string => value.charAt(0).toUpperCase() + value.slice(1);

function sentence(): string {
  const words = times(randomBetween(6, 14), () => pick(loremWords));
  const commaAt = words.length > 8 ? randomBetween(3, words.length - 3) : -1;

  return `${capitalize(words.map((word, index) => (index === commaAt ? `${word},` : word)).join(' '))}.`;
}

function paragraph(): string {
  return times(randomBetween(4, 7), sentence).join(' ');
}

export function generateLorem(options: {
  unit: LoremUnit;
  count: number;
  classicStart: boolean;
  html: boolean;
}): string {
  const count = Math.max(1, Math.floor(options.count));
  const opening = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit.';
  let parts: string[];

  switch (options.unit) {
    case 'words':
      parts = [times(count, () => pick(loremWords)).join(' ')];
      break;
    case 'sentences':
      parts = [times(count, sentence).join(' ')];
      break;
    default:
      parts = times(count, paragraph);
  }

  if (options.classicStart) {
    if (options.unit === 'words') {
      parts[0] = `${loremWords.slice(0, count).join(' ')}${count > loremWords.length ? ` ${parts[0] ?? ''}` : ''}`
        .split(' ')
        .slice(0, count)
        .join(' ');
    } else {
      parts[0] = `${opening} ${(parts[0] ?? '')
        .split(/(?<=\.)\s/)
        .slice(1)
        .join(' ')}`.trim();
    }
  }

  if (options.html && options.unit === 'paragraphs') {
    return parts.map((part) => `<p>${part}</p>`).join('\n');
  }

  return parts.join('\n\n');
}
