import { useState } from 'react';
import { useLocation } from 'react-router';

import type { OptionDef } from '_features/Tools/Kit/option-values';
import { decodeShare, type SharedState } from '_features/Tools/Kit/share';

/** State restored from the URL fragment when the tool mounts (defaults when there is none). */
export function useSharedState(options: readonly OptionDef[]): SharedState {
  const { hash } = useLocation();
  const [shared] = useState(() => decodeShare(hash, options));

  return shared;
}
