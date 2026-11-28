import { useEffect, useRef, useState } from 'react';
import { Download } from 'lucide-react';

import { downloadBlob } from '_features/Tools/Kit/download';
import { ListGenerator } from '_features/Tools/Kit/ListGenerator';
import { asBoolean, asNumber, asString, type OptionDef } from '_features/Tools/Kit/option-values';
import { times } from '_features/Tools/Kit/random';
import { TextTransform } from '_features/Tools/Kit/TextTransform';
import { useToolTranslation } from '_features/Tools/tool-context';
import { ToolPane, ToolToolbar } from '_layout/tool';
import { Badge, Button, Checkbox, CopyButton, Field, Heading, Input, Paper, Select, Text, TextArea } from '_ui';
import { parseNumber } from '_features/Tools/Math/numbers';

import { decorate, decorations, letterStyles, styleText, type Decoration, type LetterStyle } from './fancyLetters';
import { generateLorem, type LoremUnit } from './lorem';
import { generatePassword, MAX_PASSWORD_LENGTH, passwordEntropy, strengthOf, type PasswordOptions } from './password';
import { generateNumbers, MAX_NUMBERS } from './randomNumbers';
import { symbolGroups, symbolList, type SymbolGroup } from './symbols';

/* ------------------------------------------------------------------ password */

function passwordOptions(values: Record<string, string | number | boolean>): PasswordOptions {
  return {
    length: asNumber(values.length),
    lowercase: asBoolean(values.lowercase),
    uppercase: asBoolean(values.uppercase),
    digits: asBoolean(values.digits),
    symbols: asBoolean(values.symbols),
    avoidAmbiguous: asBoolean(values.avoidAmbiguous),
  };
}

export function PasswordGenerator() {
  const { t } = useToolTranslation();

  return (
    <ListGenerator
      defaultCount={5}
      maxCount={50}
      options={[
        { kind: 'number', key: 'length', label: 'length', default: 16, min: 4, max: MAX_PASSWORD_LENGTH },
        { kind: 'checkbox', key: 'lowercase', label: 'lowercase', default: true },
        { kind: 'checkbox', key: 'uppercase', label: 'uppercase', default: true },
        { kind: 'checkbox', key: 'digits', label: 'digits', default: true },
        { kind: 'checkbox', key: 'symbols', label: 'symbols', default: true },
        { kind: 'checkbox', key: 'avoidAmbiguous', label: 'avoidAmbiguous', default: false },
      ]}
      generate={(values, count) => {
        const options = passwordOptions(values);

        return generatePassword(options) === ''
          ? { error: t('selectClass') }
          : times(count, () => generatePassword(options));
      }}
      footer={(values) => {
        const bits = passwordEntropy(passwordOptions(values));
        const strength = strengthOf(bits);

        return (
          <Text muted className="flex items-center gap-2 font-mono text-sm">
            {t('entropy', { bits })}
            <Badge tone={strength === 'weak' ? 'danger' : strength === 'fair' ? 'warn' : 'ok'}>
              {t(`strength_${strength}`)}
            </Badge>
          </Text>
        );
      }}
    />
  );
}

/* ------------------------------------------------------------------ numbers */

const numberFields = (unique: boolean): OptionDef[] => [
  { kind: 'decimal', key: 'min', label: 'min', default: '1', width: 'w-28' },
  { kind: 'decimal', key: 'max', label: 'max', default: unique ? '60' : '100', width: 'w-28' },
  ...(unique ? [] : [{ kind: 'number', key: 'decimals', label: 'decimals', default: 0, min: 0, max: 6 } as const]),
  ...(unique
    ? [{ kind: 'checkbox', key: 'sorted', label: 'sorted', default: true } as const]
    : [{ kind: 'checkbox', key: 'unique', label: 'unique', default: false } as const]),
];

export function RandomNumberGenerator() {
  const { t } = useToolTranslation();

  return (
    <ListGenerator
      defaultCount={10}
      maxCount={MAX_NUMBERS}
      options={numberFields(false)}
      generate={(values, count) => {
        const result = generateNumbers({
          min: parseNumber(asString(values.min)),
          max: parseNumber(asString(values.max)),
          count,
          decimals: asNumber(values.decimals),
          unique: asBoolean(values.unique),
        });

        return result.ok ? result.values : { error: t(`error_${result.error}`) };
      }}
    />
  );
}

export function NumberDraw() {
  const { t } = useToolTranslation();

  return (
    <ListGenerator
      defaultCount={6}
      maxCount={MAX_NUMBERS}
      options={numberFields(true)}
      generate={(values, count) => {
        const result = generateNumbers({
          min: parseNumber(asString(values.min)),
          max: parseNumber(asString(values.max)),
          count,
          decimals: 0,
          unique: true,
        });

        if (!result.ok) {
          return { error: t(`error_${result.error}`) };
        }

        return asBoolean(values.sorted) ? result.values.toSorted((a, b) => Number(a) - Number(b)) : result.values;
      }}
    />
  );
}

/* ------------------------------------------------------------------ lorem */

export function LoremGenerator() {
  return (
    <ListGenerator
      singleResult={false}
      defaultCount={3}
      maxCount={100}
      titleKey="output"
      options={[
        {
          kind: 'select',
          key: 'unit',
          label: 'unit',
          default: 'paragraphs',
          choices: [
            { value: 'paragraphs', label: 'paragraphs' },
            { value: 'sentences', label: 'sentences' },
            { value: 'words', label: 'words' },
          ],
        },
        { kind: 'checkbox', key: 'classicStart', label: 'classicStart', default: true },
        { kind: 'checkbox', key: 'html', label: 'html', default: false },
      ]}
      generate={(values, count) => [
        generateLorem({
          unit: asString(values.unit) as LoremUnit,
          count,
          classicStart: asBoolean(values.classicStart),
          html: asBoolean(values.html),
        }),
      ]}
    />
  );
}

/* ------------------------------------------------------------------ fancy letters */

const SAMPLE = 'Hello World 123';

export function FancyLetters() {
  const { t, i18n } = useToolTranslation();
  const [text, setText] = useState(SAMPLE);

  return (
    <div className="flex flex-col gap-5">
      <ToolPane title={t('input')}>
        <Input
          aria-label={t('input')}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
          }}
        />
      </ToolPane>
      <ul className="grid gap-2 lg:grid-cols-2">
        {letterStyles.map((style) => {
          const styled = styleText(text, style);

          return (
            <li key={style} className="bg-paper-sunken flex items-center justify-between gap-3 rounded-sm px-3 py-2">
              <div className="min-w-0">
                <p className="text-ink-muted font-mono text-[11px]">{t(`style_${style}`)}</p>
                <p className="text-lg break-all">{styled}</p>
              </div>
              <CopyButton value={styled} aria-label={`${i18n.t('actions.copy')} ${t(`style_${style}`)}`} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const decorationKeys = Object.keys(decorations) as Decoration[];

export function CustomLetters() {
  return (
    <TextTransform
      sample={SAMPLE}
      options={[
        {
          kind: 'select',
          key: 'style',
          label: 'style',
          default: 'bold',
          choices: [
            { value: 'none', label: 'style_none' },
            ...letterStyles.map((style) => ({ value: style, label: `style_${style}` })),
          ],
        },
        {
          kind: 'select',
          key: 'decoration',
          label: 'decoration',
          default: 'none',
          choices: [
            { value: 'none', label: 'deco_none' },
            ...decorationKeys.map((key) => ({ value: key, label: `deco_${key}` })),
          ],
        },
        { kind: 'checkbox', key: 'uppercase', label: 'uppercase', default: false },
      ]}
      transform={(input, values) => {
        const style = asString(values.style);
        const decoration = asString(values.decoration);
        let result = asBoolean(values.uppercase) ? input.toUpperCase() : input;

        if (style !== 'none') {
          result = styleText(result, style as LetterStyle);
        }

        return decoration === 'none' ? result : decorate(result, decoration as Decoration);
      }}
    />
  );
}

/* ------------------------------------------------------------------ symbols */

function SymbolButton({ symbol, onPick }: { symbol: string; onPick: (symbol: string) => void }) {
  return (
    <button
      type="button"
      aria-label={symbol}
      title={symbol}
      onClick={() => {
        onPick(symbol);
      }}
      className="bg-paper-raised text-ink hover:bg-accent-soft focus-visible:ring-accent/40 grid size-10 cursor-pointer place-items-center rounded-sm text-lg transition-colors focus-visible:ring-4 focus-visible:outline-none active:scale-90"
    >
      {symbol}
    </button>
  );
}

export function SymbolsToCopy() {
  const { t } = useToolTranslation();
  const [group, setGroup] = useState<SymbolGroup | 'all'>('all');
  const [composed, setComposed] = useState('');
  const groups = Object.keys(symbolGroups) as SymbolGroup[];
  const visible = group === 'all' ? groups : [group];
  const pick = (symbol: string) => {
    setComposed((current) => current + symbol);
  };

  return (
    <div className="flex flex-col gap-5">
      <ToolToolbar>
        <Field label={t('group')}>
          {(props) => (
            <Select
              {...props}
              value={group}
              onValueChange={setGroup}
              options={[
                { value: 'all', label: t('group_all') },
                ...groups.map((key) => ({ value: key, label: t(`group_${key}`) })),
              ]}
            />
          )}
        </Field>
      </ToolToolbar>

      <div className="flex flex-col gap-3">
        {visible.map((key) => (
          <Paper key={key} className="flex flex-col gap-2 p-3">
            {group === 'all' && <Heading level={3}>{t(`group_${key}`)}</Heading>}
            <ul className="flex flex-wrap gap-1.5" aria-label={t(`group_${key}`)}>
              {symbolList(key).map((symbol, index) => (
                <li key={`${symbol}-${String(index)}`}>
                  <SymbolButton symbol={symbol} onPick={pick} />
                </li>
              ))}
            </ul>
          </Paper>
        ))}
      </div>

      <ToolPane
        title={t('composer')}
        actions={
          <>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setComposed('');
              }}
            >
              {t('clear')}
            </Button>
            <CopyButton value={composed} />
          </>
        }
      >
        <TextArea
          aria-label={t('composer')}
          value={composed}
          placeholder={t('composerHint')}
          className="min-h-24 text-lg"
          onChange={(event) => {
            setComposed(event.target.value);
          }}
        />
      </ToolPane>
    </div>
  );
}

/* ------------------------------------------------------------------ image */

type ImageFormat = 'png' | 'jpeg' | 'webp';

const MAX_SIDE = 4000;

export function ImageGenerator() {
  const { t } = useToolTranslation();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [width, setWidth] = useState(640);
  const [height, setHeight] = useState(360);
  const [background, setBackground] = useState('#cbd5e1');
  const [foreground, setForeground] = useState('#1e293b');
  const [label, setLabel] = useState('');
  const [gradient, setGradient] = useState(false);
  const [format, setFormat] = useState<ImageFormat>('png');
  const w = Math.min(Math.max(Math.round(width) || 1, 1), MAX_SIDE);
  const h = Math.min(Math.max(Math.round(height) || 1, 1), MAX_SIDE);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext('2d');

    if (!element || !context) {
      return;
    }

    element.width = w;
    element.height = h;

    if (gradient) {
      const fill = context.createLinearGradient(0, 0, w, h);

      fill.addColorStop(0, background);
      fill.addColorStop(1, foreground);
      context.fillStyle = fill;
    } else {
      context.fillStyle = background;
    }

    context.fillRect(0, 0, w, h);
    context.fillStyle = gradient ? '#ffffff' : foreground;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = `600 ${String(Math.max(12, Math.round(Math.min(w / Math.max((label || `${String(w)}×${String(h)}`).length * 0.6, 4), h / 3))))}px sans-serif`;
    context.fillText(label || `${String(w)}×${String(h)}`, w / 2, h / 2, w * 0.9);
  }, [w, h, background, foreground, label, gradient]);

  const download = () => {
    canvas.current?.toBlob((blob) => {
      if (blob) {
        downloadBlob(`image-${String(w)}x${String(h)}.${format === 'jpeg' ? 'jpg' : format}`, blob);
      }
    }, `image/${format}`);
  };

  return (
    <div className="flex flex-col gap-5">
      <ToolToolbar>
        <Field label={t('width')}>
          {(props) => (
            <Input
              {...props}
              type="number"
              min={1}
              max={MAX_SIDE}
              value={width}
              className="w-24"
              onChange={(e) => {
                setWidth(Number(e.target.value));
              }}
            />
          )}
        </Field>
        <Field label={t('height')}>
          {(props) => (
            <Input
              {...props}
              type="number"
              min={1}
              max={MAX_SIDE}
              value={height}
              className="w-24"
              onChange={(e) => {
                setHeight(Number(e.target.value));
              }}
            />
          )}
        </Field>
        <Field label={t('background')}>
          {(props) => (
            <Input
              {...props}
              type="color"
              value={background}
              className="w-16 cursor-pointer p-1"
              onChange={(e) => {
                setBackground(e.target.value);
              }}
            />
          )}
        </Field>
        <Field label={t('foreground')}>
          {(props) => (
            <Input
              {...props}
              type="color"
              value={foreground}
              className="w-16 cursor-pointer p-1"
              onChange={(e) => {
                setForeground(e.target.value);
              }}
            />
          )}
        </Field>
        <Field label={t('label')}>
          {(props) => (
            <Input
              {...props}
              value={label}
              placeholder={`${String(w)}×${String(h)}`}
              className="w-44"
              onChange={(e) => {
                setLabel(e.target.value);
              }}
            />
          )}
        </Field>
        <Field label={t('format')}>
          {(props) => (
            <Select
              {...props}
              value={format}
              onValueChange={setFormat}
              options={[
                { value: 'png', label: 'PNG' },
                { value: 'jpeg', label: 'JPEG' },
                { value: 'webp', label: 'WebP' },
              ]}
            />
          )}
        </Field>
        <Checkbox
          label={t('gradient')}
          checked={gradient}
          className="h-10"
          onChange={(e) => {
            setGradient(e.target.checked);
          }}
        />
        <Button variant="primary" className="ml-auto" onClick={download}>
          <Download aria-hidden className="size-4" />
          {t('download')}
        </Button>
      </ToolToolbar>

      <Paper className="overflow-auto p-3">
        <canvas
          ref={canvas}
          role="img"
          aria-label={t('preview', { width: w, height: h })}
          className="mx-auto h-auto max-w-full rounded-sm"
        />
      </Paper>
    </div>
  );
}
