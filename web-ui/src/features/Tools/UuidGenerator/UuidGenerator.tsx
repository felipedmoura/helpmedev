import { useState } from 'react';
import { RefreshCw } from 'lucide-react';

import { useToolTranslation } from '_features/Tools/tool-context';
import { generateUuids, MAX_UUIDS, type UuidFormat, type UuidVersion } from '_features/Tools/UuidGenerator/uuid';
import { ToolPane, ToolToolbar } from '_layout/tool';
import { Button, Checkbox, CopyButton, Field, Input, Select, TextArea } from '_ui';

export default function UuidGenerator() {
  const { t } = useToolTranslation();
  const [version, setVersion] = useState<UuidVersion>('v4');
  const [count, setCount] = useState(5);
  const [format, setFormat] = useState<UuidFormat>({ uppercase: false, hyphens: true });
  const [uuids, setUuids] = useState(() => generateUuids(version, count, format));

  const regenerate = (next: { version?: UuidVersion; count?: number; format?: UuidFormat } = {}) => {
    setUuids(generateUuids(next.version ?? version, next.count ?? count, next.format ?? format));
  };

  const output = uuids.join('\n');

  return (
    <div className="flex flex-col gap-5">
      <ToolToolbar>
        <Field label={t('version')}>
          {(props) => (
            <Select
              {...props}
              value={version}
              onChange={(e) => {
                const value = e.target.value as UuidVersion;
                setVersion(value);
                regenerate({ version: value });
              }}
            >
              <option value="v4">{t('v4')}</option>
              <option value="v7">{t('v7')}</option>
            </Select>
          )}
        </Field>
        <Field label={t('count')}>
          {(props) => (
            <Input
              {...props}
              type="number"
              min={1}
              max={MAX_UUIDS}
              value={count}
              className="w-24"
              onChange={(e) => {
                setCount(Number(e.target.value));
              }}
              onBlur={() => {
                regenerate();
              }}
            />
          )}
        </Field>
        <Checkbox
          label={t('uppercase')}
          checked={format.uppercase}
          className="h-10"
          onChange={(e) => {
            const next = { ...format, uppercase: e.target.checked };
            setFormat(next);
            regenerate({ format: next });
          }}
        />
        <Checkbox
          label={t('hyphens')}
          checked={format.hyphens}
          className="h-10"
          onChange={(e) => {
            const next = { ...format, hyphens: e.target.checked };
            setFormat(next);
            regenerate({ format: next });
          }}
        />
        <Button
          variant="primary"
          onClick={() => {
            regenerate();
          }}
          className="ml-auto"
        >
          <RefreshCw aria-hidden className="size-4" />
          {t('generate')}
        </Button>
      </ToolToolbar>

      <ToolPane title={t('results', { count: uuids.length })} actions={<CopyButton value={output} />}>
        <TextArea aria-label={t('results', { count: uuids.length })} value={output} readOnly className="min-h-72" />
      </ToolPane>
    </div>
  );
}
