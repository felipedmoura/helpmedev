import { ListGenerator } from '_features/Tools/Kit/ListGenerator';
import { asNumber, asString } from '_features/Tools/Kit/option-values';
import { times } from '_features/Tools/Kit/random';
import { useToolTranslation } from '_features/Tools/tool-context';

import { ksuid, nanoId, ulid, defaultNanoAlphabet } from './ids';

export function UlidGenerator() {
  return (
    <ListGenerator
      defaultCount={5}
      maxCount={100}
      options={[{ kind: 'checkbox', key: 'lowercase', label: 'lowercase', default: false }]}
      generate={(values, count) => times(count, () => (values.lowercase === true ? ulid().toLowerCase() : ulid()))}
    />
  );
}

export function NanoIdGenerator() {
  const { t } = useToolTranslation();

  return (
    <ListGenerator
      defaultCount={5}
      maxCount={100}
      options={[
        { kind: 'number', key: 'size', label: 'size', default: 21, min: 2, max: 128 },
        { kind: 'text', key: 'alphabet', label: 'alphabet', default: defaultNanoAlphabet },
      ]}
      generate={(values, count) => {
        const alphabet = asString(values.alphabet);

        if (new Set(alphabet).size < 2 || new Set(alphabet).size > 256) {
          return { error: t('invalidAlphabet') };
        }

        return times(count, () => nanoId(asNumber(values.size), alphabet));
      }}
    />
  );
}

export function KsuidGenerator() {
  return <ListGenerator defaultCount={5} maxCount={100} generate={(_values, count) => times(count, () => ksuid())} />;
}
