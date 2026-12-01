import { useCallback, useMemo, useSyncExternalStore } from 'react';

import type { ContentTopic } from '_enums/Content/ContentTopic';

import { PERSONALIZATION_EVENT, readSnapshot, resetProfile, savePreferences, stateNow } from './personalization';

function subscribe(onChange: () => void): () => void {
  window.addEventListener('storage', onChange);
  window.addEventListener(PERSONALIZATION_EVENT, onChange);

  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(PERSONALIZATION_EVENT, onChange);
  };
}

/** The interest profile and its controls. Everything is computed from this browser's storage (ADR 0033). */
export function usePersonalization() {
  const snapshot = useSyncExternalStore(subscribe, readSnapshot, () => '\u0000');
  const state = useMemo(() => stateNow(snapshot), [snapshot]);

  const setEnabled = useCallback((enabled: boolean) => {
    savePreferences((current) => ({ ...current, enabled }));
  }, []);

  const choose = useCallback((topic: ContentTopic, choice: 'follow' | 'mute' | null) => {
    savePreferences((current) => {
      const id: string = topic;
      const others = Object.fromEntries(Object.entries(current.explicit).filter(([key]) => key !== id));

      return { ...current, explicit: choice ? { ...others, [topic]: choice } : others };
    });
  }, []);

  return {
    enabled: state.preferences.enabled,
    events: state.events,
    interests: state.interests,
    explicit: state.preferences.explicit,
    setEnabled,
    follow: (topic: ContentTopic) => {
      choose(topic, state.preferences.explicit[topic] === 'follow' ? null : 'follow');
    },
    mute: (topic: ContentTopic) => {
      choose(topic, state.preferences.explicit[topic] === 'mute' ? null : 'mute');
    },
    reset: resetProfile,
  };
}
