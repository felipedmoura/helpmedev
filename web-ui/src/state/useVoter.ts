import { useCallback, useSyncExternalStore } from 'react';

import { parseVoter, voterStorageKey, withVote, type VoterState } from '_state/voter';

const CHANGE_EVENT = 'helpmedev:voter';

function subscribe(onChange: () => void): () => void {
  window.addEventListener('storage', onChange);
  window.addEventListener(CHANGE_EVENT, onChange);

  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

const read = (): string => {
  try {
    return localStorage.getItem(voterStorageKey) ?? '';
  } catch {
    return '';
  }
};

/** The voter's id and votes, in this browser only (ADR 0020). `vote()` returns the id to send to the API. */
export function useVoter() {
  const raw = useSyncExternalStore(subscribe, read, () => '');
  const voter: VoterState = parseVoter(raw || null);

  const record = useCallback((slug: string, voted: boolean): string => {
    const next = withVote(parseVoter(read() || null), slug, voted, () => crypto.randomUUID());

    try {
      localStorage.setItem(voterStorageKey, JSON.stringify(next));
      window.dispatchEvent(new Event(CHANGE_EVENT));
    } catch {
      // Blocked or full storage: the vote still reaches the server, it just cannot be remembered here.
    }

    return next.id ?? '';
  }, []);

  return { voted: voter.voted, record };
}
