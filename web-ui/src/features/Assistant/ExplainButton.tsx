import { Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { handoffPath, MAX_HANDOFF_LENGTH } from '_features/Tools/Detect/input-tools';
import { Button } from '_ui';

import type { TaskKind } from './guardrails';

/**
 * Opens the assistant with this tool's material. The text travels in the URL fragment, which no server ever receives;
 * nothing goes to Anthropic until the person presses Explain there.
 */
export function ExplainButton({ kind, text }: { kind: TaskKind; text: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  if (!text.trim()) {
    return null;
  }

  const truncated = text.length > MAX_HANDOFF_LENGTH;

  return (
    <Button
      size="sm"
      variant="ghost"
      title={truncated ? t('assistant.explainTooLong', { max: MAX_HANDOFF_LENGTH }) : undefined}
      onClick={() => {
        void navigate(handoffPath(`/assistant?task=${kind}`, text.slice(0, MAX_HANDOFF_LENGTH)));
      }}
    >
      <Sparkles aria-hidden className="size-3.5" />
      {t('assistant.explainWithAi')}
    </Button>
  );
}
