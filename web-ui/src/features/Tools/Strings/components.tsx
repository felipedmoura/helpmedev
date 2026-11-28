import { useState } from 'react';

import { asBoolean, asNumber, asString } from '_features/Tools/Kit/option-values';
import { TextTransform } from '_features/Tools/Kit/TextTransform';
import { useToolTranslation } from '_features/Tools/tool-context';
import { ToolPane, ToolPanes, ToolToolbar } from '_layout/tool';
import { Alert, Button, Checkbox, CopyButton, Field, Input, Output, Select, Text, TextArea } from '_ui';

import { numberToWords, type NumberToWordsMode, type WordsLanguage } from './numberToWords';
import {
  caseStyles,
  charInfo,
  convertCase,
  countTerm,
  cutText,
  removeAccents,
  replaceNewlines,
  reverseText,
  sortText,
  splitString,
  textStats,
  textToHtml,
  wordOccurrences,
  type CaseStyle,
  type CutOptions,
  type HtmlOptions,
  type ReverseMode,
} from './text';

const SAMPLE = 'Olá, mundo!\nEste é um texto de exemplo.\nOutra linha, com ação e coração.';

/* ------------------------------------------------------------------ spell checker */

const spellLanguages = [
  { value: 'pt-BR', text: 'Português (BR)' },
  { value: 'en', text: 'English' },
  { value: 'es', text: 'Español' },
  { value: 'fr', text: 'Français' },
];

/** Uses the browser's own spell checker: no dictionary is shipped and nothing is sent anywhere. */
export function SpellChecker() {
  const { t } = useToolTranslation();
  const [language, setLanguage] = useState('pt-BR');
  const [text, setText] = useState('');

  return (
    <div className="flex flex-col gap-5">
      <ToolToolbar>
        <Field label={t('language')}>
          {(props) => (
            <Select
              {...props}
              value={language}
              onValueChange={setLanguage}
              options={spellLanguages.map(({ value, text: label }) => ({ value, label, lang: value }))}
            />
          )}
        </Field>
      </ToolToolbar>
      <Alert>{t('browserNotice')}</Alert>
      <ToolPane title={t('input')} actions={<CopyButton value={text} />}>
        <TextArea
          aria-label={t('input')}
          lang={language}
          spellCheck
          autoCorrect="on"
          value={text}
          className="min-h-72"
          placeholder={t('placeholder')}
          onChange={(event) => {
            setText(event.target.value);
          }}
        />
      </ToolPane>
    </div>
  );
}

/* ------------------------------------------------------------------ sort */

export function AlphabeticalSort() {
  const { i18n } = useToolTranslation();

  return (
    <TextTransform
      sample={'banana\nmaçã\nabacaxi\nÁgua\nlaranja\nitem10\nitem2'}
      options={[
        {
          kind: 'select',
          key: 'unit',
          label: 'unit',
          default: 'lines',
          choices: [
            { value: 'lines', label: 'lines' },
            { value: 'words', label: 'words' },
          ],
        },
        { kind: 'checkbox', key: 'descending', label: 'descending', default: false },
        { kind: 'checkbox', key: 'ignoreCase', label: 'ignoreCase', default: true },
        { kind: 'checkbox', key: 'numeric', label: 'numeric', default: true },
        { kind: 'checkbox', key: 'unique', label: 'unique', default: false },
      ]}
      transform={(input, values) =>
        sortText(input, {
          unit: asString(values.unit) as 'lines' | 'words',
          descending: asBoolean(values.descending),
          ignoreCase: asBoolean(values.ignoreCase),
          numeric: asBoolean(values.numeric),
          unique: asBoolean(values.unique),
          locale: i18n.language,
        })
      }
    />
  );
}

/* ------------------------------------------------------------------ counter */

export function CharacterCounter() {
  const { t } = useToolTranslation();
  const [text, setText] = useState('');
  const stats = textStats(text);
  const rows: [string, number][] = [
    ['characters', stats.characters],
    ['charactersNoSpaces', stats.charactersNoSpaces],
    ['words', stats.words],
    ['lines', stats.lines],
    ['sentences', stats.sentences],
    ['paragraphs', stats.paragraphs],
    ['bytes', stats.bytes],
    ['readingMinutes', stats.readingMinutes],
  ];

  return (
    <ToolPanes>
      <ToolPane
        title={t('input')}
        actions={
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setText('');
            }}
          >
            {t('clear')}
          </Button>
        }
      >
        <TextArea
          aria-label={t('input')}
          value={text}
          className="min-h-72"
          onChange={(event) => {
            setText(event.target.value);
          }}
        />
      </ToolPane>
      <ToolPane title={t('result')}>
        <dl aria-live="polite" className="grid grid-cols-2 gap-2">
          {rows.map(([key, value]) => (
            <div key={key} className="bg-paper-sunken flex flex-col gap-0.5 rounded-md px-3 py-2">
              <dt className="text-ink-muted font-mono text-xs">{t(key)}</dt>
              <dd className="font-mono text-xl font-semibold" aria-label={t(key)}>
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </ToolPane>
    </ToolPanes>
  );
}

/* ------------------------------------------------------------------ occurrences */

const MAX_ROWS = 200;

export function WordOccurrences() {
  const { t } = useToolTranslation();
  const [text, setText] = useState('');
  const [ignoreCase, setIgnoreCase] = useState(true);
  const [ignoreAccents, setIgnoreAccents] = useState(false);
  const [wholeWord, setWholeWord] = useState(true);
  const [minLength, setMinLength] = useState(1);
  const [term, setTerm] = useState('');
  const counts = wordOccurrences(text, { ignoreCase, ignoreAccents, minLength });
  const termCount = countTerm(text, term, { ignoreCase, wholeWord });

  return (
    <div className="flex flex-col gap-5">
      <ToolToolbar>
        <Field label={t('searchTerm')}>
          {(props) => (
            <Input
              {...props}
              value={term}
              className="w-48"
              onChange={(event) => {
                setTerm(event.target.value);
              }}
            />
          )}
        </Field>
        <Field label={t('minLength')}>
          {(props) => (
            <Input
              {...props}
              type="number"
              min={1}
              max={50}
              value={minLength}
              className="w-24"
              onChange={(event) => {
                setMinLength(Math.max(1, Number(event.target.value) || 1));
              }}
            />
          )}
        </Field>
        <Checkbox
          label={t('ignoreCase')}
          checked={ignoreCase}
          className="h-10"
          onChange={(e) => {
            setIgnoreCase(e.target.checked);
          }}
        />
        <Checkbox
          label={t('ignoreAccents')}
          checked={ignoreAccents}
          className="h-10"
          onChange={(e) => {
            setIgnoreAccents(e.target.checked);
          }}
        />
        <Checkbox
          label={t('wholeWord')}
          checked={wholeWord}
          className="h-10"
          onChange={(e) => {
            setWholeWord(e.target.checked);
          }}
        />
      </ToolToolbar>

      <ToolPanes>
        <ToolPane title={t('input')}>
          <TextArea
            aria-label={t('input')}
            value={text}
            className="min-h-72"
            onChange={(event) => {
              setText(event.target.value);
            }}
          />
        </ToolPane>
        <ToolPane title={t('result')}>
          <section aria-label={t('result')} aria-live="polite" className="flex flex-col gap-3">
            {term !== '' && <Output aria-label={t('termCount')}>{t('termResult', { term, count: termCount })}</Output>}
            <Text muted className="text-xs">
              {t('summary', { total: counts.reduce((sum, item) => sum + item.count, 0), distinct: counts.length })}
            </Text>
            <div className="max-h-96 overflow-auto">
              <table className="w-full text-left font-mono text-sm">
                <thead className="text-ink-muted text-xs">
                  <tr>
                    <th className="py-1 pr-4 font-medium">{t('word')}</th>
                    <th className="py-1 font-medium">{t('occurrences')}</th>
                  </tr>
                </thead>
                <tbody>
                  {counts.slice(0, MAX_ROWS).map((item) => (
                    <tr key={item.word} className="border-line border-t">
                      <td className="py-1 pr-4 break-all">{item.word}</td>
                      <td className="py-1">{item.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </ToolPane>
      </ToolPanes>
    </div>
  );
}

/* ------------------------------------------------------------------ html, cut, split, reverse */

export function TextToHtml() {
  return (
    <TextTransform
      sample={SAMPLE}
      outputLabel="html"
      options={[
        {
          kind: 'select',
          key: 'mode',
          label: 'mode',
          default: 'paragraphs',
          choices: [
            { value: 'paragraphs', label: 'modeParagraphs' },
            { value: 'breaks', label: 'modeBreaks' },
            { value: 'plain', label: 'modePlain' },
          ],
        },
        { kind: 'checkbox', key: 'entities', label: 'entities', default: false },
      ]}
      transform={(input, values) =>
        textToHtml(input, { mode: asString(values.mode) as HtmlOptions['mode'], entities: asBoolean(values.entities) })
      }
    />
  );
}

export function TextCutter() {
  return (
    <TextTransform
      sample={'Primeira linha de exemplo\nSegunda linha: valor'}
      options={[
        {
          kind: 'select',
          key: 'mode',
          label: 'mode',
          default: 'first',
          choices: [
            { value: 'first', label: 'modeFirst' },
            { value: 'last', label: 'modeLast' },
            { value: 'range', label: 'modeRange' },
            { value: 'before', label: 'modeBefore' },
            { value: 'after', label: 'modeAfter' },
          ],
        },
        { kind: 'number', key: 'amount', label: 'amount', default: 10, min: 0, max: 1_000_000 },
        { kind: 'number', key: 'from', label: 'from', default: 1, min: 1, max: 1_000_000 },
        { kind: 'number', key: 'to', label: 'to', default: 10, min: 1, max: 1_000_000 },
        { kind: 'text', key: 'marker', label: 'marker', default: ':', width: 'w-24' },
        { kind: 'checkbox', key: 'perLine', label: 'perLine', default: true },
      ]}
      transform={(input, values) =>
        cutText(input, {
          mode: asString(values.mode) as CutOptions['mode'],
          amount: asNumber(values.amount),
          from: asNumber(values.from),
          to: asNumber(values.to),
          marker: asString(values.marker),
          perLine: asBoolean(values.perLine),
        })
      }
    />
  );
}

export function StringSplitter() {
  return (
    <TextTransform
      sample="maçã, banana, laranja, uva"
      outputLabel="parts"
      options={[
        {
          kind: 'select',
          key: 'mode',
          label: 'mode',
          default: 'separator',
          choices: [
            { value: 'separator', label: 'modeSeparator' },
            { value: 'every', label: 'modeEvery' },
          ],
        },
        { kind: 'text', key: 'separator', label: 'separator', default: ',', width: 'w-28' },
        { kind: 'checkbox', key: 'useRegex', label: 'useRegex', default: false },
        { kind: 'number', key: 'everyN', label: 'everyN', default: 3, min: 1, max: 1_000_000 },
        { kind: 'checkbox', key: 'trim', label: 'trim', default: true },
        { kind: 'checkbox', key: 'removeEmpty', label: 'removeEmpty', default: true },
      ]}
      transform={(input, values, t) => {
        const result = splitString(input, {
          mode: asString(values.mode) as 'separator' | 'every',
          separator: asString(values.separator),
          useRegex: asBoolean(values.useRegex),
          everyN: asNumber(values.everyN),
          trim: asBoolean(values.trim),
          removeEmpty: asBoolean(values.removeEmpty),
        });

        return result.ok ? result.parts.join('\n') : { error: t('invalidRegex') };
      }}
    />
  );
}

export function TextReverser() {
  return (
    <TextTransform
      sample={SAMPLE}
      options={[
        {
          kind: 'select',
          key: 'mode',
          label: 'mode',
          default: 'characters',
          choices: [
            { value: 'characters', label: 'modeCharacters' },
            { value: 'words', label: 'modeWords' },
            { value: 'wordLetters', label: 'modeWordLetters' },
            { value: 'lines', label: 'modeLines' },
          ],
        },
      ]}
      transform={(input, values) => reverseText(input, asString(values.mode) as ReverseMode)}
    />
  );
}

/* ------------------------------------------------------------------ character info */

const MAX_CHARS = 300;

export function CharacterInfo() {
  const { t } = useToolTranslation();
  const [text, setText] = useState('Aç😀');
  const items = charInfo(text).slice(0, MAX_CHARS);
  const columns = ['character', 'codePoint', 'decimal', 'utf8', 'utf16', 'htmlEntity', 'jsEscape', 'category'] as const;

  return (
    <div className="flex flex-col gap-5">
      <ToolPane title={t('input')}>
        <TextArea
          aria-label={t('input')}
          value={text}
          className="min-h-24"
          onChange={(event) => {
            setText(event.target.value);
          }}
        />
      </ToolPane>
      <div className="overflow-auto">
        <table className="w-full text-left font-mono text-sm">
          <thead className="text-ink-muted text-xs">
            <tr>
              {columns.map((column) => (
                <th key={column} className="py-1 pr-4 font-medium whitespace-nowrap">
                  {t(column)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.map((item, index) => (
              <tr key={`${String(index)}-${item.codePoint}`} className="border-line border-t">
                <td className="py-1 pr-4 text-lg">{item.char.trim() === '' ? '␣' : item.char}</td>
                <td className="py-1 pr-4">{item.codePoint}</td>
                <td className="py-1 pr-4">{item.decimal}</td>
                <td className="py-1 pr-4">{item.utf8}</td>
                <td className="py-1 pr-4">{item.utf16}</td>
                <td className="py-1 pr-4">{item.htmlEntity}</td>
                <td className="py-1 pr-4">{item.jsEscape}</td>
                <td className="py-1 pr-4">{t(`category_${item.category}`)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ case */

export function CaseConverter() {
  const { t, i18n } = useToolTranslation();
  const [text, setText] = useState('Hello big World');

  return (
    <div className="flex flex-col gap-5">
      <ToolPane title={t('input')}>
        <TextArea
          aria-label={t('input')}
          value={text}
          className="min-h-32"
          onChange={(event) => {
            setText(event.target.value);
          }}
        />
      </ToolPane>
      <ul className="grid gap-2 lg:grid-cols-2">
        {caseStyles.map((style: CaseStyle) => {
          const converted = convertCase(text, style);

          return (
            <li key={style} className="bg-paper-sunken flex items-center justify-between gap-3 rounded-sm px-3 py-2">
              <div className="min-w-0">
                <p className="text-ink-muted font-mono text-[11px]">{t(`case_${style}`)}</p>
                <p className="font-mono text-sm break-all whitespace-pre-wrap">{converted}</p>
              </div>
              <CopyButton value={converted} aria-label={`${i18n.t('actions.copy')} ${t(`case_${style}`)}`} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ words, accents, newlines */

export function NumberToWords() {
  return (
    <TextTransform
      sample={'1234,56\n2500000'}
      inputLabel="numbers"
      options={[
        {
          kind: 'select',
          key: 'language',
          label: 'outputLanguage',
          default: 'pt',
          choices: [
            { value: 'pt', text: 'Português' },
            { value: 'en', text: 'English' },
          ],
        },
        {
          kind: 'select',
          key: 'mode',
          label: 'mode',
          default: 'number',
          choices: [
            { value: 'number', label: 'modeNumber' },
            { value: 'currency', label: 'modeCurrency' },
          ],
        },
      ]}
      transform={(input, values, t) => {
        const errors: string[] = [];
        const lines = input.split(/\r\n|\r|\n/).map((line) => {
          if (line.trim() === '') {
            return '';
          }

          const result = numberToWords(
            line,
            asString(values.language) as WordsLanguage,
            asString(values.mode) as NumberToWordsMode,
          );

          if (result.ok) {
            return result.text;
          }

          errors.push(t(result.error === 'tooBig' ? 'tooBig' : 'invalidNumber', { line }));

          return '';
        });

        return errors.length > 0 ? { error: errors.join(' ') } : lines.join('\n');
      }}
    />
  );
}

export function RemoveAccents() {
  return (
    <TextTransform
      sample={SAMPLE}
      options={[{ kind: 'checkbox', key: 'removeSpecial', label: 'removeSpecial', default: false }]}
      transform={(input, values) => removeAccents(input, { removeSpecial: asBoolean(values.removeSpecial) })}
    />
  );
}

export function ReplaceNewlines() {
  return (
    <TextTransform
      sample={'linha 1\nlinha 2\n\nlinha 3'}
      options={[
        {
          kind: 'select',
          key: 'mode',
          label: 'mode',
          default: 'replace',
          choices: [
            { value: 'remove', label: 'modeRemove' },
            { value: 'replace', label: 'modeReplace' },
            { value: 'insert', label: 'modeInsert' },
          ],
        },
        { kind: 'text', key: 'replacement', label: 'replacement', default: ' ', width: 'w-28' },
        { kind: 'text', key: 'find', label: 'find', default: ';', width: 'w-28' },
        { kind: 'checkbox', key: 'collapse', label: 'collapse', default: true },
      ]}
      transform={(input, values) =>
        replaceNewlines(input, {
          mode: asString(values.mode) as 'remove' | 'replace' | 'insert',
          replacement: asString(values.replacement),
          find: asString(values.find),
          collapse: asBoolean(values.collapse),
        })
      }
    />
  );
}
