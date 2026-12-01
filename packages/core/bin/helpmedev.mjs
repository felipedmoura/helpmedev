#!/usr/bin/env node
// helpmedev: command line access to the same logic as the web tools. No dependencies beyond the package itself.
import { readFileSync } from 'node:fs';

import * as core from '../dist/index.js';

const HELP = `helpmedev <command> [arguments] [--json] [--count N]

Documents       cpf|cnpj|pis|cnh|renavam|cep|cns  generate | validate <value>
Payments        pix build <key> <name> <city> [amount]   |   pix decode <code>
                boleto validate <linha digitável>        |   nfe-key validate <44 characters>
Dates           holidays <year>   |   business-days <from> <to>   |   add-business-days <date> <n>
Developer       cron <expression>   |   cidr <ip/prefix>   |   color <css color> [background]
                base <number> <from-base> <to-base>   |   slug <text>   |   case <style> <text>
                totp <base32 secret>   |   ulid|nanoid|ksuid   |   hash <algorithm> <text>
                jwt <token> [--key <secret|PEM|JWK> | --key-file <path>]   (verifies the signature with a key)
                curl <command> --to fetch|axios|python|php|go   |   markdown <file or -> (safe HTML)
Agents          mcp                      MCP server over stdio (local tools; for Claude Code, VS Code, Cursor…)
                tools [--json]           list the agent tools   |   call <tool> '<json input>' (or - for stdin)

Exit code 1 means the input is invalid (validate) or the command failed.`;

const argv = process.argv.slice(2);
const flags = { json: false, count: 1, to: 'fetch', key: undefined };
const args = [];

for (let index = 0; index < argv.length; index += 1) {
  const word = argv[index] ?? '';

  if (word === '--json') {
    flags.json = true;
  } else if (word === '--count') {
    flags.count = Math.max(1, Math.min(1000, Number(argv[++index]) || 1));
  } else if (word === '--to') {
    flags.to = argv[++index] ?? 'fetch';
  } else if (word === '--key') {
    flags.key = argv[++index] ?? '';
  } else if (word === '--key-file') {
    // A file keeps the secret out of the shell history and the process list.
    flags.key = readFileSync(argv[++index] ?? '', 'utf8').trim();
  } else if (word === '-h' || word === '--help') {
    args.unshift('help');
  } else {
    args.push(word);
  }
}

const out = (value) => {
  console.log(flags.json ? JSON.stringify(value, null, 2) : typeof value === 'string' ? value : JSON.stringify(value, null, 2));
};
const fail = (message) => {
  console.error(message);
  process.exit(1);
};
const need = (value, usage) => (value === undefined ? fail(`Missing argument. Usage: ${usage}`) : value);
const repeat = (make) => Array.from({ length: flags.count }, make).join('\n');
const verdict = (valid, value) => {
  if (flags.json) {
    out({ value, valid });
  } else {
    console.log(valid ? 'valid' : 'invalid');
  }

  process.exit(valid ? 0 : 1);
};

const documents = {
  cpf: { generate: () => core.generateCpf({ formatted: true }), validate: core.isValidCpf },
  cnpj: { generate: () => core.generateCnpj({ formatted: true }), validate: core.isValidCnpj },
  pis: { generate: () => core.generatePis({ formatted: true }), validate: core.isValidPis },
  cnh: { generate: () => core.generateCnh(), validate: core.isValidCnh },
  renavam: { generate: () => core.generateRenavam(), validate: core.isValidRenavam },
  cep: { generate: () => core.generateCep({ formatted: true }), validate: (value) => /^\d{5}-?\d{3}$/.test(value) },
  cns: { generate: () => core.generateCns(), validate: core.isValidCns },
};

const [command, ...rest] = args;

/** MCP over stdio: one JSON-RPC message per line in, one per line out; logs go to stderr only. */
async function serveMcp() {
  const { createInterface } = await import('node:readline');
  const server = core.createMcpServer();
  const lines = createInterface({ input: process.stdin, crlfDelay: Infinity });
  const write = (message) => process.stdout.write(`${JSON.stringify(message)}\n`);
  const pending = new Set();

  console.error(`helpmedev MCP server ${server.serverInfo.version} (${server.tools.length} tools) on stdio`);

  for await (const line of lines) {
    if (!line.trim()) {
      continue;
    }

    let message;

    try {
      message = JSON.parse(line);
    } catch {
      write({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error.' } });
      continue;
    }

    // Requests are independent: answer each as soon as it is done, in any order (ids correlate them).
    const task = server.handle(message).then((response) => response && write(response));

    pending.add(task);
    void task.finally(() => pending.delete(task));
  }

  await Promise.all(pending);
}

async function readStdin() {
  const chunks = [];

  for await (const chunk of process.stdin) {
    chunks.push(chunk);
  }

  return Buffer.concat(chunks).toString('utf8');
}

if (!command || command === 'help') {
  console.log(HELP);
} else if (command === 'mcp') {
  await serveMcp();
} else if (command === 'tools') {
  flags.json
    ? out(core.agentToolDescriptors)
    : console.log(core.agentToolDescriptors.map((tool) => `${tool.name.padEnd(28)} ${tool.runtime === 'local' ? '      ' : 'server'} ${tool.title}`).join('\n'));
} else if (command === 'call') {
  const name = need(rest[0], "call <tool> '<json input>'");
  const raw = rest[1] === undefined ? '{}' : rest[1] === '-' ? await readStdin() : rest[1];
  let input;

  try {
    input = JSON.parse(raw);
  } catch {
    fail('The input must be a JSON object.');
  }

  const result = await core.executeAgentTool(core.agentTools, name, input);

  console.log(JSON.stringify(result, null, 2));
  process.exit(result.ok ? 0 : 1);
} else if (command in documents) {
  const [action, value] = rest;
  const document = documents[command];

  if (action === 'generate') {
    out(repeat(() => document.generate()));
  } else if (action === 'validate') {
    verdict(document.validate(need(value, `${command} validate <value>`)), value);
  } else {
    fail(`Usage: ${command} generate | validate <value>`);
  }
} else if (command === 'pix') {
  const [action, ...input] = rest;

  if (action === 'build') {
    const [key, name, city, amount] = input;
    const result = core.buildPix({ key: need(key, 'pix build <key> <name> <city> [amount]'), name: need(name, 'pix build …'), city: need(city, 'pix build …'), amount });

    result.ok ? out(result.code) : fail(`Invalid ${result.error}.`);
  } else if (action === 'decode') {
    const info = core.parsePix(need(input[0], 'pix decode <code>'));

    info ? out(info) : fail('Not a valid BR Code.');
    process.exit(info?.crcValid ? 0 : 1);
  } else {
    fail('Usage: pix build … | pix decode <code>');
  }
} else if (command === 'boleto') {
  const info = core.parseBoleto(need(rest[1], 'boleto validate <linha digitável>'));

  info ? out(info) : fail('invalid');
} else if (command === 'nfe-key') {
  const info = core.parseAccessKey(need(rest[1], 'nfe-key validate <key>'));

  info ? out(info) : fail('invalid');
} else if (command === 'holidays') {
  out(core.brazilianHolidays(Number(need(rest[0], 'holidays <year>'))).map((holiday) => `${holiday.date}  ${holiday.id}${holiday.optional ? ' (optional)' : ''}`).join('\n'));
} else if (command === 'business-days') {
  const [from, to] = [core.parseIsoDate(need(rest[0], 'business-days <from> <to>')), core.parseIsoDate(need(rest[1], 'business-days <from> <to>'))];

  from && to ? out(String(core.businessDaysBetween(from, to))) : fail('Dates must be YYYY-MM-DD.');
} else if (command === 'add-business-days') {
  const start = core.parseIsoDate(need(rest[0], 'add-business-days <date> <n>'));

  start ? out(core.toIsoDate(core.addBusinessDays(start, Number(need(rest[1], 'add-business-days <date> <n>'))))) : fail('Date must be YYYY-MM-DD.');
} else if (command === 'cron') {
  const parsed = core.parseCron(need(rest[0], 'cron "<expression>"'));

  parsed.ok ? out(core.nextRuns(parsed.schedule, new Date(), flags.count > 1 ? flags.count : 5).map((date) => date.toISOString()).join('\n')) : fail(`Invalid cron expression (${parsed.error}).`);
} else if (command === 'cidr') {
  const info = core.cidr(need(rest[0], 'cidr <ip/prefix>'));

  info ? out(JSON.parse(JSON.stringify(info, (_key, value) => (typeof value === 'bigint' ? value.toString() : value)))) : fail('Invalid address or prefix.');
} else if (command === 'color') {
  const color = core.parseColor(need(rest[0], 'color <css color> [background]'));

  if (!color) {
    fail('Unrecognized color.');
  } else {
    const background = rest[1] ? core.parseColor(rest[1]) : undefined;

    out({ ...core.formatColors(color), ...(background ? { contrast: Number(core.contrastRatio(color, background).toFixed(2)) } : {}) });
  }
} else if (command === 'base') {
  const value = core.parseInBase(need(rest[0], 'base <number> <from> <to>'), Number(need(rest[1], 'base <number> <from> <to>')));

  value === null ? fail('Invalid digits for that base.') : out(core.toBase(value, Number(need(rest[2], 'base <number> <from> <to>'))));
} else if (command === 'slug') {
  out(core.slugify(rest.join(' ')));
} else if (command === 'case') {
  out(core.toIdentifier(rest.slice(1).join(' '), need(rest[0], 'case <camel|pascal|snake|constant|kebab|dot|title|flat> <text>')));
} else if (command === 'totp') {
  const secret = core.base32Decode(need(rest[0], 'totp <base32 secret>'));

  secret ? out(await core.totp(secret, Date.now())) : fail('The secret must be Base32.');
} else if (command === 'ulid') {
  out(repeat(() => core.ulid()));
} else if (command === 'nanoid') {
  out(repeat(() => core.nanoId()));
} else if (command === 'ksuid') {
  out(repeat(() => core.ksuid()));
} else if (command === 'hash') {
  const algorithm = need(rest[0], 'hash <MD5|SHA-1|SHA-256|SHA-384|SHA-512> <text>');

  if (!core.hashAlgorithms.includes(algorithm)) {
    fail(`Algorithm must be one of ${core.hashAlgorithms.join(', ')}.`);
  }

  out(core.encodeDigest(await core.computeHash(algorithm, new TextEncoder().encode(rest.slice(1).join(' '))), 'hex'));
} else if (command === 'jwt') {
  const token = need(rest[0], 'jwt <token> [--key <key> | --key-file <path>]');
  const decoded = core.decodeJwt(token);

  if (!decoded.ok) {
    fail(`Not a valid JWT (${decoded.reason}).`);
  }

  const summary = { header: decoded.header, payload: decoded.payload, status: core.tokenStatus(decoded.timeClaims) };

  if (flags.key === undefined) {
    out(summary);
  } else {
    const verification = await core.verifyJwt(token, flags.key);

    if (!verification.ok) {
      fail(`Cannot verify the signature (${verification.reason}).`);
    }

    out({ ...summary, signature: verification.valid ? 'valid' : 'invalid' });
    process.exitCode = verification.valid ? 0 : 1;
  }
} else if (command === 'markdown') {
  const source = need(rest[0], 'markdown <file or ->');

  out(core.markdownToHtml(source === '-' ? readFileSync(0, 'utf8') : readFileSync(source, 'utf8')));
} else if (command === 'curl') {
  const parsed = core.parseCurl(rest.length === 1 ? rest[0] : ['curl', ...rest].join(' '));

  parsed.ok ? out(core.renderCurl(parsed.request, flags.to)) : fail(`Cannot convert (${parsed.error}).`);
} else {
  fail(`Unknown command "${command}". Run helpmedev --help.`);
}
