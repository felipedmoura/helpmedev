import { useState } from 'react';
import { KeyRound, Send } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { looksLikeAnthropicKey } from '_state/ai';
import { useAiKey, useAiSettings } from '_state/useAiKey';
import { claudeModels } from '_utils/llm/pricing';
import { Badge, Button, Checkbox, Field, Input, Select, Text } from '_ui';

/** Tells the person, next to the action, that pressing it sends data to Anthropic with their key. */
export function SendsToAnthropicBadge() {
  const { t } = useTranslation();

  return (
    <Badge tone="warn" title={t('ai.sendsToHint')}>
      <Send aria-hidden className="mr-1 inline size-3" />
      {t('ai.sendsTo')}
    </Badge>
  );
}

export function ModelSelect({ id }: { id?: string }) {
  const { t } = useTranslation();
  const { settings, update } = useAiSettings();

  return (
    <Select
      {...(id ? { id } : { 'aria-label': t('ai.model') })}
      value={settings.model}
      options={claudeModels.map((model) => ({ value: model.id, label: model.label }))}
      onValueChange={(model) => {
        update({ model });
      }}
    />
  );
}

/** Enter, keep or forget the person's Anthropic API key. Nothing here talks to any server. */
export function AiKeyPanel() {
  const { t } = useTranslation();
  const { key, remembered, save, forget } = useAiKey();
  const [draft, setDraft] = useState('');
  const [remember, setRemember] = useState(false);
  const invalid = draft.trim() !== '' && !looksLikeAnthropicKey(draft);

  if (key) {
    return (
      <div className="bg-paper-sunken flex flex-wrap items-center gap-3 rounded-md px-4 py-3 text-sm">
        <KeyRound aria-hidden className="text-ok size-4" />
        <span>{t('ai.active', { where: remembered ? t('ai.whereDevice') : t('ai.whereSession') })}</span>
        <Button size="sm" variant="ghost" className="ml-auto" onClick={forget}>
          {t('ai.forget')}
        </Button>
      </div>
    );
  }

  return (
    <form
      className="bg-paper-sunken flex flex-col gap-3 rounded-md p-4"
      onSubmit={(event) => {
        event.preventDefault();

        if (looksLikeAnthropicKey(draft)) {
          save(draft, remember);
          setDraft('');
        }
      }}
    >
      <Text className="text-sm">{t('ai.keyBody')}</Text>
      <Field label={t('ai.keyLabel')} error={invalid ? t('ai.keyInvalid') : undefined}>
        {(props) => (
          <Input
            {...props}
            type="password"
            autoComplete="off"
            spellCheck={false}
            placeholder="sk-ant-…"
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
            }}
          />
        )}
      </Field>
      <Checkbox
        label={t('ai.remember')}
        checked={remember}
        onChange={(event) => {
          setRemember(event.target.checked);
        }}
      />
      <Text muted className="text-xs">
        {t('ai.rememberHint')}
      </Text>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="primary" size="sm" disabled={!looksLikeAnthropicKey(draft)}>
          {t('ai.save')}
        </Button>
        <a
          href="https://platform.claude.com/"
          rel="noopener noreferrer"
          className="text-sm underline underline-offset-4"
        >
          {t('ai.getKey')}
        </a>
      </div>
    </form>
  );
}
