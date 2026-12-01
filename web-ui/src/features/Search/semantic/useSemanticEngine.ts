import { useSyncExternalStore } from 'react';

import { semanticEngine, type SemanticState } from './engine';

export function useSemanticState(): SemanticState {
  return useSyncExternalStore(semanticEngine.subscribe, semanticEngine.getState, semanticEngine.getState);
}
