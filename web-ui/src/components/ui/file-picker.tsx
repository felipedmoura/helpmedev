import { useRef, useState, type ReactNode } from 'react';
import { FileUp } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Button } from '_ui/button';

/** Button that opens the system file dialog. The file never leaves the browser. */
export function FilePicker({
  onFile,
  accept,
  children,
  hint,
}: {
  onFile: (file: File) => void;
  accept?: string;
  children?: ReactNode;
  hint?: ReactNode;
}) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const [key, setKey] = useState(0);

  return (
    <>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => {
          input.current?.click();
        }}
      >
        <FileUp aria-hidden className="size-3.5" />
        {children ?? t('file.open')}
      </Button>
      {hint}
      <input
        key={key}
        ref={input}
        type="file"
        accept={accept}
        hidden
        data-file-input
        onChange={(event) => {
          const file = event.target.files?.[0];

          if (file) {
            onFile(file);
            // Remount so choosing the same file again fires another change event.
            setKey((value) => value + 1);
          }
        }}
      />
    </>
  );
}
