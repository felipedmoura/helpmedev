/** Base URL of the HelpMeDev API. Same-origin by default (proxied by Vite / nginx). */
export const apiUrl: string = import.meta.env.VITE_API_URL ?? '/api';

/** Client-side timeout for API calls, in milliseconds. */
export const apiTimeoutMs = 10_000;

/** Interval between API health polls, in milliseconds. */
export const healthPollMs = 60_000;

export const repositoryUrl: string | undefined = import.meta.env.VITE_REPOSITORY_URL || undefined;
