/**
 * Anonymous voter identity for the roadmap (ADR 0020): a random id and the slugs this browser voted for. The id is created
 * on the first vote, never before, and the server only ever stores a keyed hash of it. Stored data is untrusted on read.
 */
export const voterStorageKey = 'helpmedev.voter.v1';
export const MAX_VOTED = 200;

export interface VoterState {
  id: string | null;
  voted: string[];
}

export const emptyVoter: VoterState = { id: null, voted: [] };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export function parseVoter(raw: string | null): VoterState {
  if (!raw) {
    return emptyVoter;
  }

  try {
    const value = JSON.parse(raw) as { id?: unknown; voted?: unknown };

    if (typeof value.id !== 'string' || !UUID.test(value.id)) {
      return emptyVoter;
    }

    const voted = Array.isArray(value.voted)
      ? [...new Set(value.voted.filter((slug): slug is string => typeof slug === 'string' && SLUG.test(slug)))].slice(
          0,
          MAX_VOTED,
        )
      : [];

    return { id: value.id.toLowerCase(), voted };
  } catch {
    return emptyVoter;
  }
}

/** Records (or removes) a vote locally, creating the id on first use. */
export function withVote(state: VoterState, slug: string, voted: boolean, newId: () => string): VoterState {
  const id = state.id ?? newId();
  const rest = state.voted.filter((item) => item !== slug);

  return { id, voted: voted ? [slug, ...rest].slice(0, MAX_VOTED) : rest };
}
