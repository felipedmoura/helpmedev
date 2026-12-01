# Adding a tool

Most tools are frontend-only. You do not need to know the backend to add one.

## 1. Decide where it runs

Prefer **client-side** ([ADR 0003](../adr/0003-client-side-processing-by-default.md)). Use the server only when
the browser cannot do the job (e.g. raw network access). Server tools need a justification in the PR.

## 2. Create the tool folder (client-side example)

```text
web-ui/src/features/Tools/CaseConverter/
├── manifest.ts          # metadata + lazy component + translations
├── CaseConverter.tsx    # UI (default export)
├── case.ts              # pure logic, no React
├── case.test.ts         # unit tests for the logic
└── locales/
    ├── en.json          # source of truth for keys
    ├── pt.json
    ├── es.json
    └── fr.json
```

`locales/en.json` must contain `name` and `description`, plus any UI strings:

```json
{ "name": "Case Converter", "description": "Convert text between camelCase, snake_case and more.", "input": "Text" }
```

`manifest.ts`:

```ts
import { lazy } from 'react';
import { CaseSensitive } from 'lucide-react';

import { ToolCategory } from '_enums/Tool/ToolCategory';
import { ToolProcessing } from '_enums/Tool/ToolProcessing';
import { defineTool } from '_features/Tools/types';

import en from './locales/en.json';
import es from './locales/es.json';
import fr from './locales/fr.json';
import pt from './locales/pt.json';

export const caseConverter = defineTool({
  id: 'case-converter',                 // unique, kebab-case; URL is /tools/case-converter
  category: ToolCategory.Text,
  icon: CaseSensitive,
  tags: ['camelcase', 'snake_case', 'kebab-case'], // language-neutral search keywords
  processing: ToolProcessing.Client,
  component: lazy(() => import('./CaseConverter')),
  messages: { en, pt, es, fr },          // type-checked against en.json
});
```

The component uses the shared primitives and the tool's translations. The tool page already provides the
header, the Local/Server indicator, the Pin button and the sidebar entry, so the component renders only the
tool itself (`ToolToolbar`, `ToolPanes`/`ToolPane`, `Alert` for notices):

```tsx
import { useState } from 'react';

import { useToolTranslation } from '_features/Tools/tool-context';
import { ToolPane } from '_layout/tool';
import { TextArea } from '_ui';

export default function CaseConverter() {
  const { t } = useToolTranslation();   // keys from this tool's locales/*.json
  const [input, setInput] = useState('');

  return (
    <ToolPane title={t('input')}>
      <TextArea aria-label={t('input')} value={input} onChange={(e) => setInput(e.target.value)} />
    </ToolPane>
  );
}
```

## Shortcut: kit tools

Generators, validators, text transforms and calculators do not need their own UI. Put the pure function in the
matching domain folder (`Documents/`, `Strings/`, `Math/`…), configure a kit component in that domain's
`components.tsx` and describe the tool in `manifests.ts` ([ADR 0012](../adr/0012-data-driven-tool-kit.md)):

```tsx
// components.tsx
export function CpfGenerator() {
  return (
    <ListGenerator
      options={[{ kind: 'checkbox', key: 'formatted', label: 'formatted', default: true }]}
      generate={(values, count) => times(count, () => generateCpf({ formatted: asBoolean(values.formatted) }))}
    />
  );
}

// manifests.ts
export const cpfGenerator = defineKitTool({
  id: 'cpf-generator',
  category: ToolCategory.Generators,
  icon: User,
  tags: ['cpf', 'generator'],
  name: fourLocales('CPF Generator', 'Gerador de CPF', 'Generador de CPF', 'Générateur de CPF'),
  description: fourLocales('…', '…', '…', '…'),
  component: load('CpfGenerator'),
});
```

Option labels are translation keys; shared ones (`generate`, `count`, `formatted`, `valid`…) come from
`Kit/messages.ts`, tool-specific ones go in `extra`. Then add the manifest to the domain list that `registry.ts`
spreads.

## 3. Register it

Add one line to `web-ui/src/features/Tools/registry.ts`:

```ts
export const tools: readonly ToolManifest[] = [
  jsonFormatter,
  // …
  caseConverter,
  dnsLookup,
];
```

Routing, the catalog card, category pages, search and translation loading are automatic.

A **new category** needs: a value in `src/enums/Tool/ToolCategory.ts` (with order and icon) and
`categories.<value>.name/description` in all four `src/i18n/locales/*.json` files.

## 4. Test

- Unit-test the pure logic (`*.test.ts` next to it).
- Add a component test when the tool has non-trivial interaction (see `JsonFormatter.test.tsx`).
- The registry test automatically checks id format, category and translation parity.

```bash
make test-web && make lint-web
```

## Shared capabilities (what you get, and what to opt into)

- **Permalinks** ([ADR 0013](../adr/0013-shareable-tool-state-in-the-url-fragment.md)): kit tools get "Copy link" for
  free. Option keys must not start with `_`. Custom tools can reuse `encodeShare`/`decodeShare` from `Kit/share.ts`.
- **Files**: give an input `TextArea` the `onFileText` prop to accept dropped or opened text files (2 MB cap,
  binary rejected). Binary inputs use `readBytesFile` (128 MB cap).
- **Handoff** ([ADR 0016](../adr/0016-smart-paste-and-tool-handoff.md)): to receive text from smart paste and the
  "Send to…" menu, add the tool id to `Detect/input-tools.ts`, and call `useInitialInput()` if the tool does not
  use the kit. To be recognized by smart paste, add a rule to `Detect/detect.ts` with a test.
- **History** ([ADR 0019](../adr/0019-opt-in-input-history.md)): render `<HistoryMenu value={input} onRestore={setInput} />` in the
  input pane (kit transforms and validators already do). If the input can be a credential, add the tool id to
  `historyExcludedTools` in `state/history.ts`.
- **Offline** ([ADR 0015](../adr/0015-offline-first-service-worker.md)) and **SEO**
  ([ADR 0014](../adr/0014-build-time-seo-prerender.md)) need nothing: chunks are precached and every tool gets a
  prerendered page from its manifest (write a good English `name` and `description`).
- **Integration panel** ("Use it in your system", `features/Integration`): every tool page has it, with no work from
  you. A tool with an agent tool (`Agents/tools`, matched by `webToolId`) shows its CLI, Node and MCP call with the
  schema and a live example result. To also show a Laravel snippet, add the tool id to `Integration/laravel.ts` (only
  for logic ported to `packages/laravel`, ADR 0029). Everything else says it runs only in the browser.
- **Privacy guard**: `e2e/privacy.spec.ts` visits every client-side tool and fails on any API call (other than the
  health poll) or third-party request, so a tool declared `Client` cannot silently phone home.

## Server-side tools

When a tool needs the backend, also:

1. **API** (`api/`): `Http/Requests/<Domain>/…Request` (validation), `Data/<Domain>/…` (data objects),
   `Services/…Service` (use case, caching), `Http/Resources/<Domain>/…Resource` (contract),
   a thin `Http/Controllers/…Controller`, a route in `routes/api/v1.php` with a named rate limiter
   (`App\Enums\RateLimit` + `AppServiceProvider`), an audit event + listener (`LogAction` case; never log user
   input), translations in `lang/{en,pt,es,fr}`, Pest feature tests, and the endpoint in `docs/api/openapi.yaml`.
2. **Internal service** (only if PHP is not suitable): extend netkit or justify a new service with an ADR.
3. **Web UI**: route tuple in `src/api/routes`, fetcher in `src/api/fetchers`, hook in `src/api/hooks`, types in
   `src/types/{api,models}`, `processing: ToolProcessing.Server`, and a visible notice of what is sent.
   Use `describeApiError()` for error messages. See `features/Tools/DnsLookup` for a complete example.
4. **Integration panel**: add the route to `features/Integration/endpoints.ts` (path, payload fields, request and
   response examples, rate limit) and its `endpoints.<id>` texts to the four files in `Integration/locales`.
   `Integration.test.ts` fails when a server tool has no entry, a path differs from `src/api/routes`, or a locale
   lacks a field description.
