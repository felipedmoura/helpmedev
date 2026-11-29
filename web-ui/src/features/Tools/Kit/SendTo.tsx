import { useMemo } from 'react';
import { Send } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { detectTools } from '_features/Tools/Detect/detect';
import { handoffPath, inputToolIds, MAX_HANDOFF_LENGTH } from '_features/Tools/Detect/input-tools';
import { findTool } from '_features/Tools/registry';
import { use } from 'react';
import { ToolContext } from '_features/Tools/tool-context';
import { toolNamespace } from '_features/Tools/types';
import { toolPath } from '_hooks/app/links';
import { Select } from '_ui';

/** Menu that opens another tool with this tool's output as its input (the text travels in the URL fragment). */
export function SendTo({ text }: { text: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const current = use(ToolContext);
  const placeholder = '';
  const options = useMemo(() => {
    const detected = detectTools(text);
    const ids = [...new Set([...detected, ...inputToolIds])].filter((id) => id !== current?.id && findTool(id));

    return ids.map((id) => ({ value: id, label: t('name', { ns: toolNamespace(id) }) }));
  }, [text, current?.id, t]);

  if (!text.trim() || text.length > MAX_HANDOFF_LENGTH) {
    return null;
  }

  return (
    <Select
      variant="ghost"
      icon={Send}
      aria-label={t('tool.sendTo')}
      value={placeholder}
      options={[{ value: placeholder, label: t('tool.sendTo') }, ...options]}
      onValueChange={(id) => {
        if (id !== placeholder) {
          void navigate(handoffPath(toolPath(id), text));
        }
      }}
    />
  );
}
