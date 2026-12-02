/** Base URL of the HelpMeDev API. Same-origin by default (proxied by Vite / nginx). */
export const apiUrl: string = import.meta.env.VITE_API_URL ?? '/api';

/** Client-side timeout for API calls, in milliseconds. */
export const apiTimeoutMs = 10_000;

/** Interval between API health polls, in milliseconds. */
export const healthPollMs = 60_000;

/** Official repository. Forks can point the links elsewhere with `VITE_REPOSITORY_URL`. */
export const repositoryUrl: string = import.meta.env.VITE_REPOSITORY_URL || 'https://github.com/felipedmoura/helpmedev';

/** Whether this deployment serves the optional semantic search model (ADR 0026). Builds without it set `VITE_SEMANTIC_SEARCH=false`. */
export const semanticSearchAvailable: boolean = import.meta.env.VITE_SEMANTIC_SEARCH !== 'false';

export * from './people';
