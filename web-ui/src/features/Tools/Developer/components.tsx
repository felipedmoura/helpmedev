import { TextTransform, type TransformResult } from '_features/Tools/Kit/TextTransform';
import { asBoolean, asString } from '_features/Tools/Kit/option-values';

import { csvToJson, jsonToCsv, jsonToYaml, yamlToJson, type ConvertResult } from './convert';
import { escapeFormats, escapeText, type EscapeFormat } from './escape';
import { convertIdentifiers, identifierStyles, slugify, type IdentifierStyle } from './identifiers';
import { formatSql, formatXml, sqlDialects, type SqlDialect } from './markup';
import { analyzeCsp } from './csp';
import { curlTargets, parseCurl, renderCurl, type CurlTarget } from './curl';
import { composeToRun, runToCompose } from './docker';
import { analyze, type Dialect } from './semver';
import { jsonToTypes, type TypeTarget } from './types';

const toResult = (result: ConvertResult): TransformResult => (result.ok ? result.output : { error: result.error });

const YAML_SAMPLE = 'name: HelpMeDev\ntags:\n  - tools\n  - developers\nsettings:\n  offline: true\n  retries: 3\n';
const JSON_SAMPLE = '{"id":1,"name":"Ada","email":null,"roles":["admin","dev"],"address":{"city":"London","zip":"N1"}}';

export function YamlJson() {
  return (
    <TextTransform
      sample={YAML_SAMPLE}
      options={[
        {
          kind: 'select',
          key: 'mode',
          label: 'mode',
          default: 'yamlToJson',
          choices: [
            { value: 'yamlToJson', label: 'yamlToJson' },
            { value: 'jsonToYaml', label: 'jsonToYaml' },
          ],
        },
      ]}
      transform={(input, values) =>
        toResult(asString(values.mode) === 'jsonToYaml' ? jsonToYaml(input) : yamlToJson(input))
      }
    />
  );
}

export function CsvJson() {
  return (
    <TextTransform
      sample={'name,age,city\nAda,36,"London, UK"\nLinus,54,Portland'}
      options={[
        {
          kind: 'select',
          key: 'mode',
          label: 'mode',
          default: 'csvToJson',
          choices: [
            { value: 'csvToJson', label: 'csvToJson' },
            { value: 'jsonToCsv', label: 'jsonToCsv' },
          ],
        },
        {
          kind: 'select',
          key: 'delimiter',
          label: 'delimiter',
          default: ',',
          choices: [
            { value: ',', label: 'comma' },
            { value: ';', label: 'semicolon' },
            { value: '\t', label: 'tab' },
            { value: '|', label: 'pipe' },
          ],
        },
        { kind: 'checkbox', key: 'header', label: 'header', default: true },
      ]}
      transform={(input, values) => {
        const delimiter = asString(values.delimiter);

        return toResult(
          asString(values.mode) === 'jsonToCsv'
            ? jsonToCsv(input, delimiter)
            : csvToJson(input, delimiter, asBoolean(values.header)),
        );
      }}
    />
  );
}

export function JsonToTypes() {
  return (
    <TextTransform
      sample={JSON_SAMPLE}
      options={[
        {
          kind: 'select',
          key: 'target',
          label: 'target',
          default: 'typescript',
          choices: [
            { value: 'typescript', text: 'TypeScript' },
            { value: 'zod', text: 'Zod' },
            { value: 'go', text: 'Go' },
            { value: 'php', text: 'PHP' },
            { value: 'python', text: 'Python' },
          ],
        },
        { kind: 'text', key: 'rootName', label: 'rootName', default: 'Root' },
      ]}
      transform={(input, values, t) => {
        const result = jsonToTypes(input, asString(values.target) as TypeTarget, asString(values.rootName) || 'Root');

        return result.ok
          ? result.output
          : { error: result.error === 'rootNotObject' ? t('rootNotObject') : result.error };
      }}
    />
  );
}

export function EscapeText() {
  return (
    <TextTransform
      sample={'He said "hi" & left <now>\nnext line'}
      options={[
        {
          kind: 'select',
          key: 'format',
          label: 'format',
          default: 'html',
          choices: escapeFormats.map((value) => ({ value, label: value })),
        },
        {
          kind: 'select',
          key: 'direction',
          label: 'direction',
          default: 'escape',
          choices: [
            { value: 'escape', label: 'escape' },
            { value: 'unescape', label: 'unescape' },
          ],
        },
      ]}
      transform={(input, values) => {
        const result = escapeText(
          input,
          asString(values.format) as EscapeFormat,
          asString(values.direction) === 'unescape' ? 'unescape' : 'escape',
        );

        return result.ok ? result.output : { error: result.error };
      }}
    />
  );
}

export function IdentifierCase() {
  return (
    <TextTransform
      sample={'user_account_id\nHTTPServerError\nmy-component name'}
      options={[
        {
          kind: 'select',
          key: 'style',
          label: 'style',
          default: 'camel',
          choices: identifierStyles.map((value) => ({ value, label: value })),
        },
      ]}
      transform={(input, values) => convertIdentifiers(input, asString(values.style) as IdentifierStyle)}
    />
  );
}

export function Slugify() {
  return (
    <TextTransform
      sample={'Olá, Mundo! Este é um título de exemplo'}
      options={[
        {
          kind: 'select',
          key: 'separator',
          label: 'separator',
          default: '-',
          choices: [
            { value: '-', label: 'hyphen' },
            { value: '_', label: 'underscore' },
          ],
        },
      ]}
      transform={(input, values) =>
        input
          .split(/\r?\n/)
          .map((line) => slugify(line, asString(values.separator)))
          .join('\n')
      }
    />
  );
}

export function XmlFormatter() {
  return (
    <TextTransform
      sample={'<?xml version="1.0"?><catalog><book id="1"><title>Dune</title><tags/></book></catalog>'}
      options={[
        {
          kind: 'select',
          key: 'mode',
          label: 'mode',
          default: 'pretty',
          choices: [
            { value: 'pretty', label: 'pretty' },
            { value: 'minify', label: 'minify' },
          ],
        },
      ]}
      transform={(input, values) => {
        const result = formatXml(input, asString(values.mode) === 'minify' ? 'minify' : 'pretty');

        return result.ok ? result.output : { error: result.error };
      }}
    />
  );
}

export function SqlFormatter() {
  return (
    <TextTransform
      sample={
        "select u.id, u.name, count(o.id) as orders from users u left join orders o on o.user_id = u.id where u.active = 1 and o.created_at > '2026-01-01' group by u.id, u.name order by orders desc"
      }
      options={[
        {
          kind: 'select',
          key: 'dialect',
          label: 'dialect',
          default: 'sql',
          choices: sqlDialects.map((value) => ({ value, text: value })),
        },
        { kind: 'checkbox', key: 'uppercase', label: 'uppercase', default: true },
      ]}
      transform={(input, values) => {
        const result = formatSql(input, asString(values.dialect) as SqlDialect, asBoolean(values.uppercase));

        return result.ok ? result.output : { error: result.error };
      }}
    />
  );
}

const curlLabels: Record<CurlTarget, string> = {
  fetch: 'JavaScript (fetch)',
  axios: 'JavaScript (axios)',
  python: 'Python (requests)',
  php: 'PHP (Laravel Http)',
  go: 'Go (net/http)',
};

export function CurlConverter() {
  return (
    <TextTransform
      sample={`curl -X POST 'https://api.example.com/v1/users' \\\n  -H 'Content-Type: application/json' \\\n  -H 'Authorization: Bearer TOKEN' \\\n  -d '{"name":"Ada"}'`}
      inputLabel="command"
      outputLabel="code"
      options={[
        {
          kind: 'select',
          key: 'target',
          label: 'target',
          default: 'fetch',
          choices: curlTargets.map((value) => ({ value, text: curlLabels[value] })),
        },
      ]}
      transform={(input, values, t) => {
        const parsed = parseCurl(input);

        if (!parsed.ok) {
          return parsed.error === 'empty' ? '' : { error: t(`error_${parsed.error}`) };
        }

        return renderCurl(parsed.request, asString(values.target) as CurlTarget);
      }}
    />
  );
}

export function CspAnalyzer() {
  return (
    <TextTransform
      sample="Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.example.com; img-src * data:"
      inputLabel="policy"
      outputLabel="analysis"
      transform={(input, _values, t) => {
        const analysis = analyzeCsp(input);

        if (!analysis) {
          return '';
        }

        const mark = { ok: '✔', info: 'ℹ', warn: '⚠', fail: '✘' } as const;

        return [
          ...analysis.findings.map(
            (finding) => `${mark[finding.level]} ${t(`finding_${finding.code}`, finding.params ?? {})}`,
          ),
          '',
          t('directives'),
          ...analysis.directives.map(([name, sources]) => `  ${name}: ${sources.join(' ') || '—'}`),
        ].join('\n');
      }}
    />
  );
}

export function SemverCalculator() {
  return (
    <TextTransform
      sample={'1.1.0\n1.2.0\n1.4.2\n1.9.3\n2.0.0-beta.1\n2.0.0\n2.3.1'}
      inputLabel="versions"
      outputLabel="result"
      options={[
        {
          kind: 'text',
          key: 'range',
          label: 'range',
          default: '^1.2.0 || ^2.1',
          placeholder: '^1.2.3, ~2.0, >=1.0 <2',
        },
        {
          kind: 'select',
          key: 'dialect',
          label: 'dialect',
          default: 'npm',
          choices: [
            { value: 'npm', text: 'npm / yarn / pnpm' },
            { value: 'composer', text: 'Composer' },
          ],
        },
        { kind: 'checkbox', key: 'pre', label: 'includePrerelease', default: false },
      ]}
      transform={(input, values, t) => {
        if (!asString(values.range).trim()) {
          return '';
        }

        const result = analyze(
          asString(values.range),
          input.split(/\r?\n/),
          asString(values.dialect) as Dialect,
          asBoolean(values.pre),
        );

        if ('error' in result) {
          return { error: t('invalidRange', { part: result.error }) };
        }

        return [
          `${t('meaning')}: ${result.range}`,
          `${t('highest')}: ${result.highest ?? t('none')}`,
          '',
          ...result.matching.map((version) => `✓ ${version}`),
          ...result.failing.map((version) => `✗ ${version}`),
          ...result.invalid.map((version) => `? ${version} (${t('notAVersion')})`),
        ].join('\n');
      }}
    />
  );
}

export function DockerCompose() {
  return (
    <TextTransform
      sample={
        'docker run -d --name web -p 8080:80 \\\n  -v ./html:/usr/share/nginx/html:ro \\\n  -e TZ=America/Sao_Paulo --restart unless-stopped nginx:1.27'
      }
      inputLabel="input"
      outputLabel="output"
      options={[
        {
          kind: 'select',
          key: 'mode',
          label: 'mode',
          default: 'toCompose',
          choices: [
            { value: 'toCompose', label: 'toCompose' },
            { value: 'toRun', label: 'toRun' },
          ],
        },
      ]}
      transform={(input, values, t) => {
        if (!input.trim()) {
          return '';
        }

        const result = asString(values.mode) === 'toRun' ? composeToRun(input) : runToCompose(input);

        if (!result.ok) {
          return { error: t(`error_${result.error}`) };
        }

        const notes = result.skipped.map((item) => `# ${t('notConverted')}: ${item}`);

        return [result.output.trimEnd(), ...(notes.length ? ['', ...notes] : [])].join('\n');
      }}
    />
  );
}
