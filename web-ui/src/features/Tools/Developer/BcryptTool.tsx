import { useState } from 'react';
import { compare, hash } from 'bcryptjs';
import { KeyRound, ShieldCheck } from 'lucide-react';

import { useToolTranslation } from '_features/Tools/tool-context';
import { ToolPane } from '_layout/tool';
import { Alert, Badge, Button, CopyButton, Field, Input, Output, Select, Spinner } from '_ui';

const costs = [8, 10, 11, 12, 13, 14];
/** bcrypt only reads the first 72 bytes of the password. */
const MAX_BYTES = 72;

const byteLength = (value: string): number => new TextEncoder().encode(value).length;

export function BcryptTool() {
  const { t } = useToolTranslation();
  const [password, setPassword] = useState('');
  const [cost, setCost] = useState('10');
  const [hashed, setHashed] = useState('');
  const [hashing, setHashing] = useState(false);
  const [checkPassword, setCheckPassword] = useState('');
  const [checkHash, setCheckHash] = useState('');
  const [match, setMatch] = useState<boolean | 'invalid'>();
  const [checking, setChecking] = useState(false);
  const tooLong = byteLength(password) > MAX_BYTES;

  const run = async () => {
    setHashing(true);

    try {
      setHashed(await hash(password, Number(cost)));
    } finally {
      setHashing(false);
    }
  };

  const verify = async () => {
    setChecking(true);

    try {
      setMatch(await compare(checkPassword, checkHash.trim()));
    } catch {
      setMatch('invalid');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <Alert>{t('privacy')}</Alert>

      <section aria-label={t('hashTitle')} className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-64 flex-1">
            <Field label={t('password')}>
              {(props) => (
                <Input
                  {...props}
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                  }}
                />
              )}
            </Field>
          </div>
          <Field label={t('cost')} hint={t('costHint')}>
            {(props) => (
              <Select
                {...props}
                value={cost}
                onValueChange={setCost}
                options={costs.map((value) => ({
                  value: String(value),
                  label: `${String(value)} (2^${String(value)})`,
                }))}
              />
            )}
          </Field>
          <Button variant="primary" disabled={hashing || password === ''} onClick={() => void run()}>
            {hashing ? <Spinner label={t('hashing')} /> : <KeyRound aria-hidden className="size-4" />}
            {hashing ? t('hashing') : t('hash')}
          </Button>
        </div>
        {tooLong && <Alert tone="warn">{t('tooLong')}</Alert>}
        {hashed && (
          <ToolPane title={t('result')} actions={<CopyButton value={hashed} />}>
            <Output aria-label={t('result')}>{hashed}</Output>
          </ToolPane>
        )}
      </section>

      <section aria-label={t('verifyTitle')} className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-48 flex-1">
            <Field label={t('password')}>
              {(props) => (
                <Input
                  {...props}
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  value={checkPassword}
                  onChange={(event) => {
                    setCheckPassword(event.target.value);
                    setMatch(undefined);
                  }}
                />
              )}
            </Field>
          </div>
          <div className="min-w-64 flex-[2]">
            <Field label={t('hashToCheck')}>
              {(props) => (
                <Input
                  {...props}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="$2a$10$…"
                  value={checkHash}
                  onChange={(event) => {
                    setCheckHash(event.target.value);
                    setMatch(undefined);
                  }}
                />
              )}
            </Field>
          </div>
          <Button disabled={checking || checkHash.trim() === ''} onClick={() => void verify()}>
            {checking ? <Spinner label={t('checking')} /> : <ShieldCheck aria-hidden className="size-4" />}
            {t('verify')}
          </Button>
        </div>
        <div aria-live="polite">
          {match === true && <Badge tone="ok">{t('matches')}</Badge>}
          {match === false && <Badge tone="danger">{t('noMatch')}</Badge>}
          {match === 'invalid' && <Alert tone="danger">{t('invalidHash')}</Alert>}
        </div>
      </section>
    </div>
  );
}
