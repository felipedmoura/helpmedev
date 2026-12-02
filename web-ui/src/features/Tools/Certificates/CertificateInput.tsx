import { useState, type DragEvent } from 'react';

import { useToolTranslation } from '_features/Tools/tool-context';
import { Button, FilePicker, TextArea } from '_ui';
import { cx } from '_utils/cx';

import { openCertificateFile } from './input';

/**
 * Text area plus file picker and drop target for PEM/DER material. Files are read in the browser; raw DER files are
 * shown as PEM. With `append`, each file is added to what is already there (chains, key/certificate sets).
 */
export function CertificateInput({
  value,
  onChange,
  label,
  placeholder,
  example,
  append = false,
  className = 'min-h-56',
  sensitive = false,
}: {
  value: string;
  onChange: (text: string) => void;
  label: string;
  placeholder: string;
  example?: string;
  append?: boolean;
  className?: string;
  /** Marks the field as possibly holding secrets: no autofill, no spellcheck. */
  sensitive?: boolean;
}) {
  const { t } = useToolTranslation();
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string>();

  const load = async (file: File) => {
    const result = await openCertificateFile(file);

    if (result.ok) {
      setError(undefined);
      onChange(append && value.trim() ? `${value.trimEnd()}\n${result.text}` : result.text);
    } else {
      setError(t(result.reason === 'tooLarge' ? 'fileTooLarge' : 'fileUnreadable'));
    }
  };

  const hasFiles = (event: DragEvent) => event.dataTransfer.types.includes('Files');

  return (
    <div className="flex flex-col gap-2">
      <TextArea
        aria-label={label}
        value={value}
        placeholder={placeholder}
        spellCheck={false}
        autoComplete="off"
        autoCapitalize="off"
        {...(sensitive && { 'data-sensitive': true })}
        className={cx(className, dragging && 'border-accent ring-accent/25 ring-4')}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        onDragOver={(event) => {
          if (hasFiles(event)) {
            event.preventDefault();
            setDragging(true);
          }
        }}
        onDragLeave={() => {
          setDragging(false);
        }}
        onDrop={(event) => {
          setDragging(false);
          const file = event.dataTransfer.files[0];

          if (file) {
            event.preventDefault();
            void load(file);
          }
        }}
      />
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
        <FilePicker
          onFile={(file) => void load(file)}
          accept=".pem,.crt,.cer,.der,.csr,.key,.pub,.txt,.p7b,.ca-bundle"
          hint={<span className="text-ink-subtle">{t('dropHint')}</span>}
        >
          {t('openFile')}
        </FilePicker>
        {example && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setError(undefined);
              onChange(example);
            }}
          >
            {t('useExample')}
          </Button>
        )}
        {value && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setError(undefined);
              onChange('');
            }}
          >
            {t('clear')}
          </Button>
        )}
        {error && (
          <span role="alert" className="text-danger font-medium">
            {error}
          </span>
        )}
      </div>
    </div>
  );
}
