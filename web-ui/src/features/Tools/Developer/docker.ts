import { parse as parseYaml, stringify as stringifyYaml } from 'yaml';

import { shellSplit } from './curl';

export type DockerResult =
  | { ok: true; output: string; skipped: string[] }
  | { ok: false; error: 'notDockerRun' | 'noImage' | 'unterminated' | 'invalidCompose' | 'noServices' };

type Service = Record<string, unknown>;

/** Flags that take a value, with the Compose key they map to. Lists are accumulated. */
const VALUE_FLAGS: Record<string, { key: string; list?: boolean }> = {
  '--name': { key: 'container_name' },
  '-p': { key: 'ports', list: true },
  '--publish': { key: 'ports', list: true },
  '-v': { key: 'volumes', list: true },
  '--volume': { key: 'volumes', list: true },
  '-e': { key: 'environment', list: true },
  '--env': { key: 'environment', list: true },
  '--env-file': { key: 'env_file', list: true },
  '--restart': { key: 'restart' },
  '-w': { key: 'working_dir' },
  '--workdir': { key: 'working_dir' },
  '-u': { key: 'user' },
  '--user': { key: 'user' },
  '--entrypoint': { key: 'entrypoint' },
  '-h': { key: 'hostname' },
  '--hostname': { key: 'hostname' },
  '-l': { key: 'labels', list: true },
  '--label': { key: 'labels', list: true },
  '--add-host': { key: 'extra_hosts', list: true },
  '--cap-add': { key: 'cap_add', list: true },
  '--cap-drop': { key: 'cap_drop', list: true },
  '--tmpfs': { key: 'tmpfs', list: true },
  '-m': { key: 'mem_limit' },
  '--memory': { key: 'mem_limit' },
  '--cpus': { key: 'cpus' },
  '--shm-size': { key: 'shm_size' },
  '--dns': { key: 'dns', list: true },
  '--device': { key: 'devices', list: true },
  '--security-opt': { key: 'security_opt', list: true },
  '--stop-signal': { key: 'stop_signal' },
  '--platform': { key: 'platform' },
  '--pull': { key: 'pull_policy' },
  '--network': { key: 'networks' },
  '--net': { key: 'networks' },
  '--log-driver': { key: 'logging' },
  '--health-cmd': { key: 'healthcheck' },
};

const BOOLEAN_FLAGS: Record<string, string | null> = {
  '-i': 'stdin_open',
  '--interactive': 'stdin_open',
  '-t': 'tty',
  '--tty': 'tty',
  '--privileged': 'privileged',
  '--read-only': 'read_only',
  '--init': 'init',
  '-d': null,
  '--detach': null,
};

/** Flags that have no direct Compose equivalent; they are reported instead of silently dropped. */
const UNSUPPORTED_VALUE = new Set([
  '--mount',
  '--gpus',
  '--ulimit',
  '--log-opt',
  '--health-interval',
  '--health-timeout',
  '--health-retries',
  '--cidfile',
  '--expose',
  '--link',
]);

const NETWORK_MODES = new Set(['host', 'none', 'bridge']);

function serviceName(image: string, containerName: unknown): string {
  const base =
    typeof containerName === 'string' && containerName
      ? containerName
      : ((image.split('/').pop() ?? 'app').split(/[:@]/)[0] ?? 'app');

  return base.toLowerCase().replace(/[^a-z0-9_-]+/g, '-') || 'app';
}

export function runToCompose(command: string): DockerResult {
  const words = shellSplit(command.trim().replace(/^sudo\s+/, ''));

  if (!words) {
    return { ok: false, error: 'unterminated' };
  }

  const start =
    words[0] === 'docker' && words[1] === 'run'
      ? 2
      : words[0] === 'docker' && words[1] === 'container' && words[2] === 'run'
        ? 3
        : -1;

  if (start < 0) {
    return { ok: false, error: 'notDockerRun' };
  }

  const service: Service = {};
  const skipped: string[] = [];
  let index = start;
  let image: string | undefined;

  const put = (key: string, value: string, list = false) => {
    if (list) {
      service[key] = [...((service[key] as string[] | undefined) ?? []), value];
    } else {
      service[key] = value;
    }
  };

  for (; index < words.length; index += 1) {
    const word = words[index] ?? '';

    if (!word.startsWith('-')) {
      image = word;
      index += 1;
      break;
    }

    const [flag, inline] =
      word.startsWith('--') && word.includes('=')
        ? [word.slice(0, word.indexOf('=')), word.slice(word.indexOf('=') + 1)]
        : [word, undefined];

    if (flag in BOOLEAN_FLAGS) {
      const key = BOOLEAN_FLAGS[flag];

      if (key) {
        service[key] = true;
      }
      continue;
    }
    if (flag === '--rm') {
      skipped.push('--rm');
      continue;
    }
    // Combined short flags (-it, -itd) and short flags with an attached value (-p8080:80).
    if (/^-[a-zA-Z]{2,}$/.test(flag) && Array.from(flag.slice(1)).every((letter) => `-${letter}` in BOOLEAN_FLAGS)) {
      for (const letter of flag.slice(1)) {
        const key = BOOLEAN_FLAGS[`-${letter}`];

        if (key) {
          service[key] = true;
        }
      }
      continue;
    }

    const attached = /^(-[a-zA-Z])(.+)$/.exec(flag);
    const name = attached && attached[1] && attached[1] in VALUE_FLAGS ? attached[1] : flag;
    const value = attached && name !== flag ? attached[2] : inline;
    const spec = VALUE_FLAGS[name];

    if (spec) {
      const text = value ?? words[++index] ?? '';

      if (spec.key === 'networks') {
        if (NETWORK_MODES.has(text)) {
          service.network_mode = text;
        } else {
          put('networks', text, true);
        }
      } else if (spec.key === 'logging') {
        service.logging = { driver: text };
      } else if (spec.key === 'healthcheck') {
        service.healthcheck = { test: ['CMD-SHELL', text] };
      } else {
        put(spec.key, text, spec.list);
      }
      continue;
    }

    if (UNSUPPORTED_VALUE.has(name)) {
      skipped.push(`${name} ${value ?? words[++index] ?? ''}`.trim());
      continue;
    }

    skipped.push(word);
  }

  if (!image) {
    return { ok: false, error: 'noImage' };
  }

  const rest = words.slice(index);
  const ordered: Service = { image, ...service };

  if (rest.length > 0) {
    ordered.command = rest;
  }

  const name = serviceName(image, service.container_name);
  const document: Record<string, unknown> = { services: { [name]: ordered } };
  const networks = (service.networks as string[] | undefined) ?? [];

  if (networks.length > 0) {
    // A network named on the command line already exists outside this file.
    document.networks = Object.fromEntries(networks.map((network) => [network, { external: true }]));
  }

  return { ok: true, output: stringifyYaml(document, { lineWidth: 0 }), skipped };
}

const quote = (value: string): string => (/^[\w./:@%+=,-]+$/.test(value) ? value : `'${value.replace(/'/g, `'\\''`)}'`);

const asList = (value: unknown): string[] => {
  if (Array.isArray(value)) {
    return value.map((item) => (typeof item === 'object' && item !== null ? JSON.stringify(item) : String(item)));
  }
  if (typeof value === 'object' && value !== null) {
    return Object.entries(value).map(([key, item]) =>
      item === null || item === undefined ? key : `${key}=${String(item)}`,
    );
  }

  return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' ? [String(value)] : [];
};

const REVERSE: Record<string, string> = {
  container_name: '--name',
  ports: '-p',
  volumes: '-v',
  environment: '-e',
  env_file: '--env-file',
  restart: '--restart',
  working_dir: '-w',
  user: '-u',
  hostname: '-h',
  labels: '-l',
  extra_hosts: '--add-host',
  cap_add: '--cap-add',
  cap_drop: '--cap-drop',
  tmpfs: '--tmpfs',
  mem_limit: '-m',
  cpus: '--cpus',
  shm_size: '--shm-size',
  dns: '--dns',
  devices: '--device',
  security_opt: '--security-opt',
  stop_signal: '--stop-signal',
  platform: '--platform',
  pull_policy: '--pull',
  network_mode: '--network',
  networks: '--network',
};

export function composeToRun(text: string): DockerResult {
  let document: unknown;

  try {
    document = parseYaml(text);
  } catch {
    return { ok: false, error: 'invalidCompose' };
  }

  const services = (document as { services?: unknown } | null)?.services;

  if (typeof services !== 'object' || services === null || Object.keys(services).length === 0) {
    return { ok: false, error: 'noServices' };
  }

  const skipped: string[] = [];
  const commands = Object.entries(services as Record<string, Service>).map(([name, service]) => {
    const parts = ['docker run -d'];

    if (!service.container_name) {
      parts.push(`--name ${quote(name)}`);
    }

    for (const [key, value] of Object.entries(service)) {
      const flag = REVERSE[key];

      if (flag) {
        const values =
          key === 'networks' && !Array.isArray(value) && typeof value === 'object' && value !== null
            ? Object.keys(value)
            : asList(value);

        for (const item of values) {
          parts.push(`${flag} ${quote(item)}`);
        }
      } else if (key === 'stdin_open' && value === true) {
        parts.push('-i');
      } else if (key === 'tty' && value === true) {
        parts.push('-t');
      } else if (['privileged', 'read_only', 'init'].includes(key) && value === true) {
        parts.push(`--${key.replace('_', '-')}`);
      } else if (key === 'entrypoint') {
        parts.push(`--entrypoint ${quote(asList(value).join(' '))}`);
      } else if (!['image', 'command'].includes(key)) {
        skipped.push(`${name}.${key}`);
      }
    }

    if (typeof service.image !== 'string') {
      skipped.push(`${name}.build`);
      parts.push('<image>');
    } else {
      parts.push(quote(service.image));
    }

    const command = service.command;

    if (typeof command === 'string') {
      parts.push(command);
    } else if (Array.isArray(command)) {
      // Arguments stay on one line: they belong together, unlike the flags above.
      parts.push(command.map((item) => quote(String(item))).join(' '));
    }

    return parts.join(' \\\n  ');
  });

  return { ok: true, output: commands.join('\n\n'), skipped };
}
