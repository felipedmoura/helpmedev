export type Person = {
  name: string;
  /** Public LinkedIn profile URL. */
  linkedin: string;
  /** Public GitHub profile URL (optional). */
  github?: string;
};

/** Who started the project. */
export const founder: Person = {
  name: 'Felipe Moura',
  linkedin: 'https://www.linkedin.com/in/felipedmoura/',
  github: 'https://github.com/felipedmoura',
};

/**
 * People who contributed. Add yourself in your pull request, in any order you like (newest at the end).
 * Your name and a public LinkedIn link, plus a GitHub link if you like. Adding yourself is optional.
 */
export const contributors: Person[] = [];
