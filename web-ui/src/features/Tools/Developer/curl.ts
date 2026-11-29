export interface ParsedCurl {
  url: string;
  method: string;
  headers: [string, string][];
  body?: string;
  user?: string;
  insecure: boolean;
}

export type CurlParse =
  { ok: true; request: ParsedCurl } | { ok: false; error: 'empty' | 'notCurl' | 'noUrl' | 'unterminated' };

/** POSIX-like word splitting: single quotes, double quotes (with backslash escapes), `\` line continuations, `$'…'`. */
export function shellSplit(input: string): string[] | null {
  const words: string[] = [];
  let current = '';
  let started = false;
  let index = 0;
  const text = input.replace(/\\\r?\n/g, ' ');

  while (index < text.length) {
    const char = text.charAt(index);

    if (/\s/.test(char)) {
      if (started) {
        words.push(current);
        current = '';
        started = false;
      }
      index += 1;
    } else if (char === "'" || (char === '$' && text.charAt(index + 1) === "'")) {
      const ansi = char === '$';
      const end = text.indexOf("'", index + (ansi ? 2 : 1));

      if (end < 0) {
        return null;
      }

      const raw = text.slice(index + (ansi ? 2 : 1), end);

      current += ansi ? raw.replace(/\\n/g, '\n').replace(/\\t/g, '\t').replace(/\\'/g, "'") : raw;
      started = true;
      index = end + 1;
    } else if (char === '"') {
      let end = index + 1;
      let value = '';

      while (end < text.length && text.charAt(end) !== '"') {
        if (text.charAt(end) === '\\' && /["\\$`]/.test(text.charAt(end + 1))) {
          value += text.charAt(end + 1);
          end += 2;
        } else {
          value += text.charAt(end);
          end += 1;
        }
      }
      if (end >= text.length) {
        return null;
      }
      current += value;
      started = true;
      index = end + 1;
    } else if (char === '\\' && index + 1 < text.length) {
      current += text.charAt(index + 1);
      started = true;
      index += 2;
    } else {
      current += char;
      started = true;
      index += 1;
    }
  }

  if (started) {
    words.push(current);
  }

  return words;
}

const WITH_VALUE_IGNORED = new Set([
  '-m',
  '--max-time',
  '--connect-timeout',
  '-o',
  '--output',
  '-A',
  '--user-agent',
  '-e',
  '--referer',
  '--retry',
  '-w',
]);

export function parseCurl(command: string): CurlParse {
  if (!command.trim()) {
    return { ok: false, error: 'empty' };
  }

  const words = shellSplit(command.trim());

  if (!words) {
    return { ok: false, error: 'unterminated' };
  }
  if (words[0] !== 'curl') {
    return { ok: false, error: 'notCurl' };
  }

  const request: ParsedCurl = { url: '', method: '', headers: [], insecure: false };
  const data: string[] = [];
  let getMode = false;
  let json = false;

  for (let index = 1; index < words.length; index += 1) {
    const word = words[index] ?? '';
    const next = () => words[++index] ?? '';
    const [flag, inline] =
      word.startsWith('--') && word.includes('=')
        ? [word.slice(0, word.indexOf('=')), word.slice(word.indexOf('=') + 1)]
        : [word, undefined];
    const value = () => inline ?? next();

    if (flag === '-X' || flag === '--request') {
      request.method = value().toUpperCase();
    } else if (flag === '-H' || flag === '--header') {
      const header = value();
      const split = header.indexOf(':');

      if (split > 0) {
        request.headers.push([header.slice(0, split).trim(), header.slice(split + 1).trim()]);
      }
    } else if (['-d', '--data', '--data-raw', '--data-binary', '--data-ascii', '--data-urlencode'].includes(flag)) {
      data.push(value());
    } else if (flag === '--json') {
      data.push(value());
      json = true;
    } else if (flag === '-u' || flag === '--user') {
      request.user = value();
    } else if (flag === '-G' || flag === '--get') {
      getMode = true;
    } else if (flag === '-I' || flag === '--head') {
      request.method = 'HEAD';
    } else if (flag === '-k' || flag === '--insecure') {
      request.insecure = true;
    } else if (flag === '--url') {
      request.url = value();
    } else if (WITH_VALUE_IGNORED.has(flag)) {
      value();
    } else if (/^-[A-Za-z]{2,}$/.test(word) && !word.startsWith('--')) {
      // Combined short flags such as -sSL carry no values we care about.
      continue;
    } else if (!word.startsWith('-') && request.url === '') {
      request.url = word;
    }
  }

  if (!request.url) {
    return { ok: false, error: 'noUrl' };
  }

  if (data.length > 0) {
    const joined = data.join('&');

    if (getMode) {
      request.url += (request.url.includes('?') ? '&' : '?') + joined;
    } else {
      request.body = joined;
    }
  }
  if (json && !request.headers.some(([name]) => name.toLowerCase() === 'content-type')) {
    request.headers.push(['Content-Type', 'application/json']);
  }
  if (!request.method) {
    request.method = request.body !== undefined ? 'POST' : 'GET';
  }
  if (request.body !== undefined && !request.headers.some(([name]) => name.toLowerCase() === 'content-type') && !json) {
    request.headers.push(['Content-Type', 'application/x-www-form-urlencoded']);
  }

  return { ok: true, request };
}

export const curlTargets = ['fetch', 'axios', 'python', 'php', 'go'] as const;
export type CurlTarget = (typeof curlTargets)[number];

const js = (value: string): string => `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`;
const py = js;
const php = (value: string): string => `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
const goString = (value: string): string => JSON.stringify(value);

function basicAuthHeader(user: string): string {
  return `Basic ${btoa(user)}`;
}

function headersWithAuth(request: ParsedCurl): [string, string][] {
  return request.user ? [...request.headers, ['Authorization', basicAuthHeader(request.user)]] : request.headers;
}

export function renderCurl(request: ParsedCurl, target: CurlTarget): string {
  const headers = headersWithAuth(request);
  const hasBody = request.body !== undefined;

  switch (target) {
    case 'fetch': {
      const lines = [`method: ${js(request.method)}`];

      if (headers.length > 0) {
        lines.push(`headers: {\n${headers.map(([name, value]) => `    ${js(name)}: ${js(value)},`).join('\n')}\n  }`);
      }
      if (hasBody) {
        lines.push(`body: ${js(request.body ?? '')}`);
      }

      return `const response = await fetch(${js(request.url)}, {\n  ${lines.join(',\n  ')},\n});\nconst data = await response.text();`;
    }
    case 'axios': {
      const lines = [`method: ${js(request.method.toLowerCase())}`, `url: ${js(request.url)}`];

      if (headers.length > 0) {
        lines.push(`headers: {\n${headers.map(([name, value]) => `    ${js(name)}: ${js(value)},`).join('\n')}\n  }`);
      }
      if (hasBody) {
        lines.push(`data: ${js(request.body ?? '')}`);
      }

      return `import axios from 'axios';\n\nconst response = await axios({\n  ${lines.join(',\n  ')},\n});`;
    }
    case 'python': {
      const args = [py(request.method), py(request.url)];
      const named: string[] = [];

      if (headers.length > 0) {
        named.push(
          `headers={\n${headers.map(([name, value]) => `        ${py(name)}: ${py(value)},`).join('\n')}\n    }`,
        );
      }
      if (hasBody) {
        named.push(`data=${py(request.body ?? '')}`);
      }
      if (request.insecure) {
        named.push('verify=False');
      }

      return `import requests\n\nresponse = requests.request(\n    ${[...args, ...named].join(',\n    ')},\n)\nprint(response.text)`;
    }
    case 'php': {
      const method = request.method.toLowerCase();
      const chain = [
        `Http::withHeaders([\n${headers.map(([name, value]) => `    ${php(name)} => ${php(value)},`).join('\n')}\n])`,
      ];
      const call = hasBody
        ? `->withBody(${php(request.body ?? '')}, ${php(headers.find(([name]) => name.toLowerCase() === 'content-type')?.[1] ?? 'text/plain')})->send(${php(request.method)}, ${php(request.url)})`
        : `->${['get', 'head', 'delete'].includes(method) ? method : 'send'}(${['get', 'head', 'delete'].includes(method) ? php(request.url) : `${php(request.method)}, ${php(request.url)}`})`;

      return `use Illuminate\\Support\\Facades\\Http;\n\n$response = ${chain.join('')}${request.insecure ? '\n    ->withoutVerifying()' : ''}\n    ${call};`;
    }
    case 'go': {
      const body = hasBody ? `strings.NewReader(${goString(request.body ?? '')})` : 'nil';
      const lines = headers.map(([name, value]) => `\treq.Header.Set(${goString(name)}, ${goString(value)})`);

      return `package main\n\nimport (\n\t"fmt"\n\t"io"\n\t"net/http"${hasBody ? '\n\t"strings"' : ''}\n)\n\nfunc main() {\n\treq, _ := http.NewRequest(${goString(request.method)}, ${goString(request.url)}, ${body})\n${lines.join('\n')}${lines.length ? '\n' : ''}\tres, err := http.DefaultClient.Do(req)\n\tif err != nil {\n\t\tpanic(err)\n\t}\n\tdefer res.Body.Close()\n\tdata, _ := io.ReadAll(res.Body)\n\tfmt.Println(string(data))\n}`;
    }
  }
}
